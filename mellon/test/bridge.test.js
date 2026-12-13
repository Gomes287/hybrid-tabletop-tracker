'use strict';

// Exercises the browser bridge against a fake Roll20 window (Backbone-like
// models, fake WebSocket and timers). Real Roll20 behaviour is validated
// manually; this guards the protocol and echo correlation logic.

const test = require('node:test');
const assert = require('node:assert/strict');
const { install, readPage } = require('../bridge/roll20-bridge');

function model(id, attrs) {
  const handlers = [];
  return {
    id,
    attributes: attrs,
    get: (k) => attrs[k],
    set(values) {
      Object.assign(attrs, values);
      for (const h of handlers) h();
    },
    save() {},
    on(_events, h) { handlers.push(h); },
    off(_events, h) { const i = handlers.indexOf(h); if (i >= 0) handlers.splice(i, 1); },
  };
}

function collection(models) {
  const handlers = { add: [], remove: [] };
  return {
    models,
    get: (id) => models.find((m) => m.id === id),
    on: (ev, h) => handlers[ev].push(h),
    off: (ev, h) => { handlers[ev] = handlers[ev].filter((x) => x !== h); },
    remove(m) { models.splice(models.indexOf(m), 1); handlers.remove.forEach((h) => h(m)); },
  };
}

function fakeWindow({ snap = 8 / 7, pageId = 'pg' } = {}) {
  const goblin = model('gob', { name: 'Goblin', layer: 'objects', left: 1000, top: 840, width: 80, height: 80, page_id: 'STALE' });
  const page = { id: pageId, attributes: { grid_type: 'square', snapping_increment: snap, width: 73, height: 41, name: 'P' } };
  page.thegraphics = collection([goblin]);
  const sockets = [];
  class FakeSocket {
    constructor() { this.readyState = 1; this.sent = []; this.listeners = {}; sockets.push(this); }
    addEventListener(ev, h) { (this.listeners[ev] ||= []).push(h); }
    send(d) { this.sent.push(JSON.parse(d)); }
    close() {}
    emit(ev, data) { (this.listeners[ev] || []).forEach((h) => h(data)); }
  }
  const win = {
    Campaign: { engine: { page }, activePage: () => page },
    MeshScene: { getMeshByName: () => ({ scaling: { x: 73 * 70, y: 41 * 70 }, position: { x: 0, y: 0 } }) },
    WebSocket: FakeSocket,
    console: { log() {} },
  };
  return { win, goblin, page, sockets };
}

const now = (fn, ms) => (ms ? 0 : fn()); // run zero-delay callbacks synchronously, never TTL cleanups
const noInterval = () => 0;

test('readPage applies the validated cell contract (70 * snapping_increment)', () => {
  assert.equal(readPage(fakeWindow({ snap: 1 }).win).effectiveCellSize, 70);
  assert.ok(Math.abs(readPage(fakeWindow({ snap: 1.1428571428571428 }).win).effectiveCellSize - 80) < 1e-9);
});

test('hex grids are rejected explicitly', () => {
  const { win, page } = fakeWindow();
  page.attributes.grid_type = 'hex';
  assert.throws(() => readPage(win), /UNSUPPORTED_GRID_TYPE/);
});

test('on connect the bridge sends HELLO, PAGE_STATE and a snapshot using the observed page id', () => {
  const { win, sockets } = fakeWindow();
  const b = install(win, { role: 'gm', schedule: now, every: noInterval });
  sockets[0].emit('open');
  const types = sockets[0].sent.map((m) => m.type);
  assert.deepEqual(types, ['HELLO', 'PAGE_STATE', 'TOKENS_SNAPSHOT']);
  assert.equal(sockets[0].sent[2].tokens[0].pageId, 'pg', 'stale token page_id is not trusted');
  b.stop();
});

test('MOVE_TOKEN echo is tagged local-command with its commandId; manual move is roll20', () => {
  const { win, goblin, sockets } = fakeWindow();
  const b = install(win, { role: 'gm', schedule: now, every: noInterval });
  const s = sockets[0];
  s.emit('open');
  s.emit('message', { data: JSON.stringify({ type: 'MOVE_TOKEN', commandId: 'c1', tokenId: 'gob', left: 280, top: 360 }) });
  const echo = s.sent.at(-1);
  assert.equal(echo.type, 'TOKEN_CHANGED');
  assert.equal(echo.origin, 'local-command');
  assert.equal(echo.commandId, 'c1');
  goblin.set({ left: 440 });
  const manual = s.sent.at(-1);
  assert.equal(manual.origin, 'roll20');
  assert.equal(manual.commandId, undefined);
  b.stop();
});

