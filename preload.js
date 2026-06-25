const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('api', {
  loadSite: (siteDir) => ipcRenderer.invoke('load-site', siteDir),
  saveSection: (siteDir, name, content) => ipcRenderer.invoke('save-section', siteDir, name, content),
  deleteSection: (siteDir, name) => ipcRenderer.invoke('delete-section', siteDir, name),
  selectFolder: () => ipcRenderer.invoke('select-folder'),
  getImages: (siteDir) => ipcRenderer.invoke('get-images', siteDir),
  createNewPage: (parentDir, pageName) => ipcRenderer.invoke('create-new-page', parentDir, pageName),
});
