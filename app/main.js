'use strict';

// Mellon desktop app (SPIKE: Electron).
// One click starts the hub, the GM panel, a GM Roll20 window and a table
// Roll20 window. Each Roll20 window keeps its own persistent login
// (separate session partitions), and the Mellon bridge is injected by the app
// itself: no Tampermonkey, no console.

const fs = require('node:fs');
const path = require('node:path');
const { app, BaseWindow, BrowserWindow, WebContentsView, ipcMain, screen, session, shell } = require('electron');

// Stable identity: dev runs and the packaged Mellon.app share one profile
// (~/Library/Application Support/Mellon), so logins survive packaging.
app.setName('Mellon');
migrateSpikeProfile();
process.env.MELLON_DATA_DIR ||= path.join(app.getPath('userData'), 'mellon-data');
const { start, buildUserscript } = require('../mellon/server');
const { pickDisplays, moveToDisplay } = require('./displays.js');

// The spike ran under the default "Electron" profile: copy its logins and
// campaign once so the user does not have to log in again.
function migrateSpikeProfile() {
  const dest = app.getPath('userData');
  const devData = path.join(__dirname, '..', 'mellon-data');
  if (!fs.existsSync(path.join(dest, 'mellon-data')) && fs.existsSync(devData)) {
    try { fs.cpSync(devData, path.join(dest, 'mellon-data'), { recursive: true }); } catch {}
  }
  const src = path.join(app.getPath('appData'), 'Electron');
  if (fs.existsSync(path.join(dest, 'mellon-app.json'))) return;
  if (!fs.existsSync(path.join(src, 'mellon-app.json'))) return;
  try {
    fs.mkdirSync(dest, { recursive: true });
    for (const item of ['Partitions', 'mellon-app.json']) {
      fs.cpSync(path.join(src, item), path.join(dest, item), { recursive: true });
    }
  } catch (error) {
    console.log('[APP] profile migration failed', error.message);
  }
}

const PORT = 8765;
const ROLL20_HOME = 'https://app.roll20.net/campaigns/search';
const log = (...a) => console.log('[APP]', ...a);

// Present as plain Chrome: the default UA advertises "Electron/x.y" and the
// app name, which bot filters may treat differently.
// Keep only the standard browser tokens (Mozilla, AppleWebKit, Chrome, Safari).
const CHROME_UA = app.userAgentFallback
  .replace(/\s(?!AppleWebKit\/|Chrome\/|Safari\/)[\w.-]+\/\S+/g, '');
app.userAgentFallback = CHROME_UA;

// Remembers the last campaign so the next launch goes straight into it.
const configFile = () => path.join(app.getPath('userData'), 'mellon-app.json');
function readConfig() {
  try { return JSON.parse(fs.readFileSync(configFile(), 'utf8')); } catch { return {}; }
}
function saveConfig(patch) {
  const next = { ...readConfig(), ...patch };
  fs.writeFileSync(configFile(), JSON.stringify(next, null, 2));
}

// The table always enters as a player (desiredrole=player), even if its
// account is a GM of the campaign: the projection must never get GM views.
function startUrl(role) {
  const { campaignId } = readConfig();
  if (!campaignId) return ROLL20_HOME;
  const base = `https://app.roll20.net/editor/setcampaign/${campaignId}`;
  return role === 'table' ? `${base}?desiredrole=player` : base;
}

function bridgeSource(role) {
  const body = buildUserscript(PORT).replace(/^\/\/ ==UserScript==[\s\S]*?\/\/ ==\/UserScript==\n/, '');
  return `window.MELLON_ROLE = ${JSON.stringify(role)};\n${body}`;
}

const roll20Prefs = (partition) => {
  const ses = session.fromPartition(partition);
  ses.setUserAgent(CHROME_UA);
  return { session: ses, contextIsolation: true, sandbox: true };
};

