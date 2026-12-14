'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

const dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mellon-test-'));
process.env.MELLON_DATA_DIR = dataDir;
const { WebSocket } = require('ws');
const { start } = require('../server');

function open(url) {
  return new Promise((resolve, reject) => {
    const ws = new WebSocket(url);
    const inbox = [];
    const waiters = [];
    ws.on('message', (d) => {
      const m = JSON.parse(String(d));
      inbox.push(m);
      for (const w of [...waiters]) if (w.pred(m)) { waiters.splice(waiters.indexOf(w), 1); w.resolve(m); }
    });
    ws.next = (pred) => {
      const found = inbox.find(pred);
      if (found) return Promise.resolve(found);
      return new Promise((res, rej) => {
        waiters.push({ pred, resolve: res });
        setTimeout(() => rej(new Error('timeout waiting for message')), 2000);
      });
    };
    ws.inbox = inbox;
    ws.sendJson = (m) => ws.send(JSON.stringify(m));
    ws.on('open', () => resolve(ws));
    ws.on('error', reject);
  });
}

test('end to end through the hub: bind, place, MOVE_TOKEN, echo, SYNCED, persisted binding', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });

  const bridge = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { bridge.close(); ui.close(); });

  bridge.sendJson({ type: 'HELLO', role: 'gm', version: 'test' });
  bridge.sendJson({ type: 'PAGE_STATE', pageId: 'p1', effectiveCellSize: 80 });
  bridge.sendJson({ type: 'TOKENS_SNAPSHOT', pageId: 'p1', tokens: [
    { id: 'gob', name: 'Goblin', layer: 'objects', pageId: 'p1', left: 1000, top: 840, width: 80, height: 80 },
  ] });
  await ui.next((m) => m.type === 'STATE' && m.tokens.length === 1 && m.bridges.gm === 1);

  ui.sendJson({ type: 'BIND', miniatureId: 'mini-001', tokenId: 'gob' });
  await ui.next((m) => m.type === 'STATE' && m.miniatures.length === 1);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dataDir, 'bindings.json'), 'utf8')), { 'mini-001': 'gob' });

  ui.sendJson({ type: 'PLACE', miniatureId: 'mini-001', gridX: 3, gridY: 4 });
  const move = await bridge.next((m) => m.type === 'MOVE_TOKEN');
  assert.equal(move.left, 280);
  assert.equal(move.top, 360);

  bridge.sendJson({ type: 'TOKEN_CHANGED', origin: 'local-command', commandId: move.commandId,
    token: { id: 'gob', name: 'Goblin', pageId: 'p1', left: 280, top: 360, width: 80, height: 80 } });
  const synced = await ui.next((m) => m.type === 'STATE' && m.miniatures[0] && m.miniatures[0].sync === 'SYNCED');
  assert.equal(synced.miniatures[0].roll20.gridX, 3);

  // Roll20 wins
  bridge.sendJson({ type: 'TOKEN_CHANGED', origin: 'roll20',
    token: { id: 'gob', name: 'Goblin', pageId: 'p1', left: 600, top: 600, width: 80, height: 80 } });
  const out = await ui.next((m) => m.type === 'STATE' && m.miniatures[0] && m.miniatures[0].sync === 'OUT_OF_SYNC');
  assert.equal(out.miniatures[0].reason, 'ROLL20_DIFFERS');
  assert.equal(bridge.inbox.filter((m) => m.type === 'MOVE_TOKEN').length, 1);
});

test('hub serves the simulator page and the bridge script', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  t.after(() => { hub.close(); server.close(); });
  const base = `http://127.0.0.1:${server.address().port}`;
  const page = await fetch(`${base}/`);
  assert.equal(page.status, 200);
  assert.match(await page.text(), /Mellon/);
  const js = await fetch(`${base}/bridge.js`);
  assert.match(await js.text(), /__MellonBridge/);
});

test('cross-site WebSocket origins are rejected', () => {
  const { isAllowedOrigin } = require('../server');
  assert.equal(isAllowedOrigin('bridge', 'https://app.roll20.net'), true);
  assert.equal(isAllowedOrigin('bridge', 'https://evil.example'), false);
  assert.equal(isAllowedOrigin('ui', 'http://127.0.0.1:8765'), true);
  assert.equal(isAllowedOrigin('ui', 'https://app.roll20.net'), false);
  assert.equal(isAllowedOrigin('ui', 'https://evil.example'), false);
  assert.equal(isAllowedOrigin('ui', undefined), true);
});

