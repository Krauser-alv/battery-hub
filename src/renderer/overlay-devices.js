// Shared by Settings and the floating window. A saved online flag can survive a restart.
// Keep unchecked devices eligible so the user can select them again while connected.
function activeOverlayDevices(devices, settings, startedAt) {
  return Object.values(devices).filter(d => {
    if (d.hidden || d.online !== true || d.lastError) return false;
    if (!Number.isFinite(d.lastReadingAt) || d.lastReadingAt < startedAt) return false;
    const level = d.lastReading?.capacity;
    if (!Number.isFinite(level) || level < 0 || level > 100) return false;
    return !settings.overlayControllers || d.id.startsWith('xinput:') || overlayDeviceIcon(d) === 'controller';
  });
}

const overlayDeviceIcon = typeof module !== 'undefined' && module.exports
  ? require('./icons').deviceIconName : deviceIconName;
if (typeof module !== 'undefined' && module.exports) module.exports = { activeOverlayDevices };
