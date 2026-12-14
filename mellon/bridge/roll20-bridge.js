// Mellon unified Roll20 browser bridge.
//
// Injected into a Roll20 editor tab. One script, two roles:
//   role "gm"    — GM session: observes and moves tokens of the active page.
//   role "table" — Table View session (SPIKE 003): owns the viewport/camera.
// Set window.MELLON_ROLE before injecting (default "gm").
//
// All Roll20 internal / undocumented APIs (Campaign, Backbone models,
// Campaign.engine.moveCamera, MeshScene) are isolated in this file. If a
// Jumpgate update breaks them, the bridge reports BRIDGE_ERROR instead of
// guessing.
(function bootstrap(root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  if (root) root.MellonBridgeAPI = api;
  // Manual console injection installs immediately; the userscript sets
  // MELLON_DEFER and calls api.autoInstall() once Roll20 is ready.
  if (root && root.Campaign && !root.MELLON_DEFER) {
    api.install(root, { role: root.MELLON_ROLE || api.detectRole(root) });
  }
})(typeof window === 'undefined' ? null : window, () => {
  'use strict';

  const VERSION = '1.9.0';
  const BRIDGE_KEY = '__MellonBridge';
  const SOCKET_URL = 'ws://127.0.0.1:8765/bridge';
  const RECONNECT_DELAY_MS = 2000;
  const PAGE_POLL_MS = 1000;
  const COMMAND_TTL_MS = 10000;
  const ROLL20_BASE_UNIT = 70; // validated contract: cell = 70 * snapping_increment
  const ROLL20_BASE_UNIT_TOLERANCE = 0.01;
  // Jumpgate quantizes the camera to screen pixels when zoom != 1 (observed
  // 2026-12-12: ~1.5 px residual at cell 80). 0.01 never converged there.
  const RECONCILIATION_EPSILON_CELLS = 0.05;

  class BridgeError extends Error {
    constructor(code, detail) {
      super(`${code}: ${detail}`);
      this.code = code;
      this.detail = detail;
    }
  }
  const fail = (code, detail) => { throw new BridgeError(code, detail); };

  // ------------------------------------------------------------ page/grid

  function readPage(win) {
    const Campaign = win.Campaign;
    if (!Campaign) fail('ROLL20_UNSUPPORTED', 'window.Campaign is not available');
    const engine = Campaign.engine;
    const page = (engine && engine.page) ||
      (typeof Campaign.activePage === 'function' ? Campaign.activePage() : null);
    if (!page || !page.attributes) fail('ROLL20_UNSUPPORTED', 'active page is not available');
    const pageId = page.id;
    if (typeof pageId !== 'string' || !pageId) fail('ROLL20_UNSUPPORTED', 'page id unavailable');
    const a = page.attributes;
    if (a.grid_type !== 'square') fail('UNSUPPORTED_GRID_TYPE', `expected square, got ${a.grid_type}`);
    const snap = Number(a.snapping_increment);
    if (!Number.isFinite(snap) || snap <= 0) fail('ROLL20_UNSUPPORTED', 'invalid snapping_increment');

    // Consistency check only (never used to derive the cell size).
    const mesh = win.MeshScene && typeof win.MeshScene.getMeshByName === 'function'
      ? win.MeshScene.getMeshByName('tabletop-square-grid') : null;
    if (mesh && mesh.scaling) {
      const w = Number(a.width);
      const h = Number(a.height);
      const bx = Math.abs(Number(mesh.scaling.x)) / w;
      const by = Math.abs(Number(mesh.scaling.y)) / h;
      if (Number.isFinite(bx) && Number.isFinite(by) &&
        (Math.abs(bx - ROLL20_BASE_UNIT) > ROLL20_BASE_UNIT_TOLERANCE ||
          Math.abs(by - ROLL20_BASE_UNIT) > ROLL20_BASE_UNIT_TOLERANCE)) {
        fail('ROLL20_UNSUPPORTED', `renderer base unit mismatch: ${bx},${by}`);
      }
    }
    return { page, pageId, effectiveCellSize: ROLL20_BASE_UNIT * snap, name: a.name || '' };
  }

  // The token's own page_id attribute is unreliable (copied pages keep the
  // original page_id), so the page we are observing is the source of truth.
  function tokenSnapshot(token, pageId) {
    return {
      id: token.id,
      name: token.get('name') || '',
      layer: token.get('layer') || '',
      pageId,
      left: Number(token.get('left')),
      top: Number(token.get('top')),
      width: Number(token.get('width')),
      height: Number(token.get('height')),
    };
  }

  // ------------------------------------------------------------- viewport

  function observeViewport(win) {
    const { pageId, effectiveCellSize, page } = readPage(win);
    const engine = win.Campaign.engine;
    if (!engine || typeof engine.moveCamera !== 'function') fail('ROLL20_VIEWPORT_UNSUPPORTED', 'moveCamera unavailable');
    const cam = engine.cameraTransform && engine.cameraTransform.position;
    if (!cam || typeof cam.clone !== 'function') fail('ROLL20_VIEWPORT_UNSUPPORTED', 'cameraTransform unavailable');
    if (!win.MeshScene || typeof win.MeshScene.getMeshByName !== 'function') {
      fail('NOT_READY', 'Roll20 3D scene (MeshScene) is still loading');
    }
    const mesh = win.MeshScene.getMeshByName('tabletop-square-grid');
    if (!mesh || !mesh.position) fail('ROLL20_VIEWPORT_UNSUPPORTED', 'grid mesh unavailable');
    const gx = Number(mesh.position.x);
    const gy = Number(mesh.position.y);
    void page;
    return {
      pageId,
      effectiveCellSize,
      observedXCells: (Number(cam.x) - gx) / effectiveCellSize,
      observedYCells: (Number(cam.y) - gy) / effectiveCellSize,
    };
  }

  function reconcileViewport(win, { pageId, desiredXCells, desiredYCells, epsilonCells = RECONCILIATION_EPSILON_CELLS }) {
    if (!Number.isInteger(desiredXCells) || !Number.isInteger(desiredYCells)) {
      fail('INVALID_DESIRED_VIEWPORT', 'desired cells must be integers');
    }
    const before = observeViewport(win);
    if (before.pageId !== pageId) fail('PAGE_MISMATCH', `desired ${pageId}, observed ${before.pageId}`);
    const ex = desiredXCells - before.observedXCells;
    const ey = desiredYCells - before.observedYCells;
    const moved = Math.abs(ex) > epsilonCells || Math.abs(ey) > epsilonCells;
    if (moved) {
      const engine = win.Campaign.engine;
      const delta = engine.cameraTransform.position.clone();
      delta.copyFromFloats(ex * before.effectiveCellSize, ey * before.effectiveCellSize, 0);
      engine.moveCamera(delta);
    }
    return { pageId, desiredXCells, desiredYCells, observedBefore: before, observedAfter: observeViewport(win), moved };
  }

  // ------------------------------------------------------- table signals

  // Converts Roll20 page pixels (token left/top space) to screen pixels of the
  // table window. Roll20 renders with an orthographic Babylon camera parented
  // to cameraTransform; world Y is the negated page Y.
  function pageToScreen(win, pageX, pageY) {
    const engine = win.Campaign && win.Campaign.engine;
    const cam = engine && engine.camera;
    const ct = engine && engine.cameraTransform && engine.cameraTransform.position;
    const canvas = engine && engine.canvas;
    if (!cam || !ct || !canvas || !Number.isFinite(cam._orthoLeft)) {
      fail('ROLL20_VIEWPORT_UNSUPPORTED', 'orthographic camera unavailable');
    }
    const rect = canvas.getBoundingClientRect();
    const camX = Number(ct.x) + Number((cam._position && cam._position.x) || 0);
    const camY = Number(ct.y) + Number((cam._position && cam._position.y) || 0);
    const sx = rect.width / (cam._orthoRight - cam._orthoLeft);
    const sy = rect.height / (cam._orthoTop - cam._orthoBottom);
    return {
      x: rect.left + (pageX - camX - cam._orthoLeft) * sx,
      y: rect.top + (cam._orthoTop - (-pageY - camY)) * sy,
      scale: sx,
    };
  }

  // Inverse of pageToScreen.
  function screenToPage(win, x, y) {
    const engine = win.Campaign.engine;
    const cam = engine.camera;
    const ct = engine.cameraTransform.position;
    const rect = engine.canvas.getBoundingClientRect();
    const camX = Number(ct.x) + Number((cam._position && cam._position.x) || 0);
    const camY = Number(ct.y) + Number((cam._position && cam._position.y) || 0);
    const sx = rect.width / (cam._orthoRight - cam._orthoLeft);
    const sy = rect.height / (cam._orthoTop - cam._orthoBottom);
    return { x: (x - rect.left) / sx + camX + cam._orthoLeft, y: (y - rect.top) / sy - cam._orthoTop - camY };
  }

  // Moves the camera (less than half a cell) so the window's top-left corner
  // sits exactly on a Roll20 cell corner. Then table cell (col,row) is Roll20
  // cell (origin.gridX + col, origin.gridY + row).
  function alignTableGrid(win, effectiveCellSize) {
    const p0 = screenToPage(win, 0, 0);
    const gridX = Math.round(p0.x / effectiveCellSize);
    const gridY = Math.round(p0.y / effectiveCellSize);
    const dxPage = gridX * effectiveCellSize - p0.x;
    const dyPage = gridY * effectiveCellSize - p0.y;
    let moved = false;
    if (Math.abs(dxPage) > 0.5 || Math.abs(dyPage) > 0.5) {
      const engine = win.Campaign.engine;
      const delta = engine.cameraTransform.position.clone();
      delta.copyFromFloats(dxPage, -dyPage, 0); // world Y is the negated page Y
      engine.moveCamera(delta);
      moved = true;
    }
    return { gridX, gridY, moved };
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';
  function renderSignals(win, signals, cellSize) {
    const doc = win.document;
    let svg = doc.getElementById('mellon-signals');
    if (!signals.length || !cellSize) { if (svg) svg.remove(); return; }
    if (!svg) {
      svg = doc.createElementNS(SVG_NS, 'svg');
      svg.id = 'mellon-signals';
      svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647');
      doc.body.appendChild(svg);
    }
    const el = (tag, attrs, parent) => {
      const n = doc.createElementNS(SVG_NS, tag);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, v);
      (parent || svg).appendChild(n);
      return n;
    };
    while (svg.firstChild) svg.firstChild.remove();
    for (const sig of signals) {
      const a = pageToScreen(win, sig.to.gridX * cellSize, sig.to.gridY * cellSize);
      const size = cellSize * a.scale;
      const w = size * sig.to.w, h = size * sig.to.h;
      const cx = a.x + w / 2, cy = a.y + h / 2;
      if (sig.from) {
        const f = pageToScreen(win, sig.from.gridX * cellSize, sig.from.gridY * cellSize);
        const fx = f.x + size / 2, fy = f.y + size / 2;
        el('line', { x1: fx, y1: fy, x2: cx, y2: cy, stroke: '#ffd166', 'stroke-width': Math.max(2, size / 14), 'stroke-dasharray': `${size / 5} ${size / 6}`, opacity: 0.85 });
        el('rect', { x: f.x + 2, y: f.y + 2, width: size - 4, height: size - 4, rx: size / 8, fill: 'rgba(248,81,73,0.18)', stroke: '#f85149', 'stroke-width': Math.max(2, size / 12) });
        const d = size * 0.28;
        el('path', { d: `M${fx - d} ${fy - d} L${fx + d} ${fy + d} M${fx + d} ${fy - d} L${fx - d} ${fy + d}`, stroke: '#f85149', 'stroke-width': Math.max(3, size / 9), 'stroke-linecap': 'round' });
      }
      const ring = el('rect', { x: a.x + 2, y: a.y + 2, width: w - 4, height: h - 4, rx: size / 6, fill: 'rgba(255,209,102,0.22)', stroke: '#ffd166', 'stroke-width': Math.max(3, size / 9) });
      el('animate', { attributeName: 'opacity', values: '1;0.35;1', dur: '1.2s', repeatCount: 'indefinite' }, ring);
      const label = el('text', { x: cx, y: a.y - size * 0.18, 'text-anchor': 'middle', fill: '#ffd166', 'font-family': 'system-ui, sans-serif', 'font-weight': '700', 'font-size': Math.max(12, size * 0.32), stroke: '#000', 'stroke-width': Math.max(2, size / 30), 'paint-order': 'stroke' });
      label.textContent = sig.label;
    }
  }

  // ------------------------------------------------- table display (clean + scale)

  // The projection shows only the map: Roll20 chrome is hidden and the canvas
  // fills the window. Player-session only; never applied to the GM window.
  const CLEAN_CSS = [
    '#rightsidebar,#playerzone,#avatarContainer,#vm-master-toolbar,#vm_zoom_buttons,#sidebarcontrol,',
    '#textchat-input,#toolbar-collapse-handle,#vm_whats_new_feature,.ps__rail-x,.ps__rail-y{display:none!important}',
    '#editor-wrapper,#babylonCanvas{left:0!important;right:0!important;top:0!important;bottom:0!important;',
    'width:100vw!important;height:100vh!important}',
    'body{overflow:hidden!important;cursor:none}',
  ].join('');

  // Roll20 may size its render buffer from its own layout after we restyle:
  // keep the render size matched to the full-window canvas.
  function syncRenderSize(win) {
    const engine = win.Campaign && win.Campaign.engine;
    const canvas = engine && engine.canvas;
    if (!canvas || !engine.babylonEngine) return false;
    const rect = canvas.getBoundingClientRect();
    const level = (engine.babylonEngine.getHardwareScalingLevel && engine.babylonEngine.getHardwareScalingLevel()) || 1;
    const want = Math.round(rect.width / level);
    if (rect.width && Math.abs(canvas.width - want) > 1) {
      engine.babylonEngine.resize();
      if (typeof engine.setZoom === 'function') engine.setZoom(engine.currentZoom);
      return true;
    }
    return false;
  }

  function applyCleanView(win) {
    const doc = win.document;
    if (!doc.getElementById('mellon-clean')) {
      const style = doc.createElement('style');
      style.id = 'mellon-clean';
      style.textContent = CLEAN_CSS;
      doc.head.appendChild(style);
      const engine = win.Campaign && win.Campaign.engine;
      if (engine && engine.babylonEngine) engine.babylonEngine.resize();
      return true;
    }
    return false;
  }

  // Zoom so that one Roll20 cell measures pxPerCell CSS pixels on screen.
  function zoomForCell(win, pxPerCell, effectiveCellSize) {
    const canvas = win.Campaign.engine.canvas;
    const rect = canvas.getBoundingClientRect();
    const renderPerCss = rect.width ? canvas.width / rect.width : 1;
    return (pxPerCell / effectiveCellSize) * renderPerCss;
  }

  function applyScale(win, pxPerCell, effectiveCellSize) {
    const engine = win.Campaign && win.Campaign.engine;
    if (!engine || typeof engine.setZoom !== 'function') fail('ROLL20_VIEWPORT_UNSUPPORTED', 'setZoom unavailable');
    const zoom = zoomForCell(win, pxPerCell, effectiveCellSize);
    if (Math.abs((engine.currentZoom || 0) - zoom) / zoom > 0.002) engine.setZoom(zoom);
    return engine.currentZoom;
  }

  function renderRuler(win, ruler, pxPerCell) {
    const doc = win.document;
    let svg = doc.getElementById('mellon-ruler');
    if (!ruler || !ruler.show || !pxPerCell) { if (svg) svg.remove(); return; }
    if (!svg) {
      svg = doc.createElementNS(SVG_NS, 'svg');
      svg.id = 'mellon-ruler';
      svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647');
      doc.body.appendChild(svg);
    }
    while (svg.firstChild) svg.firstChild.remove();
    const n = ruler.cells || 4;
    const size = n * pxPerCell;
    const x = (win.innerWidth - size) / 2, y = (win.innerHeight - size) / 2;
    const add = (tag, attrs) => { const el = doc.createElementNS(SVG_NS, tag); for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v); svg.appendChild(el); return el; };
    add('rect', { x: 0, y: 0, width: '100%', height: '100%', fill: 'rgba(0,0,0,0.55)' });
    add('rect', { x, y, width: size, height: size, fill: '#fff', stroke: '#000', 'stroke-width': 1 });
    for (let i = 1; i < n; i++) {
      add('line', { x1: x + i * pxPerCell, y1: y, x2: x + i * pxPerCell, y2: y + size, stroke: '#888', 'stroke-width': 1 });
      add('line', { x1: x, y1: y + i * pxPerCell, x2: x + size, y2: y + i * pxPerCell, stroke: '#888', 'stroke-width': 1 });
    }
    const label = add('text', { x: win.innerWidth / 2, y: y - 14, 'text-anchor': 'middle', fill: '#fff', 'font-family': 'system-ui, sans-serif', 'font-weight': '700', 'font-size': 22 });
    label.textContent = ruler.label || '';
  }

  // Reinforced grid, table window only: Roll20's own thin grid is hard to see
  // when projected. A light line over a dark one shows on any map. Level 0 = off.
  const GRID_STYLES = [null,
    { light: 0.02, dark: 0.05, lightAlpha: 0.5, darkAlpha: 0.4 },
    { light: 0.03, dark: 0.08, lightAlpha: 0.8, darkAlpha: 0.6 },
    { light: 0.045, dark: 0.11, lightAlpha: 1, darkAlpha: 0.8 }];
  function renderGrid(win, level, cellSize) {
    const doc = win.document;
    let svg = doc.getElementById('mellon-grid');
    const style = GRID_STYLES[level];
    if (!style || !cellSize) { if (svg) svg.remove(); return; }
    // Lines come from Roll20's real camera, so they sit on its own grid.
    const p = pageToScreen(win, 0, 0);
    const step = cellSize * p.scale;
    if (!(step >= 8)) { if (svg) svg.remove(); return; }
    const W = win.innerWidth, H = win.innerHeight;
    const key = [level, step.toFixed(3), p.x.toFixed(1), p.y.toFixed(1), W, H].join('|');
    if (svg && svg.getAttribute('data-key') === key) return;
    if (svg) svg.remove();
    svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'mellon-grid';
    svg.setAttribute('data-key', key);
    svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483645');
    let d = '';
    for (let i = Math.ceil(-p.x / step - 1e-6); p.x + i * step <= W + 0.5; i++) d += `M${(p.x + i * step).toFixed(2)} 0V${H}`;
    for (let i = Math.ceil(-p.y / step - 1e-6); p.y + i * step <= H + 0.5; i++) d += `M0 ${(p.y + i * step).toFixed(2)}H${W}`;
    for (const [color, width, alpha] of [['#000', style.dark, style.darkAlpha], ['#fff', style.light, style.lightAlpha]]) {
      const path = doc.createElementNS(SVG_NS, 'path');
      path.setAttribute('d', d);
      path.setAttribute('fill', 'none');
      path.setAttribute('stroke', color);
      path.setAttribute('stroke-opacity', alpha);
      path.setAttribute('stroke-width', Math.max(1, width * step).toFixed(2));
      svg.appendChild(path);
    }
    doc.body.appendChild(svg);
  }

  // ------------------------------------------------------------ dice rolls

  // Reads one Roll20 chat message element. Returns null if it has no roll.
  // Two kinds: "/r 1d20" (.rollresult) and character-sheet templates with
  // inline rolls (.inlinerollresult). Roll20 omits the speaker on a run of
  // messages from the same person, so the caller passes the last one seen.
  function readRoll(el, lastBy) {
    const cls = el.classList;
    if (!cls || !cls.contains('message')) return null;
    const byEl = el.querySelector('.by');
    const by = byEl ? byEl.textContent.replace(/:\s*$/, '').replace(/\s*\(GM\)$/, '').trim() : (lastBy || '');
    // Never project secrets: whispers and GM rolls stay off the table.
    if (cls.contains('whisper') || cls.contains('private') || cls.contains('hidden')) return { by, roll: null };
    const crit = (node) => {
      const c = node.className || '';
      if (/critsuccess|fullcrit/.test(c) || node.querySelector('.critsuccess')) return 'success';
      if (/critfail|fullfail/.test(c) || node.querySelector('.critfail')) return 'fail';
      return null;
    };
    const text = (node) => (node ? node.textContent.replace(/\s+/g, ' ').trim() : '');
    if (cls.contains('rollresult')) {
      const total = el.querySelector('.rolled');
      if (!total) return { by, roll: null };
      const formulas = el.querySelectorAll('.formula');
      const label = text(formulas[0]).replace(/^rolling\s+/i, '');
      return { by, roll: { id: el.dataset.messageid || '', by, label, results: [{ value: text(total), crit: crit(el) }] } };
    }
    const template = el.querySelector('[class*="sheet-rolltemplate-"]');
    if (!template) return { by, roll: null };
    const box = template.querySelector('.sheet-result') || template;
    const results = [...box.querySelectorAll('.inlinerollresult')]
      .filter((r) => !r.closest('.sheet-label'))
      .slice(0, 3)
      .map((r) => ({ value: text(r), crit: crit(r) }));
    if (!results.length) return { by, roll: null };
    const labelEl = template.querySelector('.sheet-label, .sheet-header, .sheet-title, .sheet-sublabel');
    const label = text(labelEl).replace(/\s*\(\d+\)$/, '');
    return { by, roll: { id: el.dataset.messageid || '', by, label, results } };
  }

  // Cards on the projected table. The table is seen from every side, so each
  // card is drawn twice: readable from the near edge and, upside down, from
  // the far edge.
  function renderRolls(win, rolls) {
    const doc = win.document;
    let box = doc.getElementById('mellon-rolls');
    if (!rolls.length) { if (box) box.remove(); return; }
    if (!box) {
      box = doc.createElement('div');
      box.id = 'mellon-rolls';
      box.setAttribute('style', 'position:fixed;inset:0;pointer-events:none;z-index:2147483646;font-family:system-ui,sans-serif');
      doc.body.appendChild(box);
    }
    const key = rolls.map((r) => r.id).join(',');
    if (box.getAttribute('data-key') === key) return;
    box.setAttribute('data-key', key);
    while (box.firstChild) box.firstChild.remove();
    const unit = Math.max(10, Math.min(win.innerWidth, win.innerHeight) / 14);
    const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
    const color = { success: '#3ddc84', fail: '#ff5c5c' };
    const cards = rolls.map((r) => `<div style="display:flex;align-items:center;gap:${unit * 0.4}px;background:rgba(10,10,14,.88);border:${Math.max(2, unit * 0.06)}px solid #e8c063;border-radius:${unit * 0.3}px;padding:${unit * 0.2}px ${unit * 0.45}px;color:#fff;max-width:46vw">`
      + `<div style="min-width:0"><div style="font-size:${unit * 0.42}px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.by)}</div>`
      + `<div style="font-size:${unit * 0.34}px;opacity:.8;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">${esc(r.label)}</div></div>`
      + r.results.map((x) => `<div style="font-size:${unit * 0.95}px;font-weight:800;line-height:1;color:${color[x.crit] || '#fff'}">${esc(x.value)}</div>`).join(`<div style="font-size:${unit * 0.5}px;opacity:.5">|</div>`)
      + '</div>').join('');
    const row = (flip) => `<div style="position:absolute;left:0;right:0;${flip ? 'top' : 'bottom'}:${unit * 0.25}px;display:flex;justify-content:center;gap:${unit * 0.3}px;${flip ? 'transform:rotate(180deg)' : ''}">${cards}</div>`;
    box.innerHTML = row(false) + row(true);
  }

  // Full-screen white page with fiducial markers for the camera under the
  // glass. x, y and size are fractions of the window WIDTH (both axes), so the
  // camera side needs no pixel sizes. bits: rows of '0' (black) / '1' (white).
  function renderMarkers(win, markers) {
    const doc = win.document;
    const old = doc.getElementById('mellon-markers');
    if (old) old.remove();
    if (!markers || !markers.length) return;
    const svg = doc.createElementNS(SVG_NS, 'svg');
    svg.id = 'mellon-markers';
    svg.setAttribute('style', 'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:2147483647;background:#fff');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const W = win.innerWidth;
    for (const m of markers) {
      const n = m.bits.length;
      const px = (m.size * W) / n;
      const path = doc.createElementNS(SVG_NS, 'path');
      let d = '';
      m.bits.forEach((row, r) => [...row].forEach((b, c) => {
        if (b === '0') d += `M${m.x * W + c * px} ${m.y * W + r * px}h${px}v${px}h${-px}z`;
      }));
      path.setAttribute('d', d);
      path.setAttribute('fill', '#000');
      svg.appendChild(path);
    }
    doc.body.appendChild(svg);
  }

  // -------------------------------------------------------------- install

  function install(win, { role = 'gm', socketUrl = SOCKET_URL, schedule = setTimeout, every = setInterval } = {}) {
    if (role !== 'gm' && role !== 'table') throw new Error(`unknown role ${role}`);
    if (win[BRIDGE_KEY]) win[BRIDGE_KEY].stop();

    const log = (...m) => win.console && win.console.log('[MELLON]', ...m);
    const state = {
      socket: null, stopped: false, reconnectTimer: null, pollTimer: null,
      pageId: null, cellSize: null, collection: null,
      listeners: new Map(), pendingCommands: new Map(), scheduled: new Map(),
      collectionHandlers: null,
    };

    function send(message) {
      if (state.socket && state.socket.readyState === 1) {
        state.socket.send(JSON.stringify(message));
        return true;
      }
      return false;
    }

    function sendError(error) {
      const code = error.code || 'BRIDGE_ERROR';
      const detail = error.detail || error.message || String(error);
      log('ERROR', code, detail);
      send({ type: 'BRIDGE_ERROR', code, detail });
    }

    // ---- tokens (gm role)

    function consumeCommand(snap) {
      for (const [commandId, c] of state.pendingCommands) {
        if (c.tokenId === snap.id && c.left === snap.left && c.top === snap.top) {
          state.pendingCommands.delete(commandId);
          return commandId;
        }
      }
      return null;
    }

    function reportToken(token) {
      const snap = tokenSnapshot(token, state.pageId);
      const commandId = consumeCommand(snap);
      const message = { type: 'TOKEN_CHANGED', origin: commandId ? 'local-command' : 'roll20', token: snap };
      if (commandId) message.commandId = commandId;
      send(message);
    }

    function scheduleReport(token) {
      // Coalesce left+top changes of one save into a single report.
      if (state.scheduled.has(token.id)) return;
      state.scheduled.set(token.id, true);
      schedule(() => {
        state.scheduled.delete(token.id);
        reportToken(token);
      }, 0);
    }

    function watchToken(token) {
      if (!token || state.listeners.has(token.id)) return;
      const handler = () => scheduleReport(token);
      token.on('change:left change:top change:width change:height', handler);
      state.listeners.set(token.id, { token, handler });
    }

    function unwatchAll() {
      for (const { token, handler } of state.listeners.values()) {
        token.off('change:left change:top change:width change:height', handler);
      }
      state.listeners.clear();
      if (state.collection && state.collectionHandlers) {
        state.collection.off('add', state.collectionHandlers.add);
        state.collection.off('remove', state.collectionHandlers.remove);
      }
      state.collection = null;
      state.collectionHandlers = null;
    }

    function attachPage(info) {
      unwatchAll();
      const collection = info.page.thegraphics;
      if (!collection || !Array.isArray(collection.models)) fail('ROLL20_UNSUPPORTED', 'token collection unavailable');
      state.collection = collection;
      for (const token of collection.models) watchToken(token);
      state.collectionHandlers = {
        add: (token) => { watchToken(token); scheduleReport(token); },
        remove: (token) => {
          const l = state.listeners.get(token.id);
          if (l) token.off('change:left change:top change:width change:height', l.handler);
          state.listeners.delete(token.id);
          send({ type: 'TOKEN_REMOVED', tokenId: token.id });
        },
      };
      collection.on('add', state.collectionHandlers.add);
      collection.on('remove', state.collectionHandlers.remove);
    }

    function sendSnapshot() {
      if (!state.collection) return;
      send({
        type: 'TOKENS_SNAPSHOT',
        pageId: state.pageId,
        tokens: state.collection.models.map((t) => tokenSnapshot(t, state.pageId)),
      });
    }

    function moveToken(message) {
      if (!state.collection) fail('NOT_READY', 'no page attached');
      const token = typeof state.collection.get === 'function'
        ? state.collection.get(message.tokenId)
        : state.collection.models.find((t) => t.id === message.tokenId);
      if (!token) fail('TOKEN_NOT_FOUND', message.tokenId);
      const cleanup = schedule(() => state.pendingCommands.delete(message.commandId), COMMAND_TTL_MS);
      state.pendingCommands.set(message.commandId, {
        tokenId: message.tokenId, left: message.left, top: message.top, cleanup,
      });
      token.set({ left: message.left, top: message.top });
      token.save();
    }

    // ---- page tracking (both roles)

    function checkPage(force = false) {
      let info;
      try {
        info = readPage(win);
      } catch (error) {
        if (state.pageId !== null || force) sendError(error);
        state.pageId = null;
        return;
      }
      const samePage = info.pageId === state.pageId && info.effectiveCellSize === state.cellSize;
      if (!force && samePage) {
        // The 3D scene (MeshScene/camera) can appear after the page model:
        // keep retrying the first viewport observation instead of giving up.
        if (role === 'table' && !state.viewportOk) reportViewport(false);
        return;
      }
      state.pageId = info.pageId;
      state.cellSize = info.effectiveCellSize;
      send({ type: 'PAGE_STATE', pageId: info.pageId, name: info.name, effectiveCellSize: info.effectiveCellSize });
      if (role === 'gm') {
        attachPage(info);
        sendSnapshot();
      } else {
        state.viewportOk = false;
        reportViewport(true);
      }
    }

    function reportViewport(reportErrors) {
      try {
        send({ type: 'VIEWPORT_STATE', ...observeViewport(win) });
        state.viewportOk = true;
      } catch (e) {
        if (reportErrors) sendError(e);
      }
    }

    function handleMessage(event) {
      let message;
      try { message = JSON.parse(event.data); } catch { return sendError(new BridgeError('INVALID_MESSAGE', 'invalid JSON')); }
      try {
        if (message.type === 'RESYNC') return checkPage(true);
        if (role === 'gm' && message.type === 'MOVE_TOKEN') return moveToken(message);
        if (role === 'table' && message.type === 'GET_VIEWPORT_STATE') {
          return send({ type: 'VIEWPORT_STATE', ...observeViewport(win) });
        }
        if (role === 'table' && message.type === 'TABLE_SCALE') {
          state.pxPerCell = Number(message.pxPerCell) > 0 ? Number(message.pxPerCell) : null;
          state.ruler = message.ruler || null;
          state.grid = Number(message.grid) || 0;
          return enforceDisplay(true);
        }
        if (role === 'table' && message.type === 'TABLE_MENU') {
          state.menu = Boolean(message.show);
          return enforceDisplay(true);
        }
        if (role === 'table' && message.type === 'TABLE_MARKERS') {
          return renderMarkers(win, Array.isArray(message.markers) ? message.markers : []);
        }
        if (role === 'table' && message.type === 'TABLE_SIGNALS') {
          state.signals = Array.isArray(message.signals) ? message.signals : [];
          return drawSignals();
        }
        if (role === 'table' && message.type === 'RECONCILE_VIEWPORT') {
          // A projection with GM permissions could show GM-only content.
          if (win.is_gm === true) fail('TABLE_HAS_GM_PERMISSION', 'the table display must use a player session');
          return send({ type: 'VIEWPORT_RECONCILED', ...reconcileViewport(win, message) });
        }
        fail('INVALID_MESSAGE', `unsupported ${message.type} for role ${role}`);
      } catch (error) {
        sendError(error);
      }
    }

    function connect() {
      if (state.stopped) return;
      const socket = new win.WebSocket(socketUrl);
      state.socket = socket;
      socket.addEventListener('open', () => {
        log(`connected as ${role}`);
        send({ type: 'HELLO', role, version: VERSION, isGm: win.is_gm === true, screenWidth: win.innerWidth, screenHeight: win.innerHeight });
        checkPage(true);
      });
      socket.addEventListener('message', handleMessage);
      socket.addEventListener('close', () => {
        if (state.socket === socket) state.socket = null;
        if (!state.stopped) state.reconnectTimer = schedule(connect, RECONNECT_DELAY_MS);
      });
      socket.addEventListener('error', () => {});
    }

    // Keeps the projection clean and at the calibrated scale, even if the
    // page changes or someone scrolls the zoom in the table window.
    function enforceDisplay(report) {
      if (role !== 'table' || win.is_gm === true) return;
      try {
        if (state.menu) {
          // Roll20's own menus shown so the table account's settings (e.g. 3D
          // dice) can be changed; the clean view returns when hidden again.
          const clean = win.document.getElementById('mellon-clean');
          if (clean) { clean.remove(); report = true; }
          return;
        }
        if (applyCleanView(win)) report = true;
        if (syncRenderSize(win)) report = true;
        if (win.innerWidth !== state.screenWidth || win.innerHeight !== state.screenHeight) {
          state.screenWidth = win.innerWidth; state.screenHeight = win.innerHeight; report = true;
        }
        let zoom = null, origin = null;
        if (state.pxPerCell && state.cellSize) {
          zoom = applyScale(win, state.pxPerCell, state.cellSize);
          const a = alignTableGrid(win, state.cellSize);
          origin = { gridX: a.gridX, gridY: a.gridY, cols: Math.floor(win.innerWidth / state.pxPerCell), rows: Math.floor(win.innerHeight / state.pxPerCell) };
          const key = JSON.stringify(origin) + state.pageId;
          if (key !== state.originKey) { state.originKey = key; report = true; }
        }
        if (report) send({ type: 'TABLE_DISPLAY', zoom, origin, pageId: state.pageId, pxPerCell: state.pxPerCell || null, screenWidth: win.innerWidth, screenHeight: win.innerHeight });
        renderRuler(win, state.ruler, state.pxPerCell);
        drawGrid();
      } catch (e) {
        if (report) sendError(e);
      }
    }

    // ---- dice rolls (table role): watch Roll20's chat, project new rolls.
    const ROLL_SHOW_MS = 9000;
    const ROLL_MAX = 2;
    function watchRolls() {
      const doc = win.document;
      const chat = doc.getElementById('textchat');
      if (!chat) return;
      const messages = chat.querySelectorAll('.message[data-messageid]');
      if (!state.rollsSeen) {
        // First look: everything already in the chat is history, never shown.
        state.rollsSeen = new Set([...messages].map((m) => m.dataset.messageid));
        state.rolls = [];
        return;
      }
      let lastBy = '';
      let changed = false;
      for (const m of messages) {
        const r = readRoll(m, lastBy);
        if (r) lastBy = r.by;
        const id = m.dataset.messageid;
        if (state.rollsSeen.has(id)) continue;
        state.rollsSeen.add(id);
        if (r && r.roll) {
          state.rolls.push({ ...r.roll, until: Date.now() + ROLL_SHOW_MS });
          send({ type: 'DICE_ROLL', by: r.roll.by, label: r.roll.label, results: r.roll.results });
          changed = true;
        }
      }
      const now = Date.now();
      const keep = state.rolls.filter((r) => r.until > now).slice(-ROLL_MAX);
      if (keep.length !== state.rolls.length) changed = true;
      state.rolls = keep;
      if (changed) renderRolls(win, state.rolls);
    }

    function drawGrid() {
      try { renderGrid(win, win.is_gm === true ? 0 : state.grid, state.cellSize); } catch (e) { /* camera not ready: next tick */ }
    }

    function drawSignals() {
      try { renderSignals(win, state.signals || [], state.cellSize); } catch (e) { /* camera not ready: next tick */ }
    }

    function stop() {
      state.stopped = true;
      clearInterval(state.signalTimer);
      state.signals = [];
      drawSignals();
      if (role === 'table') { state.grid = 0; drawGrid(); try { renderRolls(win, []); } catch (e) { /* no document */ } }
      clearTimeout(state.reconnectTimer);
      clearInterval(state.pollTimer);
      for (const c of state.pendingCommands.values()) clearTimeout(c.cleanup);
      state.pendingCommands.clear();
      unwatchAll();
      if (state.socket) state.socket.close();
      delete win[BRIDGE_KEY];
    }

    state.pollTimer = every(() => { checkPage(false); enforceDisplay(false); }, PAGE_POLL_MS);
    // Keep signals glued to the map while the camera pans or zooms.
    if (role === 'table') state.signalTimer = every(() => { if (state.grid) drawGrid(); if (role === 'table') { try { watchRolls(); } catch (e) { /* chat not ready */ } } if (state.signals && state.signals.length) drawSignals(); }, 100);
    win[BRIDGE_KEY] = { stop, role, version: VERSION, _state: state };
    connect();
    return win[BRIDGE_KEY];
  }

  // The GM session moves tokens; any non-GM session with the bridge is the
  // table display ("Launch as player"). Remote players never run the bridge.
  function detectRole(win) {
    return win.is_gm === true ? 'gm' : 'table';
  }

  function isRoll20Ready(win) {
    const c = win.Campaign;
    const page = c && c.engine && c.engine.page;
    if (!(page && page.attributes && typeof win.is_gm === 'boolean' &&
      page.thegraphics && Array.isArray(page.thegraphics.models))) return false;
    // Same loading indicators used by SPIKE 003/004 readiness.
    const flag = (name) => (typeof page[name] === 'function' ? page[name]() : page[name]);
    return flag('fullyLoaded') !== false && flag('isEverythingLoaded') !== false;
  }

  // Waits for the Roll20 editor to finish loading, then installs with the
  // detected role. Gives up silently after maxWaitMs (not a Roll20 editor).
  function autoInstall(win, { pollMs = 500, maxWaitMs = 120000, every = setInterval } = {}) {
    const startedAt = Date.now();
    const timer = every(() => {
      if (isRoll20Ready(win)) {
        clearInterval(timer);
        install(win, { role: win.MELLON_ROLE || detectRole(win) });
      } else if (Date.now() - startedAt > maxWaitMs) {
        clearInterval(timer);
      }
    }, pollMs);
    return timer;
  }

  return {
    VERSION, BridgeError, readPage, tokenSnapshot, observeViewport, reconcileViewport, pageToScreen, screenToPage, alignTableGrid, renderGrid, readRoll, renderRolls, renderMarkers, zoomForCell,
    install, detectRole, isRoll20Ready, autoInstall,
  };
});
