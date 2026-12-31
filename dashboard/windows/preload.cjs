// DayFlow für Windows – Brücke zwischen Oberfläche (web/js/native.js) und main.cjs.
'use strict';
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('dayflowWindows', {
  /** → { result } oder { error } */
  call: (cmd, data) => ipcRenderer.invoke('native', cmd, data)
});
