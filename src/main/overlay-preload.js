const { ipcRenderer } = require('electron');

// This window only receives presentation data. It needs no access to the dashboard API.
ipcRenderer.on('overlay-data', (_, data) => {
  window.dispatchEvent(new CustomEvent('overlay-data', { detail: data }));
});
