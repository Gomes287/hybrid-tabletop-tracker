# Mellon core — Roll20 interface

First non-spike component. It unifies SPIKES 001–005 into one local hub, one
browser bridge and a table simulator, so the Mellon ↔ Roll20 interface can be
completed and validated **before** the physical table exists. The simulator
emits the same contract the camera tracker will emit later
(`PLACE miniature gridX gridY`, `LIFT miniature`).

Spikes remain untouched as validated history. The core reuses their pure
modules directly: `spikes/grid-footprint` (canonical grid ↔ Roll20 geometry)
and `spikes/logical-viewport` (desired/observed viewport).

```text
Simulator / future tracker ──ws /ui──┐
                                     ▼
                         Mellon hub (mellon/server.js, 127.0.0.1:8765)
                         └─ MellonEngine (mellon/engine.js)
                                     ▲
Roll20 GM tab    ──ws /bridge (role gm)──    tokens: observe + move
Roll20 table tab ──ws /bridge (role table)── viewport: moveCamera
```

## Run

```bash
npm install
npm run mellon
```

Or double-click `Mellon.command` at the repository root (starts the hub and
opens the panel). Day-to-day usage in Portuguese: [COMO_USAR.md](../COMO_USAR.md).

**Automatic bridge (recommended):** install `http://127.0.0.1:8765/mellon.user.js`
once with Tampermonkey. Every Roll20 editor tab then connects by itself after
Roll20 finishes loading, and after every refresh. The role is detected from
`is_gm`: the GM session becomes `gm`, a "Launch as player" session becomes
`table`. Remote players never run the bridge.

Only the most recent bridge of each role is active; extra tabs are ignored so
a command is never applied twice, and closing the active tab promotes the
previous one with a resync.

Manual fallback, in the Roll20 tab console:

```js
(0, eval)(await fetch('http://127.0.0.1:8765/bridge.js').then(r => r.text()));
```

Finding (2026-12-12): Roll20 remembers the last launch mode **per account**.
With one account for both GM and table, reloading the GM tab reopened it as a
player (`is_gm=false`). Use a separate Roll20 account for the table display.

Bindings persist in `mellon-data/bindings.json` (gitignored).

## Contracts

- Cell size: `effectiveCellSize = 70 * snapping_increment` (SPIKE 003). Grid
  mesh scaling is a consistency check only. Square grids only.
- Domain position is the canonical top-left cell; Roll20 `left/top/width/height`
  is interpreted with SPIKE 005 against the *current* cell size.
- The page being observed is the source of truth for a token's page. Roll20
  keeps the original `page_id` on tokens of a copied page (observed
  2026-12-12), so `token.page_id` is not trusted.

## Sync rules (product decisions 2026-12-12)

| Status | Meaning |
| --- | --- |
| `SYNCED` | Miniature cell = token canonical cell |
| `PENDING` | Command sent (or queued while Roll20 offline), waiting for echo |
| `OUT_OF_SYNC` | Roll20 differs; `reason` = `ROLL20_DIFFERS`, `OFF_GRID`, `INVALID_FOOTPRINT`, `OTHER_PAGE` |
| `LIFTED` | Miniature in hand; no expectation |
| `UNKNOWN` | Physical position not observed yet (e.g. after restart) |
| `TOKEN_MISSING` | Bound token not visible on the observed page |

- **Roll20 wins.** A manual Roll20 move cancels any pending expectation and is
  never overwritten; the table signals the cell where the miniature belongs.
- A deliberate physical placement is a new action and is sent to Roll20.
- Repeated placements on the same cell are no-ops (jitter, duplicates).
- Placing a miniature where the token already is resolves without a command.
- Echo correlation is by `commandId` only; superseded and unknown echoes are
  never classified as remote moves.
