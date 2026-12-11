import { app, BrowserWindow, ipcMain, session, dialog, systemPreferences, shell } from 'electron';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, resolve } from 'node:path';
import { randomUUID } from 'node:crypto';
import { LiveSession } from '../src/session.mjs';
import { RecordingWindow } from '../src/recording.mjs';
import { inspectSetup } from '../src/setup.mjs';
import { makePresageProvider } from './presage.mjs';
import { writeRecordingBundle } from './export.mjs';
import { CaptureLease } from '../src/capture-lease.mjs';
import { permitsCamera, validCameraFrame } from '../src/frame.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pageURL = pathToFileURL(resolve(root, 'ui/index.html')).href;
let win, controller, quitting = false, intentGeneration = 0;
const recording = new RecordingWindow({ source: 'smartspectra-sdk' });
const captureLeases = new Map();
app.setName('Quiet Current');
const validSender = event => !!win && event.sender === win.webContents && event.senderFrame?.url?.split('#')[0] === pageURL;
const stopLive = () => { ++intentGeneration; return controller.stop(); };
const activeCapture = () => controller?.mode === 'live' ? controller.provider?.captureLease : null;
const ownCameraPage = (wc, url) => !!win && wc === win.webContents && url?.split('#')[0] === pageURL;

app.whenReady().then(() => {
  session.defaultSession.setPermissionRequestHandler((wc, permission, callback, details) => callback(permitsCamera({
    ownPage: ownCameraPage(wc, details?.requestingUrl), activeLease: !!activeCapture()?.issued && !activeCapture()?.retired,
    permission, mainFrame: details?.isMainFrame, mediaTypes: details?.mediaTypes || []
  })));
  session.defaultSession.setPermissionCheckHandler((wc, permission, _origin, details) => permitsCamera({
    ownPage: ownCameraPage(wc, details?.requestingUrl), activeLease: !!activeCapture()?.issued && !activeCapture()?.retired,
    permission, mainFrame: details?.isMainFrame, mediaType: details?.mediaType
  }));
  win = new BrowserWindow({ width: 1280, height: 900, minWidth: 850, minHeight: 680,
    backgroundColor: '#f5f3eb', title: 'Quiet Current',
    webPreferences: { preload: resolve(root, 'desktop/preload.cjs'), contextIsolation: true,
      nodeIntegration: false, sandbox: true, devTools: false } });
  controller = new LiveSession({ maxDurationMs: 115_000, makeProvider: async options => {
    const lease = new CaptureLease({ id: randomUUID(),
      requestStop: id => {
        if (win && !win.isDestroyed()) win.webContents.send('quiet:capture-stop', id);
        else lease.acknowledge({ released: true, tracksStopped: 0 });
      },
      // End the renderer context if track release cannot be acknowledged.
      onUnresponsive: () => { if (win && !win.isDestroyed()) win.destroy(); }
    });
    captureLeases.set(lease.id, lease);
    try {
      const provider = await makePresageProvider(options, { stopCapture: async () => {
        try { return await lease.stop(); } finally { captureLeases.delete(lease.id); }
      } });
      provider.captureLease = lease;
      return provider;
    } catch { captureLeases.delete(lease.id); throw new Error('sdk_provider_failed'); }
  },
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
    const result = await controller.start({ consent: true, apiKey: key });
    const lease = activeCapture();
    if (result.ok && intent === intentGeneration && lease?.issue()) return { ok: true, captureLease: lease.id };
    return result.ok ? { ok: false, reason: 'cancelled' } : result;
  });
  ipcMain.handle('quiet:stop', event => validSender(event) ? stopLive() : undefined);
  ipcMain.handle('quiet:capture-valid', (event, id) => {
    const lease = activeCapture();
    return validSender(event) && typeof id === 'string' && !!lease
      && lease.id === id && lease.issued && !lease.retired;
  });
  ipcMain.handle('quiet:frame', (event, packet) => {
    if (!validSender(event) || activeCapture()?.id !== packet?.lease || !activeCapture()?.issued
      || activeCapture()?.retired || !validCameraFrame(packet?.frame)) return false;
    return controller.sendFrame(packet.frame);
  });
  ipcMain.handle('quiet:capture-stopped', (event, packet) => validSender(event)
    ? captureLeases.get(packet?.lease)?.acknowledge(packet) === true : false);
  ipcMain.handle('quiet:camera-failure', async (event, packet) => {
    const reasons = ['camera_denied', 'camera_missing', 'camera_busy', 'camera_constraints', 'camera_clock',
      'camera_failed', 'camera_ended', 'camera_delivery'];
    if (validSender(event) && typeof packet?.lease === 'string' && activeCapture()?.id === packet.lease) {
      await controller.stop('error', null, reasons.includes(packet.reason) ? packet.reason : 'camera_failed');
    }
  });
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
