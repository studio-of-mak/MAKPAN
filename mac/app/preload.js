const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('harikomiApp', {
  save: (name, bytes) => ipcRenderer.invoke('save', name, bytes),
  apply: () => ipcRenderer.send('apply'),
  alive: () => ipcRenderer.send('alive'),
  ready: () => ipcRenderer.send('ready'),
  on: cb => ipcRenderer.on('do', (_, what, arg) => cb(what, arg)),
});
