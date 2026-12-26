const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('tenderLkDesktop', {
  isDesktop: true,
  platform: process.platform, // 'win32' | 'darwin' | 'linux'
  arch: process.arch,
  appVersion: '1.3.1',
  fetchOfficialUrl: (url) => ipcRenderer.invoke('desktop:fetchOfficialUrl', url),
  getDiagnostics: () => ipcRenderer.invoke('desktop:getDiagnostics'),
  getScheduleConfig: () => ipcRenderer.invoke('desktop:getScheduleConfig'),
  saveScheduleConfig: (config) => ipcRenderer.invoke('desktop:saveScheduleConfig', config),
  consumeScheduledCaptures: () => ipcRenderer.invoke('desktop:consumeScheduledCaptures'),
  getDesktopLogs: () => ipcRenderer.invoke('desktop:getDesktopLogs'),
  checkForUpdates: () => ipcRenderer.invoke('desktop:checkForUpdates'),
  saveProtectedSecret: (key, value) => ipcRenderer.invoke('desktop:saveSecret', { key, value }),
  loadProtectedSecret: (key) => ipcRenderer.invoke('desktop:loadSecret', key),
  deleteProtectedSecret: (key) => ipcRenderer.invoke('desktop:deleteSecret', key),
  openExternalUrl: (url) => ipcRenderer.invoke('desktop:openExternalUrl', url),
  onDeepLink: (callback) => {
    const listener = (_event, route) => callback(route);
    ipcRenderer.on('desktop:deepLink', listener);
    return () => ipcRenderer.removeListener('desktop:deepLink', listener);
  },
});