test('only the newest bridge per role is active; a second GM tab never double-applies', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const tok = { id: 'gob2', name: 'Goblin2', layer: 'objects', pageId: 'p1', left: 1000, top: 840, width: 80, height: 80 };
  const a = await open(`ws://127.0.0.1:${port}/bridge`);
  const b = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { a.close(); b.close(); ui.close(); });
  for (const br of [a, b]) {
    br.sendJson({ type: 'HELLO', role: 'gm', version: 'test' });
    br.sendJson({ type: 'PAGE_STATE', pageId: 'p1', effectiveCellSize: 80 });
    br.sendJson({ type: 'TOKENS_SNAPSHOT', pageId: 'p1', tokens: [tok] });
  }
  await ui.next((m) => m.type === 'STATE' && m.bridges.gm === 2 && m.tokens.length === 1);
  ui.sendJson({ type: 'BIND', miniatureId: 'm9', tokenId: 'gob2' });
  await ui.next((m) => m.type === 'STATE' && m.miniatures.some((x) => x.id === 'm9'));
  ui.sendJson({ type: 'PLACE', miniatureId: 'm9', gridX: 3, gridY: 4 });
  await b.next((m) => m.type === 'MOVE_TOKEN');
  // the inactive tab sees the change as a plain Roll20 move; it must be ignored
  a.sendJson({ type: 'TOKEN_CHANGED', origin: 'roll20', token: { ...tok, left: 280, top: 360 } });
  await new Promise((r) => setTimeout(r, 100));
  assert.equal(a.inbox.filter((m) => m.type === 'MOVE_TOKEN').length, 0);
  const s = hub.snapshot().miniatures.find((x) => x.id === 'm9');
  assert.equal(s.sync, 'PENDING');
  // closing the active tab promotes the other one and asks it to resync
  b.close();
  await a.next((m) => m.type === 'RESYNC');
});

test('userscript embeds the bridge and auto-installs', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  t.after(() => { hub.close(); server.close(); });
  const text = await (await fetch(`http://127.0.0.1:${server.address().port}/mellon.user.js`)).text();
  assert.match(text, /@match\s+https:\/\/app\.roll20\.net\/editor/);
  assert.match(text, /@version\s+1\.9\.0/);
  assert.match(text, /MELLON_DEFER = true/);
  assert.match(text, /autoInstall\(window\)/);
});

test('hub blocks viewport commands when the table session has GM permission', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const tbl = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { tbl.close(); ui.close(); });
  tbl.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: true });
  tbl.sendJson({ type: 'VIEWPORT_STATE', pageId: 'p1', effectiveCellSize: 70, observedXCells: 0, observedYCells: 0 });
  await ui.next((m) => m.type === 'STATE' && m.tableHasGmPermission === true);
  ui.sendJson({ type: 'VIEWPORT_PAN', dxCells: 1, dyCells: 0 });
  const err = await ui.next((m) => m.type === 'ERROR');
  assert.equal(err.code, 'TABLE_HAS_GM_PERMISSION');
  assert.equal(tbl.inbox.filter((m) => m.type === 'RECONCILE_VIEWPORT').length, 0);
  assert.deepEqual([hub.snapshot().viewport.desired.xCells], [0], 'blocked pan does not change desired state');
});

test('Roll20 move of a placed miniature signals the table, and clears once resolved', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const gm = await open(`ws://127.0.0.1:${port}/bridge`);
  const table = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { gm.close(); table.close(); ui.close(); });

  gm.sendJson({ type: 'HELLO', role: 'gm', version: 'test' });
  table.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: false });
  gm.sendJson({ type: 'PAGE_STATE', pageId: 'p1', effectiveCellSize: 80 });
  gm.sendJson({ type: 'TOKENS_SNAPSHOT', pageId: 'p1', tokens: [
    { id: 'orc9', name: 'Orc', layer: 'objects', pageId: 'p1', left: 280, top: 360, width: 80, height: 80 },
  ] });
  await ui.next((m) => m.type === 'STATE' && m.tokens.some((x) => x.id === 'orc9'));
  ui.sendJson({ type: 'BIND', miniatureId: 'mini-sig', tokenId: 'orc9' });
  ui.sendJson({ type: 'PLACE', miniatureId: 'mini-sig', gridX: 3, gridY: 4 });
  await ui.next((m) => m.type === 'STATE' && m.miniatures.some((x) => x.id === 'mini-sig' && x.sync === 'SYNCED'));

  gm.sendJson({ type: 'TOKEN_CHANGED', origin: 'roll20',
    token: { id: 'orc9', name: 'Orc', pageId: 'p1', left: 600, top: 600, width: 80, height: 80 } });
  const sig = await table.next((m) => m.type === 'TABLE_SIGNALS' && m.signals.length === 1);
  assert.deepEqual(sig.signals[0].to, { gridX: 7, gridY: 7, w: 1, h: 1 });
  assert.deepEqual(sig.signals[0].from, { gridX: 3, gridY: 4 });
  assert.equal(sig.signals[0].label, 'Orc');

  ui.sendJson({ type: 'PLACE', miniatureId: 'mini-sig', gridX: 7, gridY: 7 });
  await table.next((m) => m.type === 'TABLE_SIGNALS' && m.signals.length === 0);
});

