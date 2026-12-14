const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('gimkitAPI', {
  urls: {
    join: 'https://www.gimkit.com/join',
    host: 'https://www.gimkit.com'
  },
  platform: process.platform,
  getSettings: () => ipcRenderer.invoke('gimkit:get-settings'),
  updateSettings: (partial) => ipcRenderer.invoke('gimkit:update-settings', partial),
  addRecentCode: (code) => ipcRenderer.invoke('gimkit:add-recent-code', code),
  addBookmark: (bookmark) => ipcRenderer.invoke('gimkit:add-bookmark', bookmark),
  removeBookmark: (url) => ipcRenderer.invoke('gimkit:remove-bookmark', url),
  toggleFullscreen: () => ipcRenderer.invoke('gimkit:toggle-fullscreen'),
  clearSession: () => ipcRenderer.invoke('gimkit:clear-session'),
  quitApp: () => ipcRenderer.invoke('gimkit:quit-app'),
  onAction: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('gimkit:action', listener);
    return () => ipcRenderer.removeListener('gimkit:action', listener);
  }
});
