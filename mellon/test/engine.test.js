'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { MellonEngine, MellonError, REASON, SYNC } = require('../engine');

function setup({ cell = 70, connected = true } = {}) {
  const sent = [];
  const events = [];
  let clock = 1000;
  let n = 0;
  const engine = new MellonEngine({
    send: (m) => { sent.push(m); return connected ? 1 : 0; },
    onEvent: (e) => events.push(e),
    now: () => clock,
    createCommandId: () => `cmd-${++n}`,
  });
  engine.setPage({ pageId: 'p1', effectiveCellSize: cell });
  return {
    engine, sent, events,
    advance(ms) { clock += ms; },
    setConnected(v) { connected = v; },
  };
}

// 1x1 token at canonical cell (gx,gy) for a given cell size
function token1(id, gx, gy, cell = 70, extra = {}) {
  return { id, name: id, pageId: 'p1', left: (gx + 0.5) * cell, top: (gy + 0.5) * cell, width: cell, height: cell, ...extra };
}

function status(engine, id) {
  return engine.getState().miniatures.find((m) => m.id === id);
}

test('placing a bound miniature sends a canonical MOVE_TOKEN (cell 70)', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 2, 2)]);
  engine.bind('m1', 't1');
  engine.place('m1', 13, 14);
  assert.deepEqual(sent, [{ type: 'MOVE_TOKEN', commandId: 'cmd-1', tokenId: 't1', left: 945, top: 1015 }]);
  assert.equal(status(engine, 'm1').sync, SYNC.PENDING);
});

test('cell 80 regression: 3x3 token goes to the validated Jumpgate geometry', () => {
  const { engine, sent } = setup({ cell: 80 });
  engine.syncTokens([{ id: 't1', name: 'Ogre', pageId: 'p1', left: 120, top: 120, width: 240, height: 240 }]);
  engine.bind('m1', 't1');
  engine.place('m1', 10, 9);
  assert.equal(sent[0].left, 920);
  assert.equal(sent[0].top, 840);
});

test('footprint comes from Roll20 geometry including real float noise (4x4 at 70)', () => {
  const { engine, sent } = setup();
  engine.syncTokens([{ id: 't1', name: 'D', pageId: 'p1', left: 140, top: 140, width: 280.00006103515625, height: 280 }]);
  engine.bind('m1', 't1');
  engine.place('m1', 13, 11);
  assert.equal(sent[0].left, 1050);
  assert.equal(sent[0].top, 910);
});

test('matching echo confirms and becomes SYNCED', () => {
  const { engine } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 3, 4);
  const r = engine.tokenChanged(token1('t1', 3, 4), { origin: 'local-command', commandId: 'cmd-1' });
  assert.equal(r, 'confirmed');
  assert.equal(status(engine, 'm1').sync, SYNC.SYNCED);
});

test('repeated placement on the same cell is a no-op (jitter / duplicate events)', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 3, 4);
  const r = engine.place('m1', 3, 4);
  assert.equal(r.changed, false);
  assert.equal(sent.length, 1);
});

test('placing where the token already is sends nothing and is SYNCED', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 5, 5)]);
  engine.bind('m1', 't1');
  engine.place('m1', 5, 5);
  assert.equal(sent.length, 0);
  assert.equal(status(engine, 'm1').sync, SYNC.SYNCED);
});

test('Roll20 wins: a manual Roll20 move is not overwritten, table signals OUT_OF_SYNC', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 3, 4);
  engine.tokenChanged(token1('t1', 3, 4), { origin: 'local-command', commandId: 'cmd-1' });
  const r = engine.tokenChanged(token1('t1', 8, 8), { origin: 'roll20' });
  assert.equal(r, 'remote');
  const s = status(engine, 'm1');
  assert.equal(s.sync, SYNC.OUT_OF_SYNC);
  assert.equal(s.reason, REASON.ROLL20_DIFFERS);
  assert.deepEqual([s.roll20.gridX, s.roll20.gridY], [8, 8]); // where to put the mini
  assert.equal(sent.length, 1);
});

test('putting the miniature where Roll20 moved it resolves without a command', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 0, 0);
  engine.tokenChanged(token1('t1', 8, 8), { origin: 'roll20' });
  engine.lift('m1');
  engine.place('m1', 8, 8);
  assert.equal(sent.length, 0);
  assert.equal(status(engine, 'm1').sync, SYNC.SYNCED);
});

test('a roll20 move during a pending command cancels the expectation (Roll20 wins)', () => {
  const { engine } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 3, 4);
  engine.tokenChanged(token1('t1', 9, 9), { origin: 'roll20' });
  assert.equal(status(engine, 'm1').sync, SYNC.OUT_OF_SYNC);
});

test('echo of a superseded command is not treated as a remote move', () => {
  const { engine, events } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.place('m1', 3, 4);
  engine.lift('m1');
  engine.place('m1', 5, 5);
  const r = engine.tokenChanged(token1('t1', 3, 4), { origin: 'local-command', commandId: 'cmd-1' });
  assert.equal(r, 'superseded-echo');
  assert.ok(!events.some((e) => e.type === 'REMOTE_MOVE'));
  assert.equal(engine.tokenChanged(token1('t1', 5, 5), { origin: 'local-command', commandId: 'cmd-2' }), 'confirmed');
  assert.equal(status(engine, 'm1').sync, SYNC.SYNCED);
});

test('unknown local echo is never reclassified as remote', () => {
  const { engine, events } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  assert.equal(engine.tokenChanged(token1('t1', 2, 2), { origin: 'local-command', commandId: 'zzz' }), 'unmatched-echo');
  assert.ok(!events.some((e) => e.type === 'REMOTE_MOVE'));
});

