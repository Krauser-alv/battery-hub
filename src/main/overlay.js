const { BrowserWindow, screen, globalShortcut } = require('electron');
const path = require('path');
const store = require('./store');
const { rowsFor, boundsFor, layoutFor, opacityFor } = require('./overlay-model');

const startedAt = Date.now();
let win = null;
let moveTimer = null;
let ready = false;
let pending = null;
let hidden = false;
let shortcutActive = false;
let gameProcess = null;
let fullScreen = false;
let gameFailed = false;
const key = 'Control+Alt+B';

function configure() {
  const enabled = store.getSetting('overlayEnabled');
  if (!enabled) hidden = false;
  const shortcut = enabled && store.getSetting('overlayShortcut');
  if (shortcut && !shortcutActive) {
    shortcutActive = globalShortcut.register(key, () => {
      hidden = !hidden;
      clearTimeout(moveTimer);
      moveTimer = null;
      update();
    });
  } else if (!shortcut && shortcutActive) {
    globalShortcut.unregister(key);
    shortcutActive = false;
    hidden = false;
  }
  if (enabled && store.getSetting('overlayGame')) {
    if (!gameProcess) startGameWatch();
  } else {
    stopGameWatch();
  }
  update();
}

function startGameWatch() {
  gameFailed = false;
  const child = require('child_process').spawn(path.join(__dirname, 'fullscreen-watch.exe'), [],
    { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] });
  gameProcess = child;
  require('readline').createInterface({ input: child.stdout }).on('line', line => {
    if (child !== gameProcess) return;
    fullScreen = line === '1';
    update();
  });
  // Leave the regular overlay available if this Windows helper cannot run.
  function ended() {
    if (child !== gameProcess) return;
    gameProcess = null;
    gameFailed = true;
    update();
  }
  child.on('error', ended);
  child.on('exit', ended);
}

function stopGameWatch() {
  const child = gameProcess;
  gameProcess = null;
  if (child) child.stdin.end();
  fullScreen = false;
  gameFailed = false;
}

function shutdown() {
  if (shortcutActive) globalShortcut.unregister(key);
  shortcutActive = false;
  stopGameWatch();
  destroy();
}

function status() {
  return { shortcutActive, gameFailed, hidden, startedAt };
}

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
  if (!moveTimer && (hidden || (settings.overlayGame && !fullScreen && !gameFailed))) {
    if (win?.isVisible()) win.hide();
    return;
  }
  const rows = rowsFor(store.getDevices(), settings, startedAt);
  if (!rows.length && !moveTimer) return destroy();
  if (!win) create();
  if (!ready) return;

  const point = settings.overlayPosition;
  const display = point ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay();
  const layout = layoutFor(display.workArea, rows.length || 1, settings, !!moveTimer);
  const bounds = boundsFor(display.workArea, point, rows.length || 1, layout);
  win.setBounds(bounds);
  win.setIgnoreMouseEvents(!moveTimer);
  win.webContents.send('overlay-data', {
    rows, ...layout, opacity: opacityFor(settings, rows),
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
  hidden = false;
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

module.exports = { update, reposition, watchDisplays, destroy, configure, shutdown, status };
