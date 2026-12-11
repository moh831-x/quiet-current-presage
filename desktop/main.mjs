import { app, BrowserWindow, ipcMain, session, dialog, systemPreferences, shell } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { LiveSession } from '../src/session.mjs';
import { RecordingWindow } from '../src/recording.mjs';
import { inspectSetup } from '../src/setup.mjs';
import { makePresageProvider } from './presage.mjs';
import { writeRecordingBundle } from './export.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pageURL = pathToFileURL(resolve(root, 'ui/index.html')).href;
let win, controller, quitting = false, intentGeneration = 0;
const recording = new RecordingWindow({ source: 'smartspectra-sdk' });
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
    emit: state => {
      const recordingInterrupted = recording.observe(state);
      if (win && !win.isDestroyed()) win.webContents.send('quiet:state', { ...state, recordingInterrupted });
    } });
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', event => event.preventDefault());
  ipcMain.handle('quiet:capabilities', event => validSender(event)
    ? { desktop: true, apiKeyConfigured: !!process.env.PRESAGE_API_KEY?.trim(), telemetryEnabled: false,
      setup: inspectSetup() }
    : { desktop: false });
  ipcMain.handle('quiet:open-portal', async event => {
    if (!validSender(event)) return { ok: false };
    try { await shell.openExternal('https://physiology.presagetech.com/auth/login'); return { ok: true }; }
    catch { return { ok: false }; }
  });
  ipcMain.handle('quiet:start', async (event, options) => {
    if (!validSender(event) || options?.consent !== true) return { ok: false, reason: 'consent_required' };
    const key = process.env.PRESAGE_API_KEY || options?.apiKey;
    if (typeof key !== 'string' || !key.trim() || key.length > 4096) return { ok: false, reason: 'key_required' };
    const intent = ++intentGeneration;
    await controller.stop();
    if (intent !== intentGeneration || !win || win.isDestroyed()) return { ok: false, reason: 'cancelled' };
    if (process.platform === 'darwin') {
      const accepted = await systemPreferences.askForMediaAccess('camera');
      if (!accepted) return { ok: false, reason: 'camera_denied' };
    }
    if (intent !== intentGeneration || !win || win.isDestroyed()) return { ok: false, reason: 'cancelled' };
    return controller.start({ consent: true, apiKey: key });
  });
  ipcMain.handle('quiet:stop', event => validSender(event) ? stopLive() : undefined);
  ipcMain.handle('quiet:begin-recording', event => validSender(event)
    ? recording.begin(randomUUID(), controller.snapshot()) : { ok: false });
  ipcMain.handle('quiet:cancel-recording', async (event, id) => {
    if (validSender(event) && recording.finish(id, 'cancelled')) await stopLive();
  });
  ipcMain.handle('quiet:save-video', async (event, payload) => {
    if (!validSender(event)) return { ok: false };
    const { id, bytes, reason } = payload || {};
    const summary = recording.finish(id, reason);
    if (!summary) return { ok: false };
    try {
      // Stop capture before displaying a save dialog. Saving cannot extend the camera session.
      await stopLive();
      if (!(bytes instanceof Uint8Array) || !bytes.byteLength || bytes.byteLength > 40_000_000) return { ok: false };
      const selection = await dialog.showSaveDialog(win, { title: 'Save video and summary in a new folder',
        defaultPath: `quiet-current-${summary.recordingId.slice(0, 8)}`,
        buttonLabel: 'Save recording folder', nameFieldLabel: 'New folder name:' });
      if (selection.canceled || !selection.filePath) return { ok: false, reason: 'cancelled' };
      await writeRecordingBundle(selection.filePath, bytes, summary);
      return { ok: true, status: summary.status };
    } catch { return { ok: false, reason: 'save_failed' }; } // No paths, payloads or raw errors in logs.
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
