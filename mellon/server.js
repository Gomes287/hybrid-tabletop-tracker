'use strict';

// Mellon hub: one local process on 127.0.0.1:8765.
//   ws /bridge   Roll20 browser bridges (role gm = tokens, role table = viewport)
//   ws /ui       Table simulator / control panel (and, later, the tracker)
//   GET /        simulator page
//   GET /bridge.js  unified browser bridge source (for injection)

const fs = require('node:fs');
const http = require('node:http');
const path = require('node:path');
const { WebSocketServer, WebSocket } = require('ws');
const { MellonEngine, MellonError } = require('./engine');
const { LogicalViewport } = require('../spikes/logical-viewport/logical-viewport');

const HOST = '127.0.0.1';
const MARKERS_MS = 30000;
const PORT = Number(process.env.MELLON_PORT || 8765);
const DATA_DIR = process.env.MELLON_DATA_DIR || path.join(__dirname, '..', 'mellon-data');
const BINDINGS_FILE = path.join(DATA_DIR, 'bindings.json');
const EPSILON_CELLS = 0.05; // see RECONCILIATION_EPSILON_CELLS in bridge/roll20-bridge.js

function loadBindings() {
  try {
    return JSON.parse(fs.readFileSync(BINDINGS_FILE, 'utf8'));
  } catch {
    return {};
  }
}

// Physical table calibration: one Roll20 cell must measure cellMm on the
// projected surface, which is tableWidthMm wide across the table window.
const CALIBRATION_FILE = path.join(DATA_DIR, 'calibration.json');
const DEFAULT_CALIBRATION = { tableWidthMm: 1000, cellMm: 25.4, correction: 1, grid: 2 };
function loadCalibration() {
  try { return { ...DEFAULT_CALIBRATION, ...JSON.parse(fs.readFileSync(CALIBRATION_FILE, 'utf8')) }; } catch { return { ...DEFAULT_CALIBRATION }; }
}
function saveCalibration(c) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.writeFileSync(CALIBRATION_FILE, JSON.stringify(c, null, 2));
}
function validCalibration(c) {
  return Number.isFinite(c.tableWidthMm) && c.tableWidthMm >= 200 && c.tableWidthMm <= 5000 &&
    Number.isFinite(c.cellMm) && c.cellMm >= 10 && c.cellMm <= 100 &&
    Number.isFinite(c.correction) && c.correction >= 0.5 && c.correction <= 2 &&
    [0, 1, 2, 3].includes(c.grid); // reinforced grid on the table: 0 off .. 3 strong
}

function saveBindings(bindings) {
  fs.mkdirSync(DATA_DIR, { recursive: true });
  const tmp = `${BINDINGS_FILE}.tmp`;
  fs.writeFileSync(tmp, JSON.stringify(bindings, null, 2));
  fs.renameSync(tmp, BINDINGS_FILE);
}

