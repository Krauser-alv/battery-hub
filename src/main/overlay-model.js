const { deviceIconName } = require('../renderer/icons');

function rowsFor(devices, settings, startedAt) {
  const rows = [];
  for (const d of Object.values(devices)) {
    // A saved online flag can outlive both the process and the connection.
    if (settings.overlayExcluded?.includes(d.id) || d.hidden || d.online !== true || d.lastError || !(d.lastReadingAt >= startedAt)) continue;
    const level = d.lastReading?.capacity;
    if (!Number.isFinite(level) || level < 0 || level > 100) continue;
    const approximate = d.id.startsWith('xinput:');
    const icon = approximate ? 'controller' : deviceIconName(d);
    if (settings.overlayControllers && icon !== 'controller') continue;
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
    x: Math.max(area.x, Math.min(right, point?.x ?? right - 16)),
    y: Math.max(area.y, Math.min(bottom, point?.y ?? area.y + 16)),
    width, height,
  };
}

module.exports = { rowsFor, boundsFor, layoutFor, opacityFor };
