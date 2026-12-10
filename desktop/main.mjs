import { app, BrowserWindow, ipcMain, session, dialog, systemPreferences } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { writeFile } from 'node:fs/promises';
import { LiveSession } from '../src/session.mjs';
import { makePresageProvider } from './presage.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pageURL = pathToFileURL(resolve(root, 'ui/index.html')).href;
let win, controller, quitting = false, intentGeneration = 0;
app.setName('Quiet Current');
const validSender = event => !!win && event.sender === win.webContents && event.senderFrame?.url?.split('#')[0] === pageURL;
const stopLive = () => { ++intentGeneration; return controller.stop(); };

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((_wc, _permission, callback) => callback(false));
  session.defaultSession.setPermissionCheckHandler(() => false);
  win = new BrowserWindow({ width: 1280, height: 900, minWidth: 850, minHeight: 680,
    backgroundColor: '#f5f3eb', title: 'Quiet Current',
    webPreferences: { preload: resolve(root, 'desktop/preload.cjs'), contextIsolation: true,
      nodeIntegration: false, sandbox: true, devTools: false } });
  controller = new LiveSession({ makeProvider: makePresageProvider,
    emit: state => { if (win && !win.isDestroyed()) win.webContents.send('quiet:state', state); } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  ipcMain.handle('quiet:capabilities', event => validSender(event)
    ? { desktop: true, apiKeyConfigured: !!process.env.PRESAGE_API_KEY, telemetryEnabled: false }
    : { desktop: false });
  ipcMain.handle('quiet:start', async (event, options) => {
    if (!validSender(event) || options?.consent !== true) return { ok: false, reason: 'consent_required' };
    const key = process.env.PRESAGE_API_KEY || options?.apiKey;
    if (typeof key !== 'string' || !key.trim() || key.length > 4096) return { ok: false, reason: 'key_required' };
    const intent = ++intentGeneration;
    await controller.stop();
    if (process.platform === 'darwin') {
      const accepted = await systemPreferences.askForMediaAccess('camera');
      if (!accepted) return { ok: false, reason: 'camera_denied' };
    }
    if (intent !== intentGeneration || !win || win.isDestroyed()) return { ok: false, reason: 'cancelled' };
    return controller.start({ consent: true, apiKey: key });
  });
  ipcMain.handle('quiet:stop', event => validSender(event) ? stopLive() : undefined);
  ipcMain.handle('quiet:save-video', async (event, bytes) => {
    if (!validSender(event) || !(bytes instanceof Uint8Array) || bytes.byteLength > 40_000_000) return { ok: false };
    const selection = await dialog.showSaveDialog(win, { title: 'Save your scene recording',
      defaultPath: 'quiet-current-scene.webm', filters: [{ name: 'WebM video', extensions: ['webm'] }] });
    if (selection.canceled || !selection.filePath) return { ok: false, reason: 'cancelled' };
    await writeFile(selection.filePath, bytes, { mode: 0o600 });
    return { ok: true }; // The path and recording data are never logged.
  });
  const timer = setInterval(() => controller.tick(), 300);
  timer.unref();
  win.on('minimize', () => void stopLive());
  win.on('hide', () => void stopLive());
  win.on('closed', () => { clearInterval(timer); void stopLive(); win = null; });
  win.loadURL(pageURL);
});
app.on('window-all-closed', () => app.quit());
app.on('before-quit', event => {
  if (!controller || quitting) return;
  event.preventDefault(); quitting = true;
  stopLive().finally(() => app.quit());
});
