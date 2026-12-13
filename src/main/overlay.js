const { BrowserWindow, screen } = require('electron');
const path = require('path');
const store = require('./store');
const { rowsFor, boundsFor } = require('./overlay-model');

const startedAt = Date.now();
let win = null;
let moveTimer = null;
let ready = false;
let pending = null;

function create() {
  const w = new BrowserWindow({
    show: false, frame: false, transparent: true, hasShadow: false,
    focusable: false, skipTaskbar: true, resizable: false, minimizable: false,
    maximizable: false, fullscreenable: false, roundedCorners: false,
    webPreferences: {
      preload: path.join(__dirname, 'overlay-preload.js'),
      sandbox: true, contextIsolation: true, nodeIntegration: false,
    },
  });
  win = w;
  w.setIgnoreMouseEvents(true);
  w.setAlwaysOnTop(true, 'screen-saver');
  w.once('ready-to-show', () => {
    if (w !== win) return;
    ready = true;
    refresh();
  });
  w.on('moved', () => {
    if (w !== win || !moveTimer) return;
    const [x, y] = w.getPosition();
    store.setSettings({ overlayPosition: { x, y } });
  });
  w.on('closed', () => { if (win === w) destroy(); });
  w.loadFile(path.join(__dirname, '../renderer/overlay.html'));
}

function destroy() {
  clearTimeout(moveTimer);
  moveTimer = null;
  clearImmediate(pending);
  pending = null;
  ready = false;
  const old = win;
  win = null;
  if (old && !old.isDestroyed()) old.destroy();
}

function refresh() {
  if (!store.getSetting('overlayEnabled')) return destroy();
  const settings = store.getSettings();
  const rows = rowsFor(store.getDevices(), settings, startedAt);
  if (!rows.length && !moveTimer) return destroy();
  if (!win) create();
  if (!ready) return;

  const point = settings.overlayPosition;
  const display = point ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay();
  const bounds = boundsFor(display.workArea, point, rows.length || 1);
  win.setBounds(bounds);
  win.setIgnoreMouseEvents(!moveTimer);
  win.webContents.send('overlay-data', {
    rows, moving: !!moveTimer, opacity: Math.min(100, Math.max(10, settings.overlayOpacity)) / 100,
  });
  if (!win.isVisible()) win.showInactive();
}

// Coalesce updates from a poll. No additional hardware queries or idle timer.
function update() {
  if (pending || (!win && !store.getSetting('overlayEnabled'))) return;
  pending = setImmediate(() => {
    pending = null;
    refresh();
  });
}

function reposition() {
  if (!store.getSetting('overlayEnabled')) return;
  clearTimeout(moveTimer);
  moveTimer = setTimeout(() => {
    moveTimer = null;
    refresh();
  }, 15000);
  refresh();
}

function watchDisplays() {
  for (const event of ['display-added', 'display-removed', 'display-metrics-changed']) {
    screen.on(event, update);
  }
}

module.exports = { update, reposition, watchDisplays, destroy };
