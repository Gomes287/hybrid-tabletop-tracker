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
