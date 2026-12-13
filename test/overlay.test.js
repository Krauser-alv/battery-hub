const test = require('node:test');
const assert = require('node:assert/strict');
const { rowsFor, boundsFor } = require('../src/main/overlay-model');

const pad = { id: 'xinput:0', product: 'Xbox', lastReading: { capacity: 35 }, lastReadingAt: 10, online: true };
const settings = { notifyThreshold: 20 };

test('only online devices with valid readings from this session are shown', () => {
  for (const patch of [{ hidden: true }, { online: false }, { online: undefined },
    { lastReadingAt: 8 }, { lastError: 'timeout' }, { lastReading: null },
    { lastReading: { capacity: null } }, { lastReading: { capacity: 101 } }]) {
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
