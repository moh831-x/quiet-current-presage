const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('quietCurrent', {
  capabilities: () => ipcRenderer.invoke('quiet:capabilities'),
  openPortal: () => ipcRenderer.invoke('quiet:open-portal'),
  start: options => ipcRenderer.invoke('quiet:start', options),
  stop: () => ipcRenderer.invoke('quiet:stop'),
  captureValid: lease => ipcRenderer.invoke('quiet:capture-valid', lease),
  sendFrame: (lease, frame) => ipcRenderer.invoke('quiet:frame', { lease, frame }),
  cameraFailure: (lease, reason) => ipcRenderer.invoke('quiet:camera-failure', { lease, reason }),
  captureStopped: (lease, summary) => ipcRenderer.invoke('quiet:capture-stopped', { lease, ...summary }),
  onCaptureStop: callback => {
    const listener = (_event, lease) => callback(lease);
    ipcRenderer.on('quiet:capture-stop', listener);
    return () => ipcRenderer.removeListener('quiet:capture-stop', listener);
  },
  beginRecording: () => ipcRenderer.invoke('quiet:begin-recording'),
  cancelRecording: id => ipcRenderer.invoke('quiet:cancel-recording', id),
  saveVideo: payload => ipcRenderer.invoke('quiet:save-video', payload),
  onState: callback => {
    const listener = (_event, state) => callback(state);
    ipcRenderer.on('quiet:state', listener);
    return () => ipcRenderer.removeListener('quiet:state', listener);
  }
});
