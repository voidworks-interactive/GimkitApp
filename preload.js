const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('kitdeckAPI', {
  urls: {
    join: 'https://www.gimkit.com/join',
    host: 'https://www.gimkit.com'
  },
  platform: process.platform,
  getSettings: () => ipcRenderer.invoke('kitdeck:get-settings'),
  updateSettings: (partial) => ipcRenderer.invoke('kitdeck:update-settings', partial),
  addRecentCode: (code) => ipcRenderer.invoke('kitdeck:add-recent-code', code),
  addBookmark: (bookmark) => ipcRenderer.invoke('kitdeck:add-bookmark', bookmark),
  removeBookmark: (url) => ipcRenderer.invoke('kitdeck:remove-bookmark', url),
  toggleFullscreen: () => ipcRenderer.invoke('kitdeck:toggle-fullscreen'),
  clearSession: () => ipcRenderer.invoke('kitdeck:clear-session'),
  quitApp: () => ipcRenderer.invoke('kitdeck:quit-app'),
  onAction: (callback) => {
    const listener = (_event, data) => callback(data);
    ipcRenderer.on('kitdeck:action', listener);
    return () => ipcRenderer.removeListener('kitdeck:action', listener);
  }
});
