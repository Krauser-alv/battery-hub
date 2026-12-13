const test = require('node:test');
const assert = require('node:assert/strict');
const { rowsFor, boundsFor, layoutFor, opacityFor } = require('../src/main/overlay-model');

const { activeOverlayDevices } = require('../src/renderer/overlay-devices');

const pad = { id: 'xinput:0', product: 'Xbox', lastReading: { capacity: 35 }, lastReadingAt: 10, online: true };
const settings = { notifyThreshold: 20 };

test('only online devices with valid readings from this session are shown', () => {
  for (const patch of [{ hidden: true }, { online: false }, { online: undefined },
    { lastReadingAt: 8 }, { lastError: 'timeout' }, { lastReading: null },
    { lastReading: { capacity: null } }, { lastReading: { capacity: 101 } }]) {
    assert.deepEqual(activeOverlayDevices([{ ...pad, ...patch }], settings, 9), []);
    assert.deepEqual(rowsFor([{ ...pad, ...patch }], settings, 9), []);
  }
});

test('controller filter, estimates, per-device threshold and charging', () => {
  const mouse = { ...pad, id: 'bt:mouse', product: 'Mouse', lastReading: { capacity: 0 } };
  const devices = [mouse, { ...pad, customName: 'Player 1', alertThreshold: 35 }];
  const rows = rowsFor(devices, { ...settings, overlayControllers: true }, 9);
  assert.deepEqual(rows, [{ name: 'Player 1', icon: 'controller', approximate: true,
    level: 35, low: true, charging: false }]);
  assert.equal(rowsFor(devices, settings, 9)[0].level, 0);
  mouse.lastReading.charging = true;
  assert.equal(rowsFor([mouse], settings, 9)[0].low, false);
});

test('negative display coordinates, removed monitors and growing lists', () => {
  const area = { x: -1920, y: -100, width: 1920, height: 1080 };
  assert.deepEqual(boundsFor(area, { x: -900, y: -80 }, 1),
    { x: -900, y: -80, width: 226, height: 32 });
  assert.deepEqual(boundsFor(area, { x: 500, y: 970 }, 3),
    { x: -226, y: 884, width: 226, height: 96 });
});

test('device exclusions survive controller filtering without changing the saved device', () => {
  const options = { ...settings, overlayExcluded: [pad.id], overlayControllers: true };
  assert.deepEqual(rowsFor([pad], options, 9), []);
  assert.equal(rowsFor([pad], settings, 9).length, 1);
});

test('smart opacity respects low alerts, the charging state and the user setting', () => {
  const options = { ...settings, overlayOpacity: 50, overlaySmart: true };
  const low = { ...pad, lastReading: { capacity: 5 } };
  assert.equal(opacityFor(options, rowsFor([pad, low], options, 9)), 1);
  assert.equal(opacityFor({ ...options, overlaySmart: false }, [{ low: true }]), 0.5);
  low.lastReading.charging = true;
  assert.equal(opacityFor(options, rowsFor([low], options, 9)), 0.5);
});

test('scaled horizontal indicators wrap and stay inside the current monitor', () => {
  const area = { x: -400, y: 0, width: 400, height: 300 };
  const options = { overlayOrientation: 'horizontal', overlaySize: '125', overlayStyle: 'compact' };
  const layout = layoutFor(area, 3, options);
  assert.equal(layout.columns, 2);
  assert.deepEqual(boundsFor(area, null, 3, layout), { x: -286, y: 16, width: 270, height: 80 });
  assert.equal(layoutFor(area, 3, { ...options, overlayStyle: 'minimal' }).columns, 3);
  assert.equal(layoutFor(area, 3, { ...options, overlayStyle: 'detailed' }).columns, 1);
  assert.equal(layoutFor(area, 3, { ...options, overlayOrientation: 'vertical' }).columns, 1);
});

test('Settings offers only active devices, including unchecked ones after reconnect', () => {
  const options = { ...settings, overlayExcluded: [pad.id] };
  const devices = Array.from({ length: 15 }, (_, i) =>
    ({ ...pad, id: 'bt:' + i, product: 'Mouse', online: i === 0 }));
  const controller = { ...pad };
  devices.push(controller);
  assert.deepEqual(activeOverlayDevices(devices, options, 9), [devices[0], controller]);
  assert.equal(rowsFor(devices, options, 9).length, 1);
  options.overlayControllers = true;
  controller.online = false;
  assert.deepEqual(activeOverlayDevices(devices, options, 9), []);
  controller.online = true;
  assert.deepEqual(activeOverlayDevices(devices, options, 9), [controller]);
  assert.deepEqual(rowsFor(devices, options, 9), []);
  options.overlayExcluded = [];
  assert.equal(rowsFor(devices, options, 9).length, 1);
});