function createHub({ log = console.log } = {}) {
  // Several tabs may run the bridge (e.g. the GM opens a second tab). Only the
  // most recent bridge of each role is active; the others are ignored, so a
  // command is never applied twice and no echo is misread as a remote move.
  const bridges = { gm: [], table: [] };
  const active = (role) => bridges[role][bridges[role].length - 1] || null;
  const toActive = (role, message) => {
    const ws = active(role);
    return ws ? sendTo([ws], message) : 0;
  };
  const uis = new Set();
  const recentLog = [];
  let viewport = new LogicalViewport();
  let viewportObserved = null;
  let lastBridgeError = null;
  let calibration = loadCalibration();
  let tableScreen = null; // { width, height } CSS px of the table window
  let tableDisplay = null; // last TABLE_DISPLAY from the table bridge
  let ruler = false;
  let tableMenu = false;

  let markersTimer = null;
  function isMarker(m) {
    return Boolean(m) && [m.x, m.y, m.size].every((v) => Number.isFinite(v) && v >= 0 && v <= 1) && m.size > 0
      && Array.isArray(m.bits) && m.bits.length > 0 && m.bits.length <= 10
      && m.bits.every((row) => typeof row === 'string' && row.length === m.bits.length && /^[01]+$/.test(row));
  }
  function scale() {
    if (!tableScreen || !tableScreen.width) return null;
    const pxPerMm = tableScreen.width / calibration.tableWidthMm;
    const pxPerCell = calibration.cellMm * pxPerMm * calibration.correction;
    return {
      pxPerCell,
      cellsWide: Math.floor(tableScreen.width / pxPerCell),
      cellsHigh: Math.floor(tableScreen.height / pxPerCell),
      rulerCm: (4 * calibration.cellMm) / 10,
    };
  }
  function pushScale() {
    const sc = scale();
    if (!sc) return;
    toActive('table', {
      type: 'TABLE_SCALE', pxPerCell: sc.pxPerCell, grid: calibration.grid,
      ruler: ruler ? { show: true, cells: 4, label: `Este quadrado deve medir ${sc.rulerCm.toLocaleString('pt-BR')} cm de lado` } : null,
    });
  }

  function record(entry) {
    const line = { t: new Date().toISOString(), ...entry };
    recentLog.push(line);
    if (recentLog.length > 200) recentLog.shift();
    log(JSON.stringify(line));
    broadcastUi({ type: 'LOG', entry: line });
  }

  function sendTo(set, message) {
    const payload = JSON.stringify(message);
    let n = 0;
    for (const ws of set) {
      if (ws.readyState === WebSocket.OPEN) { ws.send(payload); n += 1; }
    }
    return n;
  }

  const engine = new MellonEngine({
    bindings: loadBindings(),
    send: (message) => toActive('gm', message),
    onEvent: (event) => {
      if (event.type === 'BOUND' || event.type === 'UNBOUND') saveBindings(engine.getBindings());
      record({ event: event.type, miniature: event.miniature && event.miniature.id, sync: event.miniature && event.miniature.sync, commandId: event.commandId });
      pushState();
    },
  });

  function snapshot() {
    return {
      type: 'STATE',
      ...engine.getState(),
      bridges: { gm: bridges.gm.length, table: bridges.table.length },
      tableHasGmPermission: Boolean(active('table') && active('table').isGm),
      viewport: { ...viewport.getStatus(), observedRaw: viewportObserved },
      lastBridgeError,
      calibration: { ...calibration, ruler, tableMenu, scale: scale(), display: tableDisplay },
    };
  }

  function broadcastUi(message) { sendTo(uis, message); }
  // Signals drawn on the projected table: where a physical miniature must go
  // after Roll20 moved its token ("Roll20 wins, the table signals").
  let lastSignals = null;
  function tableSignals(state) {
    const signals = [];
    for (const m of state.miniatures) {
      if (m.sync !== 'OUT_OF_SYNC' || m.reason !== 'ROLL20_DIFFERS' || !m.roll20) continue;
      signals.push({
        miniatureId: m.id, label: m.tokenName || m.id,
        to: { gridX: m.roll20.gridX, gridY: m.roll20.gridY, w: m.roll20.footprintWidth || 1, h: m.roll20.footprintHeight || 1 },
        from: m.physical.state === 'ON_TABLE' ? { gridX: m.physical.gridX, gridY: m.physical.gridY } : null,
      });
    }
    return signals;
  }
  function pushSignals(state, force = false) {
    const signals = tableSignals(state);
    const json = JSON.stringify(signals);
    if (!force && json === lastSignals) return;
    lastSignals = json;
    toActive('table', { type: 'TABLE_SIGNALS', signals });
  }
  function pushState() {
    const state = snapshot();
    broadcastUi(state);
    pushSignals(state);
  }

  function assertTableSafe() {
    if (active('table') && active('table').isGm) {
      throw new MellonError('TABLE_HAS_GM_PERMISSION', 'the table display must use a player session');
    }
  }

  function reconcileViewport() {
    assertTableSafe();
    const desired = viewport.requireDesired();
    const n = toActive('table', {
      type: 'RECONCILE_VIEWPORT',
      pageId: desired.pageId,
      desiredXCells: desired.xCells,
      desiredYCells: desired.yCells,
      epsilonCells: EPSILON_CELLS,
    });
    if (n === 0) throw new MellonError('NO_TABLE_VIEW', 'no Table View bridge connected');
  }

  function handleBridgeMessage(ws, message) {
    if (message.type !== 'HELLO' && ws.role && active(ws.role) !== ws) return;
    switch (message.type) {
      case 'HELLO':
        if (message.role !== 'gm' && message.role !== 'table') return;
        ws.role = message.role;
        ws.isGm = message.isGm === true;
        bridges[message.role] = bridges[message.role].filter((b) => b !== ws).concat(ws);
        record({ event: 'BRIDGE_CONNECTED', role: message.role, version: message.version, tabs: bridges[message.role].length });
        if (message.role === 'table') {
          if (Number(message.screenWidth) > 0) tableScreen = { width: Number(message.screenWidth), height: Number(message.screenHeight) || 0 };
          pushScale();
          if (tableMenu) toActive('table', { type: 'TABLE_MENU', show: true });
          pushSignals(snapshot(), true);
        }
        break;
      case 'PAGE_STATE':
        if (ws.role === 'gm') engine.setPage(message);
        if (ws.role === 'table' && viewport.desired && viewport.desired.pageId !== message.pageId) {
          viewport = new LogicalViewport();
        }
        record({ event: 'PAGE_STATE', role: ws.role, pageId: message.pageId, cell: message.effectiveCellSize });
        break;
      case 'TOKENS_SNAPSHOT':
        engine.syncTokens(message.tokens);
        record({ event: 'TOKENS_SNAPSHOT', count: message.tokens.length });
        break;
      case 'TOKEN_CHANGED': {
        const r = engine.tokenChanged(message.token, { origin: message.origin, commandId: message.commandId });
        if (r === 'unbound') pushState();
        break;
      }
      case 'TOKEN_REMOVED':
        record({ event: 'TOKEN_REMOVED', tokenId: message.tokenId });
        engine.tokenRemoved(message.tokenId);
        pushState();
        break;
      case 'DICE_ROLL':
        if (ws.role !== 'table') return;
        record({ event: 'DICE_ROLL', by: String(message.by || '').slice(0, 60), label: String(message.label || '').slice(0, 80), results: (Array.isArray(message.results) ? message.results : []).slice(0, 3).map((r) => String(r && r.value).slice(0, 12)) });
        break;
      case 'TABLE_DISPLAY':
        if (ws.role !== 'table') return;
        tableDisplay = { zoom: message.zoom, pxPerCell: message.pxPerCell, origin: message.origin || null, pageId: message.pageId || null };
        if (Number(message.screenWidth) > 0 && (!tableScreen || tableScreen.width !== message.screenWidth || tableScreen.height !== message.screenHeight)) {
          tableScreen = { width: Number(message.screenWidth), height: Number(message.screenHeight) || 0 };
          pushScale();
        }
        pushState();
        break;
      case 'VIEWPORT_STATE':
        if (lastBridgeError && lastBridgeError.role === ws.role) lastBridgeError = null;
        viewport.recordObserved(message);
        viewportObserved = message;
        break;
      case 'VIEWPORT_RECONCILED':
        viewport.recordObserved(message.observedAfter);
        viewportObserved = message.observedAfter;
        record({ event: 'VIEWPORT_RECONCILED', moved: message.moved, desired: [message.desiredXCells, message.desiredYCells] });
        break;
      case 'BRIDGE_ERROR':
        lastBridgeError = { code: message.code, detail: message.detail, role: ws.role };
        record({ event: 'BRIDGE_ERROR', role: ws.role, code: message.code, detail: message.detail });
        break;
      default:
        return;
    }
    pushState();
  }

  function handleUiMessage(message) {
    switch (message.type) {
      case 'BIND': engine.bind(message.miniatureId, message.tokenId); break;
      case 'UNBIND': engine.unbind(message.miniatureId); break;
      case 'PLACE': engine.place(message.miniatureId, message.gridX, message.gridY); break;
      case 'LIFT': engine.lift(message.miniatureId); break;
      case 'PLACE_TABLE': {
        // Physical table cell (col,row) → Roll20 cell, via the table view origin.
        const o = tableDisplay && tableDisplay.origin;
        if (!o) throw new MellonError('NO_TABLE_ORIGIN', 'table view is not calibrated/connected yet');
        const { col, row } = message;
        if (!Number.isInteger(col) || !Number.isInteger(row) || col < 0 || row < 0 || col >= o.cols || row >= o.rows) {
          throw new MellonError('INVALID_TABLE_CELL', `table cell must be 0..${o.cols - 1} × 0..${o.rows - 1}`);
        }
        engine.place(message.miniatureId, o.gridX + col, o.gridY + row);
        break;
      }
      case 'RESYNC':
        toActive('gm', { type: 'RESYNC' });
        toActive('table', { type: 'RESYNC' });
        break;
      case 'VIEWPORT_PAN':
        assertTableSafe();
        viewport.panViewport(message.dxCells, message.dyCells);
        reconcileViewport();
        break;
      case 'VIEWPORT_SET': {
        assertTableSafe();
        const d = viewport.requireDesired();
        viewport.setViewport(d.pageId, message.xCells, message.yCells);
        reconcileViewport();
        break;
      }
      case 'VIEWPORT_RESTORE': reconcileViewport(); break;
      case 'CENTER_TABLE':
      case 'TABLE_HOME': {
        // Absolute: target origin from the token (or the map's top-left), then
        // desired viewport from the OBSERVED camera. World Y is the negated
        // page Y, so viewport Y moves opposite to table rows.
        assertTableSafe();
        const o = tableDisplay && tableDisplay.origin;
        if (!o) throw new MellonError('NO_TABLE_ORIGIN', 'table view is not calibrated/connected yet');
        const obs = viewportObserved;
        if (!obs || !Number.isFinite(obs.observedXCells)) throw new MellonError('NO_TABLE_VIEW', 'table viewport not observed yet');
        let tx = 0, ty = 0;
        if (message.type === 'CENTER_TABLE') {
          const st = engine.getState();
          const token = st.tokens.find((t) => t.id === message.tokenId);
          const cell = st.page && st.page.effectiveCellSize;
          if (!token || !cell) throw new MellonError('TOKEN_NOT_FOUND', 'token not on the current page');
          tx = Math.max(0, Math.round(Number(token.left) / cell - o.cols / 2));
          ty = Math.max(0, Math.round(Number(token.top) / cell - o.rows / 2));
        }
        viewport.setViewport(obs.pageId, Math.round(obs.observedXCells + (tx - o.gridX)), Math.round(obs.observedYCells - (ty - o.gridY)));
        reconcileViewport();
        break;
      }
      case 'SET_CALIBRATION': {
        const next = { ...calibration };
        for (const k of ['tableWidthMm', 'cellMm', 'correction', 'grid']) if (message[k] !== undefined) next[k] = Number(message[k]);
        if (!validCalibration(next)) throw new MellonError('INVALID_CALIBRATION', 'medidas fora do intervalo permitido');
        calibration = next;
        saveCalibration(calibration);
        pushScale();
        break;
      }
      case 'SHOW_MARKERS': {
        // Camera auto-calibration. Always clears itself: a camera program that
        // dies mid-calibration must not leave the table white.
        const markers = message.markers || [];
        if (!Array.isArray(markers) || markers.length > 50 || !markers.every(isMarker)) {
          throw new MellonError('INVALID_MARKERS', 'markers must be [{x, y, size, bits}]');
        }
        clearTimeout(markersTimer);
        const sent = toActive('table', { type: 'TABLE_MARKERS', markers });
        if (!markers.length) break;
        if (!sent) throw new MellonError('NO_TABLE_VIEW', 'no Table View bridge connected');
        markersTimer = setTimeout(() => toActive('table', { type: 'TABLE_MARKERS', markers: [] }), MARKERS_MS);
        markersTimer.unref();
        break;
      }
      case 'SHOW_TABLE_MENU':
        tableMenu = Boolean(message.show);
        if (!toActive('table', { type: 'TABLE_MENU', show: tableMenu }) && tableMenu) { tableMenu = false; throw new MellonError('NO_TABLE_VIEW', 'no Table View bridge connected'); }
        break;
      case 'SHOW_RULER': ruler = Boolean(message.show); pushScale(); break;
      default: throw new MellonError('INVALID_MESSAGE', `unsupported ${message.type}`);
    }
    pushState();
  }

  function onConnection(ws, kind) {
    if (kind === 'ui') {
      uis.add(ws);
      ws.send(JSON.stringify(snapshot()));
      ws.send(JSON.stringify({ type: 'LOG_HISTORY', entries: recentLog }));
    }
    ws.on('message', (data) => {
      let message;
      try { message = JSON.parse(String(data)); } catch { return; }
      try {
        if (kind === 'bridge') handleBridgeMessage(ws, message);
        else handleUiMessage(message);
      } catch (error) {
        const code = error.code || 'ERROR';
        record({ event: 'ERROR', source: kind, code, detail: error.message });
        if (kind === 'ui') ws.send(JSON.stringify({ type: 'ERROR', code, message: error.message }));
      }
    });
    ws.on('close', () => {
      if (kind === 'ui') { uis.delete(ws); return; }
      if (ws.role) {
        const wasActive = active(ws.role) === ws;
        bridges[ws.role] = bridges[ws.role].filter((b) => b !== ws);
        if (ws.role === 'gm' && wasActive) engine.bridgeDisconnected();
        if (wasActive) toActive(ws.role, { type: 'RESYNC' }); // promote the previous tab
        record({ event: 'BRIDGE_DISCONNECTED', role: ws.role });
        pushState();
      }
    });
    ws.on('error', () => {});
  }

  const tick = setInterval(() => engine.tick(), 1000);
  return { engine, onConnection, snapshot, close: () => clearInterval(tick) };
}

