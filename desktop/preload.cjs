const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quietCurrent', {
  capabilities: () => ipcRenderer.invoke('quiet:capabilities'),
  openPortal: () => ipcRenderer.invoke('quiet:open-portal'),
  start: options => ipcRenderer.invoke('quiet:start', options),
  stop: () => ipcRenderer.invoke('quiet:stop'),
  beginRecording: () => ipcRenderer.invoke('quiet:begin-recording'),
  cancelRecording: id => ipcRenderer.invoke('quiet:cancel-recording', id),
  saveVideo: payload => ipcRenderer.invoke('quiet:save-video', payload),
  onState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('quiet:state', listener);
    return () => ipcRenderer.removeListener('quiet:state', listener);
  }
});
