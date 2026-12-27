const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('launcher', {
  restore: () => ipcRenderer.invoke('restore-session'),
  login: (credentials) => ipcRenderer.invoke('login', credentials),
  logout: () => ipcRenderer.invoke('logout'),
  openSignup: () => ipcRenderer.invoke('open-signup'),
  play: () => ipcRenderer.invoke('launch-game'),
  onStatus: (callback) => ipcRenderer.on('launch-status', (_event, text) => callback(text)),
  onProgress: (callback) => ipcRenderer.on('download-progress', (_event, progress) => callback(progress)),
  getRamSettings: () => ipcRenderer.invoke('get-ram-settings'),
  setRam: (ramMB) => ipcRenderer.invoke('set-ram', ramMB),
});
