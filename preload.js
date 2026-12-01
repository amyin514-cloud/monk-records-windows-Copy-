const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('monkAPI', {
  getRecords: () => ipcRenderer.invoke('records:get'),
  addRecord: (record) => ipcRenderer.invoke('records:add', record),
  deleteRecord: (id) => ipcRenderer.invoke('records:delete', id),
  exportBackup: () => ipcRenderer.invoke('backup:export'),
  importBackup: () => ipcRenderer.invoke('backup:import')
});
