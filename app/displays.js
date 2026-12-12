'use strict';
// Which screen is the GM's and which is the projector, and keeping the table
// window full screen on the projector even when it is plugged in later or
// macOS opens the window on the wrong screen.

function pickDisplays(displays, primary) {
  const gm = displays.find((d) => d.internal) || primary;
  return { gm, projector: displays.find((d) => d.id !== gm.id) || null };
}

// "On the projector" = full screen and centered on that display.
function isOnDisplay(win, display) {
  const b = win.getBounds();
  const x = b.x + b.width / 2 - display.bounds.x;
  const y = b.y + b.height / 2 - display.bounds.y;
  return win.isFullScreen() && x >= 0 && y >= 0 && x < display.bounds.width && y < display.bounds.height
    && Math.abs(b.width - display.bounds.width) <= 2;
}

const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// One full screen change at a time: macOS animates it and drops overlaps.
async function moveToDisplay(win, display, { tries = 4, settle = 1500, log = () => {} } = {}) {
  for (let i = 0; i < tries; i += 1) {
    if (win.isDestroyed()) return false;
    if (isOnDisplay(win, display)) return true;
    if (win.isFullScreen()) { win.setFullScreen(false); await wait(settle); }
    if (win.isDestroyed()) return false;
    const d = display.bounds;
    win.setBounds({ x: d.x + 40, y: d.y + 40, width: d.width - 80, height: d.height - 80 });
    await wait(300);
    if (win.isDestroyed()) return false;
    win.setFullScreen(true);
    await wait(settle);
    if (!win.isDestroyed()) log('table placement', i + 1, JSON.stringify(win.getBounds()), win.isFullScreen());
  }
  return !win.isDestroyed() && isOnDisplay(win, display);
}

module.exports = { pickDisplays, isOnDisplay, moveToDisplay };