// The table display is its own window: it goes fullscreen on the projector.
function roll20Window({ role, partition, bounds }) {
  const win = new BrowserWindow({
    ...bounds,
    title: role === 'gm' ? 'Mellon — Mestre' : 'Mellon — Mesa',
    autoHideMenuBar: true,
    webPreferences: roll20Prefs(partition),
  });
  setupRoll20(win.webContents, role);
  win.loadURL(startUrl(role));
  return win;
}

// Injects the bridge into a Roll20 page whenever the editor loads.
function setupRoll20(wc, role) {
  let injectedFor = null;

  wc.on('did-finish-load', async () => {
    const url = wc.getURL();
    const title = wc.getTitle();
    log(role, 'loaded', JSON.stringify({ url, title }));
    if (!/^https:\/\/app\.roll20\.net\/editor/.test(url) || injectedFor === url + wc.id) return;
    injectedFor = url + wc.id;
    wc.executeJavaScript('window.campaign_id', true).then((id) => {
      if (Number.isInteger(id) && role === 'gm') saveConfig({ campaignId: id });
    }).catch(() => {});
    try {
      await wc.executeJavaScript(bridgeSource(role), true);
      log(role, 'bridge injected');
    } catch (error) {
      log(role, 'bridge injection failed', error.message);
    }
  });
  wc.on('did-navigate', () => { injectedFor = null; });
  wc.on('page-title-updated', (_e, title) => log(role, 'title', JSON.stringify(title)));
  wc.on('console-message', (_e, _level, message) => {
    if (message.includes('[MELLON]')) log(role, 'console', message);
  });
  // Links to other sites open in the user's normal browser.
  wc.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://app.roll20.net/')) return { action: 'allow' };
    shell.openExternal(url);
    return { action: 'deny' };
  });
}

// Main window = panel (fixed 360 px on the left) + GM Roll20 (the rest), so
// the GM maximizes, moves and closes Mellon as one window.
const PANEL_WIDTH = 360;
const windows = { main: null, table: null, simulator: null };
const views = { panel: null, gm: null };
let layout = null;

function computeLayout() {
  const displays = screen.getAllDisplays();
  const { gm, projector } = pickDisplays(displays, screen.getPrimaryDisplay());
  const wa = gm.workArea;
  log('displays', displays.length, projector ? 'projector found' : 'single display');
  const mainHeight = projector ? wa.height : Math.round(wa.height * 0.62);
  return {
    main: { x: wa.x, y: wa.y, width: wa.width, height: mainHeight },
    table: projector
      ? projector.bounds
      : { x: wa.x + PANEL_WIDTH, y: wa.y + mainHeight, width: wa.width - PANEL_WIDTH, height: wa.height - mainHeight },
    projector: Boolean(projector),
  };
}

function layoutMain() {
  const { width, height } = windows.main.getContentBounds();
  views.panel.setBounds({ x: 0, y: 0, width: PANEL_WIDTH, height });
  views.gm.setBounds({ x: PANEL_WIDTH, y: 0, width: Math.max(0, width - PANEL_WIDTH), height });
}

function openMain() {
  const win = windows.main = new BaseWindow({ ...layout.main, title: 'Mellon', backgroundColor: '#14161a', minWidth: 900, minHeight: 500 });
  views.panel = new WebContentsView({
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, sandbox: true },
  });
  views.gm = new WebContentsView({ webPreferences: roll20Prefs('persist:mellon-gm') });
  win.contentView.addChildView(views.panel);
  win.contentView.addChildView(views.gm);
  layoutMain();
  win.on('resize', layoutMain);
  win.on('enter-full-screen', layoutMain);
  win.on('leave-full-screen', layoutMain);
  // Opens in full screen: its own Space, unaffected by Stage Manager.
  setTimeout(() => { if (!win.isDestroyed()) win.setFullScreen(true); }, 400);
  win.on('closed', () => app.quit());
  views.panel.webContents.loadURL(`http://127.0.0.1:${PORT}/`);
  setupRoll20(views.gm.webContents, 'gm');
  views.gm.webContents.loadURL(startUrl('gm'));
}

