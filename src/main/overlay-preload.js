const { ipcRenderer } = require('electron');

// Capture on the body: device updates can replace the individual rows mid-drag.
let moving = false;
let pointer = null;
ipcRenderer.on('overlay-data', (_, data) => {
  moving = data.moving;
  if (!moving && pointer !== null) {
    if (document.body.hasPointerCapture(pointer)) document.body.releasePointerCapture(pointer);
    pointer = null;
  }
  window.dispatchEvent(new CustomEvent('overlay-data', { detail: data }));
});

window.addEventListener('pointerdown', e => {
  if (!moving || pointer !== null || !e.isPrimary || e.button !== 0) return;
  document.body.setPointerCapture(e.pointerId);
  pointer = e.pointerId;
  ipcRenderer.send('overlay-drag', 'start', { x: e.clientX, y: e.clientY });
});
window.addEventListener('pointermove', e => {
  if (e.pointerId === pointer) ipcRenderer.send('overlay-drag', 'move');
});
function finish(e) {
  if (e.pointerId !== pointer) return;
  pointer = null;
  ipcRenderer.send('overlay-drag', 'end');
}
for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) window.addEventListener(event, finish);