- Unbound tokens (remote players' tokens) are ignored entirely.
- Invalid footprints, off-page tokens and missing tokens are never moved.
- Bindings are only removed by an explicit unbind.
- Offline placements are queued (latest wins) and delivered on reconnect; the
  bridge resends a full snapshot on every (re)connect and page/cell change.

## Validation — real Roll20 Jumpgate, 2026-12-12 (GM session, disposable campaign)

| Case | Result |
| --- | --- |
| Bridge inject, HELLO/PAGE_STATE/snapshot, cell 80 detected | ✅ |
| Goblin 1x1 placed (15,12) at cell 80 → `1240,1000`, echo confirmed | ✅ SYNCED |
| 20 repeated placements on same cell | ✅ 0 extra commands |
| Manual token move in Roll20 → `OUT_OF_SYNC ROLL20_DIFFERS`, not overwritten | ✅ |
| Lift + place miniature on Roll20's cell → resolved with 0 commands | ✅ |
| Cell 80 → 70: 80 px Goblin reported `INVALID_FOOTPRINT`, not moved | ✅ |
| Cell 70: 70 px token placed (13,14) → `945,1015` (matches SPIKE 005 fixture) | ✅ |
| Hub restart: bindings restored, bridge auto-reconnected, physical `UNKNOWN` | ✅ |
| Viewport pan +1,0 / 0,+2 and idempotent restore (role table) | ✅ after epsilon fix |
| Totals in session log: 2 commands, 2 confirmations, 1 remote move, 0 false remote | ✅ |
| Human mouse drag of the Goblin in Roll20 → exactly one `REMOTE_MOVE`, 0 commands back | ✅ |
| Table role in a separate **player** session (`is_gm=false`, "Launch as player") alongside the GM bridge: pan +1,0 / 0,+2 observed exactly (1,0)/(1,2), restore idempotent | ✅ |
| GM camera unchanged while the table session panned | ✅ |
| Soak: 150 lift+place cycles every 3 s, each with 3 duplicate placements → 150 commands, 150 confirmations, 0 out of sync, 0 false remote | ✅ |
| Bound token deleted by the GM in the Roll20 UI → `TOKEN_MISSING`, binding kept, nothing else affected | ✅ |
| GM switches page (cell 80 → 70 page and back) → page, cell size and token snapshot followed, no token moved | ✅ |
| Player ribbon moved to another page → table session followed (cell 70), viewport reset to the new page, exact pans, and back | ✅ |

Finding: with browser zoom ≠ 1 Jumpgate quantizes the camera to screen
pixels (~1.5 px residual at cell 80). The SPIKE 004 epsilon of 0.01 cells never
converged, so the core uses 0.05 cells.

### Still to validate

- Multi-hour soak and Roll20 network drops (browser offline) are not yet exercised.
- Hex/gridless grids and non-zero grid offset remain unsupported.

## Tests

```bash
npm run test:mellon   # core only
npm test              # spikes + core
```

## Table signals (bridge 1.3.0)
When Roll20 moves a token whose miniature is on the table (OUT_OF_SYNC /
ROLL20_DIFFERS), the hub sends `TABLE_SIGNALS` to the table bridge, which draws
on the projection: a pulsing gold ring with the token name on the target cell,
a red X on the miniature's current cell and a dashed line between them. The
signal disappears as soon as the miniature is placed on the target.
Projection uses Roll20's orthographic camera (`engine.camera._ortho*`,
`cameraTransform`, canvas rect; world Y = −page Y) and is redrawn every 100 ms
so it follows pans and zoom. Validated live 2026-12-12: ring exactly on the
token, X on the old cell, cleared on placement.
Tokens without a miniature need nothing: the projection is Roll20 itself.

## Table display and calibration (bridge 1.4.0)
The table window shows only the map: Roll20 chrome is hidden, the canvas fills
the window and the render buffer is kept matched to it. The hub stores
`calibration.json` (`tableWidthMm` default 1000, `cellMm` default 25.4,
`correction` default 1) and sends `TABLE_SCALE { pxPerCell }` where
`pxPerCell = cellMm × windowWidthPx / tableWidthMm × correction`; the bridge sets
`engine.setZoom(pxPerCell / effectiveCellSize × renderPx/cssPx)` and re-applies it
every second. Panel → Preparação → "Tamanho na mesa": measurements, a 4×4-cell
ruler drawn on the table and ±0.5 % fine adjustment.
Validated 2026-12-12: 1110 px window, 1 m, 1 in → 28.194 px per cell on screen
(exact). Ruler visuals and a real projector still to be checked.

## Desktop app validation — 2026-12-12
| Case | Result |
| --- | --- |
| GM Roll20 offline 20 s (CDP network emulation), miniature moved while offline | Roll20 queued the save and sent it on reconnect; table session saw the final position; no timeout, no disconnect |
| 20-minute soak in the app: 793 cycles, 627 physical placements, 158 Roll20-side moves | 0 failures; sync latency p50 22 ms, p95 23 ms, max 23 ms (both directions); app memory ~67 MB |
| Only error in the log | one `NOT_READY` at startup (3D scene loading), retried automatically |
Prototype glass: 335 × 157 mm → default calibration set to 335 mm wide
(≈13 × 6 one-inch cells). The projector image is ~16:9, the glass ~2.13:1,
so part of the image will fall outside the glass: measure the projected
image, not the glass, when calibrating.

## Physical table cells (bridge 1.5.0)
With a calibrated table view, the table bridge snaps the camera (< ½ cell) so
the window's top-left corner is a Roll20 cell corner, and reports
`TABLE_DISPLAY.origin {gridX, gridY, cols, rows}`. Hardware sends
`PLACE_TABLE {miniatureId, col, row}`; the hub places at
`(origin.gridX + col, origin.gridY + row)` and rejects cells outside the view
(`INVALID_TABLE_CELL`) or before calibration (`NO_TABLE_ORIGIN`).
Validated live 2026-12-12 (335 mm, 1 in, 1110 px window → 84.16 px cells):
cell (0,0) top-left at screen (0.03, −0.42); cell (12,2) at (1009.96, 167.90)
vs expected (1009.92, 168.32).

## Center the table on a token
`CENTER_TABLE {tokenId}` pans the table view (via the desired viewport and
RECONCILE_VIEWPORT) so the token center sits mid-projection. Absolute: desired = observed camera + (target − origin), with Y inverted (world Y = −page Y), so repeated clicks never accumulate. `TABLE_HOME` (⌂) returns to the map top-left:
origin = round(tokenCenterCells − cols/2, rows/2). Panel: ◎ per miniature and a
token picker under "Câmera da mesa".
