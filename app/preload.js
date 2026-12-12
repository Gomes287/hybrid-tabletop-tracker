'use strict';
// Exposes a tiny, fixed API to the Mellon panel page (and nothing else).
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('mellonApp', {
  show: (role) => ipcRenderer.invoke('mellon:show', role),
  status: () => ipcRenderer.invoke('mellon:status'),
  forgetCampaign: () => ipcRenderer.invoke('mellon:forget-campaign'),
  openSimulator: () => ipcRenderer.invoke('mellon:open-simulator'),
});