function openTable() {
  windows.table = roll20Window({ role: 'table', partition: 'persist:mellon-table', bounds: layout.table });
  placeTable();
  return windows.table;
}

// Puts the table on the projector, whenever it shows up.
let placing = false;
async function placeTable() {
  if (placing) return;
  placing = true;
  try {
    // Let the main window finish its own full screen animation first.
    await new Promise((done) => setTimeout(done, 2500));
    const { projector } = pickDisplays(screen.getAllDisplays(), screen.getPrimaryDisplay());
    if (projector && alive(windows.table)) {
      log('table on projector', await moveToDisplay(windows.table, projector, { log }));
    }
  } catch (error) {
    log('table placement failed', error.message);
  } finally {
    placing = false;
  }
}
let placeTimer = null;
function displaysChanged() {
  clearTimeout(placeTimer);
  placeTimer = setTimeout(() => {
    layout = computeLayout();
    placeTable();
  }, 1500);
}

function focusWindow(win) {
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

const alive = (w) => w && !w.isDestroyed();
const roleContents = (role) => (role === 'gm' ? views.gm && views.gm.webContents : alive(windows.table) && windows.table.webContents);

// Only the Mellon panel page may call the app API.
const fromPanel = (event) => (event.senderFrame?.url || '').startsWith(`http://127.0.0.1:${PORT}/`);
ipcMain.handle('mellon:show', (event, role) => {
  if (!fromPanel(event) || !['gm', 'table'].includes(role)) return false;
  if (role === 'gm') focusWindow(windows.main);
  else {
    focusWindow(alive(windows.table) ? windows.table : openTable());
    placeTable();
  }
  return true;
});
ipcMain.handle('mellon:status', (event) => {
  if (!fromPanel(event)) return null;
  const info = (role) => { const wc = roleContents(role); return wc && !wc.isDestroyed() ? { open: true, url: wc.getURL() } : { open: false }; };
  return { gm: info('gm'), table: info('table'), campaignId: readConfig().campaignId || null, projector: layout.projector };
});
ipcMain.handle('mellon:open-simulator', (event) => {
  if (!fromPanel(event)) return false;
  let win = windows.simulator;
  if (!alive(win)) {
    win = windows.simulator = new BrowserWindow({
      width: 1180, height: 820, title: 'Mellon — Simulador', autoHideMenuBar: true, backgroundColor: '#14161a',
      webPreferences: { contextIsolation: true, sandbox: true },
    });
    win.loadURL(`http://127.0.0.1:${PORT}/simulator`);
  }
  focusWindow(win);
  return true;
});
ipcMain.handle('mellon:forget-campaign', (event) => {
  if (!fromPanel(event)) return false;
  saveConfig({ campaignId: null });
  for (const role of ['gm', 'table']) {
    const wc = roleContents(role);
    if (wc && !wc.isDestroyed()) wc.loadURL(ROLL20_HOME);
  }
  return true;
});

// Only one Mellon at a time: a second launch just brings the first forward.
if (!app.requestSingleInstanceLock()) {
  app.quit();
} else {
  app.on('second-instance', () => {
    if (alive(windows.main)) focusWindow(windows.main);
  });
}

app.whenReady().then(() => {
  if (!app.hasSingleInstanceLock()) return;
  const { server } = start({ port: PORT });
  server.on('error', (error) => {
    const { dialog } = require('electron');
    const busy = error.code === 'EADDRINUSE';
    dialog.showErrorBox('Mellon', busy
      ? 'Outro programa já está usando a porta do Mellon (8765). Feche o Mellon antigo ou o terminal que o iniciou e abra de novo.'
      : `O Mellon não conseguiu iniciar: ${error.message}`);
    app.quit();
  });
  layout = computeLayout();
  openMain();
  openTable();
  for (const e of ['display-added', 'display-removed', 'display-metrics-changed']) screen.on(e, displaysChanged);
});

app.on('window-all-closed', () => app.quit());
