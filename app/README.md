# SPIKE 006 — Mellon desktop app (Electron)

Question: can a local app open Roll20 by itself, pass Cloudflare, keep the GM
and table logins, and inject the Mellon bridge with zero user steps?

```bash
npm run app
```

## Behaviour
- Starts the hub in-process and opens **one main window** (panel fixed at 360 px on the left + GM Roll20 on the right, maximized as one) and a **table
  window** (separate, fullscreen on a second display when one exists).
- Each Roll20 window has its own persistent session partition
  (`persist:mellon-gm`, `persist:mellon-table`), so the GM account and the
  table account stay logged in independently.
- The app injects the bridge itself (`webContents.executeJavaScript`) with a
  fixed role per window. No Tampermonkey, no Chrome flags, no console.
- The last campaign is remembered (`<userData>/mellon-app.json`). Next launch
  goes straight to `/editor/setcampaign/<id>` for the GM and
  `/editor/setcampaign/<id>?desiredrole=player` for the table, which forces a
  player view even for a GM account.
- User agent is plain Chrome (the `Electron/x` and app tokens are removed).

## Validation — 2026-12-12
| Case | Result |
| --- | --- |
| Cloudflare on first open | Challenge page, passed after the user's interaction; login done in the GM window |
| Separate `MESA` account logged in the table window | ✅ |
| Bridge injected automatically in both windows (v1.2.3), correct roles | ✅ gm `is_gm=true`, table `is_gm=false` |
| App restart: both logins kept, **no Cloudflare challenge**, both windows entered the campaign and connected with zero clicks | ✅ |
| Token move (SYNCED) and viewport pan/restore exact through the app | ✅ |
| Table connected before the 3D scene existed → retried until ready (bridge 1.2.3 fix) | ✅ |

## Known issues / next
- `npm install electron` failed silently under Node 26 (extraction); the
  binary was installed manually from the official release after verifying its
  SHA-256 against the package's `checksums.json`. Packaging should pin a Node
  LTS for builds.
- Not yet packaged as a `.app`; not yet signed/notarized.
- Second display / projector fullscreen not yet tested on real hardware.
- Roll20 internal APIs remain an unofficial dependency (see official-path notes).

## Packaging (macOS)
```bash
npm run package:mac   # -> dist/Mellon.app (double-click to open)
```
Manual Electron distribution (no electron-builder): copies the local
`Electron.app`, puts the app code in `Contents/Resources/app`, sets name,
bundle id and icon, and signs ad hoc for this Mac. Not notarized: to run on
another Mac it needs a Developer ID signature, or right-click → Open.

Profile: `~/Library/Application Support/Mellon` (logins, campaign,
`mellon-data/bindings.json`). On first run the spike's `Electron` profile is
migrated, so logins carry over. Validated 2026-12-12: the packaged app opened
with both logins kept and connected GM + table with zero clicks.
