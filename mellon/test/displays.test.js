'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { pickDisplays, moveToDisplay } = require('../../app/displays.js');

const mac = { id: 1, internal: true, bounds: { x: 0, y: 0, width: 1470, height: 956 } };
const proj = { id: 2, internal: false, bounds: { x: 1470, y: 0, width: 1280, height: 720 } };

test('the projector is the external display, even when macOS calls it primary', () => {
  assert.equal(pickDisplays([mac, proj], proj).projector, proj);
  assert.equal(pickDisplays([mac, proj], mac).projector, proj);
  assert.equal(pickDisplays([mac], mac).projector, null);
});

test('a table window full screen on the wrong display is moved to the projector', async () => {
  let full = true, bounds = { ...mac.bounds };
  const win = {
    isDestroyed: () => false, isFullScreen: () => full, getBounds: () => bounds,
    setBounds: (b) => { assert.equal(full, false); bounds = b; },
    setFullScreen: (v) => { full = v; if (v) bounds = { ...(bounds.x >= 1470 ? proj : mac).bounds }; },
  };
  assert.equal(await moveToDisplay(win, proj, { settle: 1 }), true);
  assert.deepEqual(bounds, proj.bounds);
});
