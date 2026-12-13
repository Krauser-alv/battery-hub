const { deviceIconName } = require('../renderer/icons');

function rowsFor(devices, settings, startedAt) {
  const rows = [];
  for (const d of Object.values(devices)) {
    // A saved online flag can outlive both the process and the connection.
    if (d.hidden || d.online !== true || d.lastError || !(d.lastReadingAt >= startedAt)) continue;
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

function boundsFor(area, point, count) {
  const width = Math.min(area.width, 226);
  const height = Math.min(area.height, count * 32);
  const right = area.x + area.width - width;
  const bottom = area.y + area.height - height;
  return {
    x: Math.max(area.x, Math.min(right, point?.x ?? right - 16)),
    y: Math.max(area.y, Math.min(bottom, point?.y ?? area.y + 16)),
    width, height,
  };
}

module.exports = { rowsFor, boundsFor };
