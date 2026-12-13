const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const Module = require('node:module');

test('the overlay never takes focus and restores click-through after moving', async t => {
  const settings = { overlayEnabled: true, overlayOpacity: 65, notifyThreshold: 20 };
  const pad = { id: 'xinput:0', online: true, lastReading: { capacity: 5 } };
  const store = {
    getSetting: key => settings[key], getSettings: () => settings,
    setSettings: patch => Object.assign(settings, patch),
    getDevices: () => [pad],
  };
  let win, hotkey;
  const globalShortcut = {
    register(key, fn) { assert.equal(key, 'Control+Alt+B'); hotkey = fn; return true; },
    unregister() { hotkey = null; },
  };
  class BrowserWindow extends EventEmitter {
    constructor(options) {
      super();
      this.options = options;
      this.webContents = { ipc: new EventEmitter(), send: (_, data) => { this.data = data; } };
      win = this;
    }
    setIgnoreMouseEvents(ignore) { this.ignore = ignore; }
    setAlwaysOnTop(top) { this.top = top; }
    loadFile() {}
    isVisible() { return this.visible; }
    hide() { this.visible = false; }
    showInactive() { this.visible = true; }
    isDestroyed() { return this.destroyed; }
    destroy() { this.destroyed = true; }
    getBounds() { return this.bounds; }
    setBounds(bounds) { this.bounds = bounds; }
  }
  const left = { id: 1, workArea: { x: -900, y: 0, width: 900, height: 600 } };
  const right = { id: 2, workArea: { x: 0, y: -50, width: 1200, height: 800 } };
  let cursor = { x: -450, y: 210 };
  const screen = {
    getPrimaryDisplay: () => left, getDisplayNearestPoint: p => p.x < 0 ? left : right,
    getAllDisplays: () => [left, right], getCursorScreenPoint: () => cursor,
  };
  const original = Module._load;
  let overlay;
  try {
    Module._load = function (request, ...args) {
      if (request === 'electron') return { BrowserWindow, screen, globalShortcut };
      if (request === './store') return store;
      return original.call(this, request, ...args);
    };
    overlay = require('../src/main/overlay');
  } finally { Module._load = original; }
  t.after(() => overlay.destroy());
  t.mock.timers.enable({ apis: ['setTimeout'] });
  pad.lastReadingAt = Date.now();
  overlay.update();
  await new Promise(setImmediate);
  win.emit('ready-to-show');
  assert.equal(win.options.focusable, false);
  assert.ok(win.top && win.visible && win.ignore);
  assert.equal(win.data.opacity, 0.65);
  assert.equal(win.data.rows[0].low, true);
  overlay.reposition();
  assert.equal(win.ignore, false);
  const send = phase => win.webContents.ipc.emit('overlay-drag', {}, phase, { x: 50, y: 10 });
  send('start');
  cursor = { x: -1, y: 599 };
  send('move');
  assert.deepEqual(win.bounds, { x: -226, y: 568, width: 226, height: 32 });
  cursor = { x: 1, y: -48 };
  send('move');
  assert.deepEqual(win.bounds, { x: 0, y: -50, width: 226, height: 32 });
  cursor = { x: 1195, y: 749 };
  send('end');
  assert.equal(settings.overlayPosition.displayId, 2);
  assert.deepEqual(win.bounds, { x: 974, y: 718, width: 226, height: 32 });
  settings.overlayStyle = 'compact';
  overlay.update();
  await new Promise(setImmediate);
  assert.deepEqual(win.bounds, { x: 1092, y: 718, width: 108, height: 32 });
  send('start');
  cursor = { x: -450, y: 210 };
  send('end');
  t.mock.timers.tick(15000);
  assert.equal(win.ignore, true);
  assert.equal(win.bounds.x, -500);
  assert.equal(win.bounds.y, 200);
  cursor = { x: 30, y: 0 };
  send('start');
  send('move');
  assert.equal(win.bounds.x, -500);
  settings.overlayShortcut = true;
  overlay.configure();
  hotkey();
  await new Promise(setImmediate);
  assert.equal(win.visible, false);
  hotkey();
  await new Promise(setImmediate);
  assert.equal(win.visible, true);
  settings.overlayShortcut = false;
  overlay.configure();
  assert.equal(hotkey, null);
  const { PassThrough } = require('node:stream');
  const helper = Object.assign(new EventEmitter(), { stdin: new PassThrough(), stdout: new PassThrough() });
  t.mock.method(require('child_process'), 'spawn', () => helper);
  settings.overlayGame = true;
  overlay.configure();
  helper.stdout.write('0\n');
  await new Promise(setImmediate);
  assert.equal(win.visible, false);
  helper.stdout.write('1\n');
  await new Promise(setImmediate);
  assert.equal(win.visible, true);
  settings.overlayGame = false;
  overlay.configure();
  assert.ok(helper.stdin.writableEnded);
  pad.online = false;
  overlay.update();
  await new Promise(setImmediate);
  assert.ok(win.destroyed);
});