function start({ port = PORT } = {}) {
  const hub = createHub();
  const files = {
    '/': [path.join(__dirname, 'simulator', 'panel.html'), 'text/html; charset=utf-8'],
    '/simulator': [path.join(__dirname, 'simulator', 'simulator.html'), 'text/html; charset=utf-8'],
    '/bridge.js': [path.join(__dirname, 'bridge', 'roll20-bridge.js'), 'text/javascript; charset=utf-8'],
  };
  const server = http.createServer((req, res) => {
    if (req.url.split('?')[0] === '/mellon.user.js') {
      console.log(JSON.stringify({ t: new Date().toISOString(), event: 'USERSCRIPT_SERVED', ua: String(req.headers['user-agent'] || '').slice(0, 40) }));
      res.writeHead(200, { 'content-type': 'text/javascript; charset=utf-8', 'cache-control': 'no-store', 'access-control-allow-origin': 'https://app.roll20.net', 'access-control-allow-private-network': 'true' });
      return res.end(buildUserscript(port === 0 ? server.address().port : port));
    }
    const entry = files[req.url.split('?')[0]];
    if (!entry) { res.writeHead(404); return res.end('not found'); }
    res.writeHead(200, {
      'content-type': entry[1],
      'cache-control': 'no-store',
      'access-control-allow-origin': 'https://app.roll20.net',
      'access-control-allow-private-network': 'true',
    });
    res.end(fs.readFileSync(entry[0]));
  });
  const wss = new WebSocketServer({ noServer: true });
  server.on('upgrade', (req, socket, head) => {
    const kind = req.url === '/bridge' ? 'bridge' : req.url === '/ui' ? 'ui' : null;
    if (!kind || !isAllowedOrigin(kind, req.headers.origin)) return socket.destroy();
    wss.handleUpgrade(req, socket, head, (ws) => hub.onConnection(ws, kind));
  });
  server.listen(port, HOST, () => {
    console.log(`Mellon hub on http://${HOST}:${port}  (simulator: open this URL)`);
  });
  return { server, hub };
}