test('table calibration: cell size from table width, persisted, validated', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const table = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { table.close(); ui.close(); });

  table.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: false, screenWidth: 1920, screenHeight: 1080 });
  const first = await table.next((m) => m.type === 'TABLE_SCALE');
  assert.ok(Math.abs(first.pxPerCell - 25.4 * 1.92) < 1e-9); // 1 m wide, 1 inch cells
  assert.equal(first.ruler, null);

  ui.sendJson({ type: 'SET_CALIBRATION', tableWidthMm: 800 });
  const second = await table.next((m) => m.type === 'TABLE_SCALE' && Math.abs(m.pxPerCell - 25.4 * 1920 / 800) < 1e-9);
  assert.ok(second);
  const st = await ui.next((m) => m.type === 'STATE' && m.calibration && m.calibration.tableWidthMm === 800);
  assert.equal(st.calibration.scale.cellsWide, Math.floor(1920 / (25.4 * 1920 / 800)));
  assert.equal(JSON.parse(fs.readFileSync(path.join(dataDir, 'calibration.json'), 'utf8')).tableWidthMm, 800);

  ui.sendJson({ type: 'SHOW_RULER', show: true });
  const r = await table.next((m) => m.type === 'TABLE_SCALE' && m.ruler && m.ruler.show);
  assert.match(r.ruler.label, /10,16 cm/);

  assert.equal(first.grid, 2); // visible by default
  ui.sendJson({ type: 'SET_CALIBRATION', grid: 3 });
  assert.ok(await table.next((m) => m.type === 'TABLE_SCALE' && m.grid === 3));
  ui.sendJson({ type: 'SET_CALIBRATION', grid: 9 });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'INVALID_CALIBRATION'));

  ui.sendJson({ type: 'SHOW_TABLE_MENU', show: true });
  assert.ok(await table.next((m) => m.type === 'TABLE_MENU' && m.show === true));
  assert.ok(await ui.next((m) => m.type === 'STATE' && m.calibration.tableMenu === true));
  ui.sendJson({ type: 'SHOW_TABLE_MENU', show: false });
  assert.ok(await table.next((m) => m.type === 'TABLE_MENU' && m.show === false));

  ui.sendJson({ type: 'SET_CALIBRATION', cellMm: 3 });
  const err = await ui.next((m) => m.type === 'ERROR' && m.code === 'INVALID_CALIBRATION');
  assert.ok(err);
});

test('PLACE_TABLE converts a physical table cell through the table view origin', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const gm = await open(`ws://127.0.0.1:${port}/bridge`);
  const table = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { gm.close(); table.close(); ui.close(); });
  gm.sendJson({ type: 'HELLO', role: 'gm', version: 'test' });
  gm.sendJson({ type: 'PAGE_STATE', pageId: 'p1', effectiveCellSize: 80 });
  gm.sendJson({ type: 'TOKENS_SNAPSHOT', pageId: 'p1', tokens: [
    { id: 'elf7', name: 'Elf', layer: 'objects', pageId: 'p1', left: 40, top: 40, width: 80, height: 80 },
  ] });
  ui.sendJson({ type: 'BIND', miniatureId: 'mini-pt', tokenId: 'elf7' });

  ui.sendJson({ type: 'PLACE_TABLE', miniatureId: 'mini-pt', col: 1, row: 1 });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'NO_TABLE_ORIGIN'));

  table.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: false, screenWidth: 1000, screenHeight: 500 });
  table.sendJson({ type: 'TABLE_DISPLAY', zoom: 1, pxPerCell: 76, pageId: 'p1', screenWidth: 1000, screenHeight: 500,
    origin: { gridX: 30, gridY: 15, cols: 13, rows: 6 } });
  ui.sendJson({ type: 'PLACE_TABLE', miniatureId: 'mini-pt', col: 3, row: 2 });
  const move = await gm.next((m) => m.type === 'MOVE_TOKEN');
  assert.equal(move.left, (33 + 0.5) * 80);
  assert.equal(move.top, (17 + 0.5) * 80);

  ui.sendJson({ type: 'PLACE_TABLE', miniatureId: 'mini-pt', col: 13, row: 0 });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'INVALID_TABLE_CELL'));
});