test('token removal is reported', () => {
  const { win, goblin, page, sockets } = fakeWindow();
  const b = install(win, { role: 'gm', schedule: now, every: noInterval });
  sockets[0].emit('open');
  page.thegraphics.remove(goblin);
  assert.deepEqual(sockets[0].sent.at(-1), { type: 'TOKEN_REMOVED', tokenId: 'gob' });
  b.stop();
});

test('unknown token in MOVE_TOKEN produces a BRIDGE_ERROR, not a crash', () => {
  const { win, sockets } = fakeWindow();
  const b = install(win, { role: 'gm', schedule: now, every: noInterval });
  sockets[0].emit('open');
  sockets[0].emit('message', { data: JSON.stringify({ type: 'MOVE_TOKEN', commandId: 'c', tokenId: 'nope', left: 1, top: 1 }) });
  assert.equal(sockets[0].sent.at(-1).code, 'TOKEN_NOT_FOUND');
  b.stop();
});

test('table role does not accept token commands', () => {
  const { win, sockets } = fakeWindow();
  win.Campaign.engine.moveCamera = () => {};
  win.Campaign.engine.cameraTransform = { position: { x: 0, y: 0, clone: () => ({ copyFromFloats() {} }) } };
  const b = install(win, { role: 'table', schedule: now, every: noInterval });
  sockets[0].emit('open');
  sockets[0].emit('message', { data: JSON.stringify({ type: 'MOVE_TOKEN', commandId: 'c', tokenId: 'gob', left: 1, top: 1 }) });
  assert.equal(sockets[0].sent.at(-1).type, 'BRIDGE_ERROR');
  b.stop();
});

test('role is detected from is_gm: GM tab = gm, player-launched tab = table', () => {
  const { detectRole } = require('../bridge/roll20-bridge');
  assert.equal(detectRole({ is_gm: true }), 'gm');
  assert.equal(detectRole({ is_gm: false }), 'table');
});

test('autoInstall waits for Roll20 readiness, then installs once', () => {
  const { autoInstall } = require('../bridge/roll20-bridge');
  const { win, sockets } = fakeWindow();
  let tickFn;
  autoInstall(win, { every: (fn) => { tickFn = fn; return 1; } });
  tickFn();
  assert.equal(sockets.length, 0, 'is_gm unknown yet');
  win.is_gm = true;
  tickFn();
  assert.equal(sockets.length, 1);
  assert.equal(win.__MellonBridge.role, 'gm');
  win.__MellonBridge.stop();
});

test('a table bridge with GM permission refuses to drive the projection', () => {
  const { win, sockets } = fakeWindow();
  win.is_gm = true;
  win.Campaign.engine.moveCamera = () => { throw new Error('must not move'); };
  win.Campaign.engine.cameraTransform = { position: { x: 0, y: 0, clone: () => ({ copyFromFloats() {} }) } };
  const b = install(win, { role: 'table', schedule: now, every: noInterval });
  sockets[0].emit('open');
  assert.equal(sockets[0].sent[0].isGm, true);
  sockets[0].emit('message', { data: JSON.stringify({ type: 'RECONCILE_VIEWPORT', pageId: 'pg', desiredXCells: 1, desiredYCells: 0 }) });
  assert.equal(sockets[0].sent.at(-1).code, 'TABLE_HAS_GM_PERMISSION');
  b.stop();
});

test('readiness waits for Roll20 loading flags', () => {
  const { isRoll20Ready } = require('../bridge/roll20-bridge');
  const { win, page } = fakeWindow();
  win.is_gm = true;
  page.isEverythingLoaded = false;
  assert.equal(isRoll20Ready(win), false);
  page.isEverythingLoaded = () => true;
  assert.equal(isRoll20Ready(win), true);
});

test('table bridge retries the viewport until the 3D scene exists', () => {
  const { win, sockets } = fakeWindow();
  win.Campaign.engine.moveCamera = () => {};
  win.Campaign.engine.cameraTransform = { position: { x: 70, y: 0, clone: () => ({ copyFromFloats() {} }) } };
  const scene = win.MeshScene;
  delete win.MeshScene;
  let poll;
  const b = install(win, { role: 'table', schedule: now, every: (fn) => { poll = poll || fn; return 1; } });
  sockets[0].emit('open');
  assert.equal(sockets[0].sent.at(-1).code, 'NOT_READY');
  win.MeshScene = scene;
  poll();
  const v = sockets[0].sent.at(-1);
  assert.equal(v.type, 'VIEWPORT_STATE');
  b.stop();
});

