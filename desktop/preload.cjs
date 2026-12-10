const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quietCurrent', {
  capabilities: () => ipcRenderer.invoke('quiet:capabilities'),
  start: options => ipcRenderer.invoke('quiet:start', options),
  stop: () => ipcRenderer.invoke('quiet:stop'),
  saveVideo: bytes => ipcRenderer.invoke('quiet:save-video', bytes),
  onState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('quiet:state', listener);
    return () => ipcRenderer.removeListener('quiet:state', listener);
  }
});
