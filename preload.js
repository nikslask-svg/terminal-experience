'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const user = (process.env.USERNAME || process.env.USER || process.env.LOGNAME || 'user');
contextBridge.exposeInMainWorld('deskApi', {
  user,
  getAll: () => ipcRenderer.invoke('db:getAll'),
  op: (o) => ipcRenderer.invoke('db:op', o),
  onChange: (fn) => { ipcRenderer.on('db:changed', (_e, docs) => fn(docs)); },
  saveFile: (filename, data) => ipcRenderer.invoke('file:save', { filename, data })
});