test('CENTER_TABLE pans the table view so the token is in the middle', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const gm = await open(`ws://127.0.0.1:${port}/bridge`);
  const table = await open(`ws://127.0.0.1:${port}/bridge`);
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  t.after(() => { gm.close(); table.close(); ui.close(); });
  gm.sendJson({ type: 'HELLO', role: 'gm', version: 'test' });
  gm.sendJson({ type: 'PAGE_STATE', pageId: 'p1', effectiveCellSize: 70 });
  gm.sendJson({ type: 'TOKENS_SNAPSHOT', pageId: 'p1', tokens: [
    { id: 'far', name: 'Far', layer: 'objects', pageId: 'p1', left: 40 * 70 + 35, top: 20 * 70 + 35, width: 70, height: 70 },
  ] });
  table.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: false });
  table.sendJson({ type: 'VIEWPORT_STATE', pageId: 'p1', effectiveCellSize: 70, observedXCells: 10, observedYCells: 5 });
  table.sendJson({ type: 'TABLE_DISPLAY', zoom: 1, pxPerCell: 100, pageId: 'p1', origin: { gridX: 10, gridY: 5, cols: 11, rows: 6 } });
  await ui.next((m) => m.type === 'STATE' && m.calibration.display && m.calibration.display.origin);
  ui.sendJson({ type: 'CENTER_TABLE', tokenId: 'far' });
  await table.next((m) => m.type === 'RECONCILE_VIEWPORT');
  // target origin (35,18); from observed (10,5): x +25, y −13 (world Y inverted)
  assert.deepEqual([hub.snapshot().viewport.desired.xCells, hub.snapshot().viewport.desired.yCells], [35, -8]);
  // clicking again without the view having moved yet does not run away
  ui.sendJson({ type: 'CENTER_TABLE', tokenId: 'far' });
  await table.next((m) => m.type === 'RECONCILE_VIEWPORT' && m.desiredXCells === 35);
  assert.deepEqual([hub.snapshot().viewport.desired.xCells, hub.snapshot().viewport.desired.yCells], [35, -8]);
  ui.sendJson({ type: 'TABLE_HOME' });
  await table.next((m) => m.type === 'RECONCILE_VIEWPORT' && m.desiredXCells === 0);
  assert.deepEqual([hub.snapshot().viewport.desired.xCells, hub.snapshot().viewport.desired.yCells], [0, 10]);
  ui.sendJson({ type: 'CENTER_TABLE', tokenId: 'nope' });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'TOKEN_NOT_FOUND'));
});

test('SHOW_MARKERS relays valid calibration markers to the table only', async (t) => {
  const { server, hub } = start({ port: 0 });
  await new Promise((r) => server.once('listening', r));
  const port = server.address().port;
  t.after(() => { hub.close(); server.close(); });
  const ui = await open(`ws://127.0.0.1:${port}/ui`);
  const marker = { x: 0.1, y: 0.05, size: 0.1, bits: ['00', '01'] };
  ui.sendJson({ type: 'SHOW_MARKERS', markers: [marker] });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'NO_TABLE_VIEW'));
  const table = await open(`ws://127.0.0.1:${port}/bridge`);
  t.after(() => { table.close(); ui.close(); });
  table.sendJson({ type: 'HELLO', role: 'table', version: 'test', isGm: false });
  await ui.next((m) => m.type === 'STATE' && m.bridges.table === 1);
  ui.sendJson({ type: 'SHOW_MARKERS', markers: [marker] });
  assert.deepEqual((await table.next((m) => m.type === 'TABLE_MARKERS')).markers, [marker]);
  ui.sendJson({ type: 'SHOW_MARKERS', markers: [] });
  await table.next((m) => m.type === 'TABLE_MARKERS' && m.markers.length === 0);
  ui.sendJson({ type: 'SHOW_MARKERS', markers: [{ ...marker, bits: ['<b', '01'] }] });
  assert.ok(await ui.next((m) => m.type === 'ERROR' && m.code === 'INVALID_MARKERS'));
});
