const { activeOverlayDevices } = require('../renderer/overlay-devices');
const { deviceIconName } = require('../renderer/icons');

function rowsFor(devices, settings, startedAt) {
  const rows = [];
  for (const d of activeOverlayDevices(devices, settings, startedAt)) {
    if (settings.overlayExcluded?.includes(d.id)) continue;
    const level = d.lastReading.capacity;
    const approximate = d.id.startsWith('xinput:');
    const icon = approximate ? 'controller' : deviceIconName(d);
    const charging = !!d.lastReading.charging;
    rows.push({
      icon, name: d.customName || d.product || 'Device', level, approximate, charging,
      low: !charging && level <= (d.alertThreshold ?? settings.notifyThreshold),
    });
  }
  return rows.sort((a, b) => Number(b.low) - Number(a.low) || a.level - b.level);
}

function layoutFor(area, count, settings, moving) {
  const style = ['minimal', 'compact'].includes(settings.overlayStyle) ? settings.overlayStyle : 'detailed';
  const scale = [80, 100, 125, 150].includes(+settings.overlaySize) ? +settings.overlaySize / 100 : 1;
  const cell = Math.min(area.width, Math.ceil(({ minimal: 56, compact: 108, detailed: 226 })[style] * scale));
  const line = Math.ceil(32 * scale);
  const capacity = Math.max(1, Math.floor(area.width / cell));
  const columns = Math.min(capacity, settings.overlayOrientation === 'horizontal'
    ? count : Math.ceil(count / Math.max(1, Math.floor(area.height / line))));
  return { style, scale, columns, cell, line, moving };
}

function opacityFor(settings, rows) {
  if (settings.overlaySmart && rows.some(row => row.low)) return 1;
  return Math.min(100, Math.max(10, settings.overlayOpacity)) / 100;
}

function boundsFor(area, point, count, layout = layoutFor(area, count, {})) {
  const width = Math.min(area.width, layout.cell * layout.columns);
  const height = Math.min(area.height, Math.ceil(count / layout.columns) * layout.line);
  const right = area.x + area.width - width;
  const bottom = area.y + area.height - height;
  return {
    x: point?.right ? right : point?.left ? area.x : Math.max(area.x, Math.min(right, point?.x ?? right - 16)),
    y: point?.bottom ? bottom : point?.top ? area.y : Math.max(area.y, Math.min(bottom, point?.y ?? area.y + 16)),
    width, height,
  };
}

// Pointer coordinates and display work areas are both in device-independent pixels.
// Remember the edge so a changing device count grows inward from that edge.
function dragPosition(area, cursor, offset, width, height) {
  const snap = 8;
  const point = { x: Math.round(cursor.x - offset.x), y: Math.round(cursor.y - offset.y) };
  const right = area.x + area.width - width;
  const bottom = area.y + area.height - height;
  if (point.x <= area.x + snap) { point.x = area.x; point.left = true; }
  else if (point.x >= right - snap) { point.x = right; point.right = true; }
  if (point.y <= area.y + snap) { point.y = area.y; point.top = true; }
  else if (point.y >= bottom - snap) { point.y = bottom; point.bottom = true; }
  return point;
}

module.exports = { rowsFor, boundsFor, layoutFor, opacityFor, dragPosition };
