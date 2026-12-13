const { BrowserWindow, screen, globalShortcut } = require('electron');
const path = require('path');
const store = require('./store');
const { rowsFor, boundsFor, layoutFor, opacityFor, dragPosition } = require('./overlay-model');

const startedAt = Date.now();
let win = null;
let moveTimer = null;
let drag = null;
let presentation = null;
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
      finishDrag();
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

// Use the monitor under the pointer, even when the window is pinned to an edge.
function moveWithPointer() {
  if (!drag || !presentation || !win) return;
  const cursor = screen.getCursorScreenPoint();
  const display = screen.getDisplayNearestPoint(cursor);
  const { workArea } = display;
  const { count, settings } = presentation;
  const layout = layoutFor(workArea, count, settings, true);
  const { width, height } = boundsFor(workArea, null, count, layout);
  const point = dragPosition(workArea, cursor, drag.offset, width, height);
  drag.position = { ...point, displayId: display.id };
  const next = { x: point.x, y: point.y, width, height };
  const current = win.getBounds();
  if (next.x !== current.x || next.y !== current.y || width !== current.width || height !== current.height) {
    win.setBounds(next);
  }
  if (presentation.displayId !== display.id) refresh();
}

function finishDrag() {
  const position = drag?.position;
  drag = null;
  if (position) store.setSettings({ overlayPosition: position });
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
  w.webContents.ipc.on('overlay-drag', (event, phase, offset) => {
    if (w !== win || !moveTimer || !ready) return;
    if (phase === 'start' && Number.isFinite(offset?.x) && Number.isFinite(offset?.y)) {
      drag = { offset };
    } else if (drag && phase === 'move') {
      moveWithPointer();
    } else if (drag && phase === 'end') {
      moveWithPointer();
      finishDrag();
    }
  });
  w.on('closed', () => { if (win === w) destroy(); });
  w.loadFile(path.join(__dirname, '../renderer/overlay.html'));
}

function destroy() {
  finishDrag();
  presentation = null;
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

  const point = drag?.position || settings.overlayPosition;
  const savedDisplay = point?.displayId != null && screen.getAllDisplays().find(d => d.id === point.displayId);
  const display = savedDisplay || (point ? screen.getDisplayNearestPoint(point) : screen.getPrimaryDisplay());
  presentation = { count: rows.length || 1, settings, displayId: display.id };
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
    finishDrag();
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