// Tampermonkey userscript: installs once, then the bridge starts by itself in
// every Roll20 editor tab of this browser (GM tab -> gm, "Launch as player"
// tab -> table). The bridge source is embedded so no eval/fetch is needed in
// the page, and Tampermonkey picks up new versions from the hub.
function buildUserscript(port) {
  const source = fs.readFileSync(path.join(__dirname, 'bridge', 'roll20-bridge.js'), 'utf8');
  const version = (source.match(/const VERSION = '([^']+)'/) || [])[1] || '0.0.0';
  const url = `http://127.0.0.1:${port}/mellon.user.js`;
  return `// ==UserScript==
// @name         Mellon Roll20 bridge
// @namespace    mellon
// @version      ${version}
// @description  Connects this Roll20 tab to the local Mellon hub automatically.
// @match        https://app.roll20.net/editor/*
// @match        https://app.roll20.net/editor
// @grant        none
// @sandbox      raw
// @noframes
// @run-at       document-idle
// @updateURL    ${url}
// @downloadURL  ${url}
// ==/UserScript==
console.log('[MELLON] userscript loaded; Campaign visible:', typeof window.Campaign !== 'undefined');
window.MELLON_DEFER = true;
${source}
window.MellonBridgeAPI.autoInstall(window);
`;
}

// Browsers let any website open ws://127.0.0.1. Only Roll20 may act as a
// bridge, and only the local simulator page (or a non-browser client such as
// the future tracker, which sends no Origin) may drive the table.
function isAllowedOrigin(kind, origin) {
  if (kind === 'bridge') return origin === 'https://app.roll20.net' || origin === undefined;
  if (origin === undefined) return true;
  return /^http:\/\/(127\.0\.0\.1|localhost)(:\d+)?$/.test(origin);
}

if (require.main === module) start();

module.exports = { createHub, start, isAllowedOrigin, buildUserscript };
