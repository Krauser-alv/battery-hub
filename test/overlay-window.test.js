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
      this.webContents = { send: (_, data) => { this.data = data; } };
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
    getPosition() { return [-500, 200]; }
    setBounds(bounds) { this.bounds = bounds; }
  }
  const display = () => ({ workArea: { x: -900, y: 0, width: 900, height: 600 } });
  const screen = { getPrimaryDisplay: display, getDisplayNearestPoint: display };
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
  win.emit('moved');
  t.mock.timers.tick(15000);
  assert.equal(win.ignore, true);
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
