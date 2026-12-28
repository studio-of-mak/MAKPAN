const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('harikomiApp', {
  save: (name, bytes) => ipcRenderer.invoke('save', name, bytes),
  apply: () => ipcRenderer.send('apply'),
  alive: () => ipcRenderer.send('alive'),
  ready: () => ipcRenderer.send('ready'),
  backup: { write: (id, title, bytes) => ipcRenderer.invoke('backup', id, title, bytes), info: () => ipcRenderer.invoke('backup-info'), open: () => ipcRenderer.invoke('backup-open'), move: () => ipcRenderer.invoke('backup-move') },
  graphic: Object.fromEntries(['state', 'setKey', 'clearKey', 'estimate', 'run', 'resume', 'open'].map(k => [k, (...a) => ipcRenderer.invoke('graphic-' + k, ...a)])),
  swatches: { list: () => ipcRenderer.invoke('swatches-list'), file: name => ipcRenderer.invoke('swatches-file', name) },
  fonts: { list: () => ipcRenderer.invoke('fonts-list'), read: id => ipcRenderer.invoke('font-read', id) },
  link: url => ipcRenderer.invoke('link', url),
  on: cb => ipcRenderer.on('do', (_, what, arg) => cb(what, arg)),
});