test('unbound tokens (remote players) are ignored', () => {
  const { engine, events } = setup();
  engine.syncTokens([token1('remote', 1, 1)]);
  const before = events.length;
  assert.equal(engine.tokenChanged(token1('remote', 6, 6), { origin: 'roll20' }), 'unbound');
  assert.equal(events.length, before);
});

test('offline placement is queued and delivered once on reconnect snapshot', () => {
  const h = setup({ connected: false });
  h.engine.syncTokens([token1('t1', 0, 0)]);
  h.engine.bind('m1', 't1');
  h.engine.place('m1', 3, 4);
  assert.equal(status(h.engine, 'm1').sync, SYNC.PENDING);
  h.setConnected(true);
  h.engine.syncTokens([token1('t1', 0, 0)]);
  assert.equal(h.sent.length, 2);
  assert.equal(h.sent[1].left, 245);
  h.engine.syncTokens([token1('t1', 0, 0)]);
  assert.equal(h.sent.length, 2, 'not resent once delivered');
});

test('unconfirmed command times out into a real comparison', () => {
  const h = setup();
  h.engine.syncTokens([token1('t1', 0, 0)]);
  h.engine.bind('m1', 't1');
  h.engine.place('m1', 3, 4);
  h.advance(10001);
  h.engine.tick();
  assert.ok(h.events.some((e) => e.type === 'COMMAND_TIMEOUT'));
  assert.equal(status(h.engine, 'm1').sync, SYNC.OUT_OF_SYNC);
});

test('invalid footprint blocks movement and is reported', () => {
  const { engine, sent } = setup({ cell: 80 });
  engine.syncTokens([{ id: 't1', name: 'x', pageId: 'p1', left: 930, top: 840, width: 100, height: 80 }]);
  engine.bind('m1', 't1');
  engine.place('m1', 1, 1);
  assert.equal(sent.length, 0);
  assert.equal(status(engine, 'm1').reason, REASON.INVALID_FOOTPRINT);
});

test('off-grid token is reported and a physical placement snaps it to the cell', () => {
  const { engine, sent } = setup({ cell: 80 });
  engine.syncTokens([{ id: 't1', name: 'x', pageId: 'p1', left: 930, top: 840, width: 240, height: 240 }]);
  engine.bind('m1', 't1');
  assert.equal(status(engine, 'm1').roll20.status, 'OFF_GRID');
  engine.place('m1', 10, 9);
  assert.equal(sent[0].left, 920);
});

test('cell size change reinterprets existing tokens (280px is 3.5 cells at 80)', () => {
  const { engine } = setup();
  engine.syncTokens([{ id: 't1', name: 'x', pageId: 'p1', left: 1050, top: 910, width: 280, height: 280 }]);
  engine.bind('m1', 't1');
  engine.setPage({ pageId: 'p1', effectiveCellSize: 80 });
  assert.equal(status(engine, 'm1').reason, REASON.INVALID_FOOTPRINT);
});

test('token on another page is not moved', () => {
  const { engine, sent } = setup();
  engine.syncTokens([token1('t1', 0, 0, 70, { pageId: 'p2' })]);
  engine.bind('m1', 't1');
  engine.place('m1', 2, 2);
  assert.equal(sent.length, 0);
  assert.equal(status(engine, 'm1').reason, REASON.OTHER_PAGE);
});

test('removed token keeps the binding and reports TOKEN_MISSING', () => {
  const { engine } = setup();
  engine.syncTokens([token1('t1', 0, 0)]);
  engine.bind('m1', 't1');
  engine.tokenRemoved('t1');
  assert.equal(status(engine, 'm1').sync, SYNC.TOKEN_MISSING);
  assert.deepEqual(engine.getBindings(), { m1: 't1' });
});

test('bindings survive a restart through the constructor', () => {
  const engine = new MellonEngine({ bindings: { m1: 't1', m2: 't2' } });
  assert.deepEqual(engine.getBindings(), { m1: 't1', m2: 't2' });
});

test('a token cannot be bound to two miniatures; inputs are validated', () => {
  const { engine } = setup();
  engine.bind('m1', 't1');
  assert.throws(() => engine.bind('m2', 't1'), (e) => e instanceof MellonError && e.code === 'TOKEN_ALREADY_BOUND');
  assert.throws(() => engine.place('m1', 1.5, 2), /INVALID_CELL/);
  assert.throws(() => engine.place('nope', 1, 2), /MINIATURE_NOT_BOUND/);
});

test('disconnect marks in-flight commands for redelivery', () => {
  const h = setup();
  h.engine.syncTokens([token1('t1', 0, 0)]);
  h.engine.bind('m1', 't1');
  h.engine.place('m1', 3, 4);
  h.engine.bridgeDisconnected();
  h.engine.syncTokens([token1('t1', 0, 0)]);
  assert.equal(h.sent.length, 2);
});

test('a bound token appearing after an empty snapshot is not a remote move (page still loading)', () => {
  const { engine, events } = setup();
  engine.syncTokens([token1('t1', 2, 2)]);
  engine.bind('m1', 't1');
  engine.place('m1', 2, 2);
  engine.syncTokens([]); // new tab connected before Roll20 loaded its tokens
  assert.equal(engine.tokenChanged(token1('t1', 2, 2), { origin: 'roll20' }), 'appeared');
  assert.ok(!events.some((e) => e.type === 'REMOTE_MOVE'));
  assert.equal(status(engine, 'm1').sync, SYNC.SYNCED);
});