test('pageToScreen maps Roll20 page pixels through the orthographic camera', () => {
  const { pageToScreen } = require('../bridge/roll20-bridge.js');
  const win = { Campaign: { engine: {
    camera: { _orthoLeft: -244.5, _orthoRight: 244.5, _orthoTop: 170.5, _orthoBottom: -170.5, _position: { x: 0, y: 0 } },
    cameraTransform: { position: { x: 2555, y: -1435 } },
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 489, height: 341 }) },
  } } };
  const center = pageToScreen(win, 2555, 1435);
  assert.equal(center.x, 244.5); assert.equal(center.y, 170.5); assert.equal(center.scale, 1);
  win.Campaign.engine.camera._orthoLeft = -122.25; win.Campaign.engine.camera._orthoRight = 122.25; // zoom 2
  assert.equal(pageToScreen(win, 2555 + 10, 1435).x, 244.5 + 20);
});

test('zoomForCell converts the wanted on-screen cell size to a Roll20 zoom', () => {
  const { zoomForCell } = require('../bridge/roll20-bridge.js');
  const win = { Campaign: { engine: { canvas: { width: 1920, getBoundingClientRect: () => ({ width: 1920 }) } } } };
  assert.equal(zoomForCell(win, 48.768, 70), 48.768 / 70);
  win.Campaign.engine.canvas.width = 3840; // render at 2x device pixels
  assert.equal(zoomForCell(win, 48.768, 70), (48.768 / 70) * 2);
});

test('screenToPage inverts pageToScreen and alignment snaps the corner to the grid', () => {
  const { pageToScreen, screenToPage, alignTableGrid } = require('../bridge/roll20-bridge.js');
  const pos = { x: 2555, y: -1435 };
  const moves = [];
  pos.clone = () => ({ copyFromFloats(x, y) { this.x = x; this.y = y; } });
  const win = { Campaign: { engine: {
    camera: { _orthoLeft: -500, _orthoRight: 500, _orthoTop: 250, _orthoBottom: -250, _position: { x: 0, y: 0 } },
    cameraTransform: { position: pos },
    canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 1000, height: 500 }) },
    moveCamera(d) { moves.push(d); pos.x += d.x; pos.y += d.y; },
  } } };
  const p = screenToPage(win, 123, 45);
  const back = pageToScreen(win, p.x, p.y);
  assert.ok(Math.abs(back.x - 123) < 1e-9 && Math.abs(back.y - 45) < 1e-9);
  const a = alignTableGrid(win, 80); // corner at page (2055, 1185) → snaps to (2080, 1200)
  assert.equal(a.gridX, 26); assert.equal(a.gridY, 15); assert.equal(moves.length, 1);
  const c = screenToPage(win, 0, 0);
  assert.ok(Math.abs(c.x - 26 * 80) < 1e-9 && Math.abs(c.y - 15 * 80) < 1e-9);
  assert.equal(alignTableGrid(win, 80).moved, false);
});

test('reinforced grid follows the Roll20 camera and can be turned off', () => {
  const { renderGrid, pageToScreen } = require('../bridge/roll20-bridge.js');
  const byId = new Map();
  const el = () => ({
    attrs: {}, children: [],
    setAttribute(k, v) { this.attrs[k] = String(v); }, getAttribute(k) { return this.attrs[k] ?? null; },
    appendChild(c) { this.children.push(c); if (c.id) byId.set(c.id, c); }, remove() { byId.delete(this.id); },
  });
  const ct = { x: 2000, y: -1500 };
  const win = {
    innerWidth: 800, innerHeight: 600,
    document: { getElementById: (id) => byId.get(id) || null, createElementNS: el, body: el() },
    Campaign: { engine: {
      camera: { _orthoLeft: -400, _orthoRight: 400, _orthoTop: 300, _orthoBottom: -300 },
      cameraTransform: { position: ct }, canvas: { getBoundingClientRect: () => ({ left: 0, top: 0, width: 800, height: 600 }) },
    } },
  };
  const xs = () => [...byId.get('mellon-grid').children[0].attrs.d.matchAll(/M([\d.]+) 0V/g)].map((m) => Number(m[1]));
  renderGrid(win, 2, 80);
  // page x=1600 is the left edge, exactly cell 20
  assert.equal(pageToScreen(win, 1600, 0).x, 0);
  assert.deepEqual(xs(), [0, 80, 160, 240, 320, 400, 480, 560, 640, 720, 800]);
  const first = byId.get('mellon-grid');
  renderGrid(win, 2, 80);
  assert.equal(byId.get('mellon-grid'), first); // unchanged camera: not redrawn
  ct.x += 10;
  renderGrid(win, 2, 80);
  assert.equal(xs()[0], 70);
  renderGrid(win, 0, 80);
  assert.equal(byId.has('mellon-grid'), false);
});
