import { createRequire } from 'node:module';
import { validCameraFrame } from '../src/frame.mjs';
const require = createRequire(import.meta.url);

// SDK is imported and constructed only after explicit session consent.
export async function makePresageProvider(options, { load = require, stopCapture = async () => true } = {}) {
  const { SmartSpectraSDK, MetricType, FrameTransform, PixelFormat, SmartSpectraLogLevel } = load('@smartspectra/node-sdk');
  const { decodeMetrics } = load('@smartspectra/node-sdk/messages');
  const sdk = new SmartSpectraSDK({ ...options, enableTelemetry: false, enableAccumulatedOutput: false,
    logLevel: SmartSpectraLogLevel.kNone,
    requestedMetrics: [MetricType.CHEST_BREATHING, MetricType.BREATHING_RATE] });
  let destroyed = false;
  return {
    onProcessing(callback) {
      sdk.on('processingStatus', status => {
        if (!destroyed) callback(Number.isInteger(status) && status >= 0 && status <= 5 ? status : -1);
      });
    },
    onFrame(callback) {
      sdk.on('frameSentThrough', sent => { if (!destroyed) callback(sent === true); });
    },
    onValidation(callback) { sdk.on('validationStatus', code => callback(code)); },
    onMetrics(callback) {
      sdk.on('metrics', bytes => {
        if (destroyed) return;
        try {
          const packet = decodeMetrics(bytes);
          const samples = packet?.breathing?.upperTrace;
          if (Array.isArray(samples)) callback(samples);
        } catch { /* Discard undecodable packets; freshness timeout holds the scene. */ }
      });
    },
    onError(callback) { sdk.on('error', code => callback(code)); },
    start() { sdk.useCustomInput(FrameTransform.kNone); sdk.start(); },
    sendFrame(frame) {
      if (destroyed || !validCameraFrame(frame)) return false;
      return sdk.sendFrame(frame.bytes, frame.width, frame.height, frame.width * 4, PixelFormat.kRGBA, frame.timestampUs) !== false;
    },
    async stop() {
      if (destroyed) return;
      destroyed = true;
      let released = false;
      try { released = await stopCapture(); }
      finally { try { await sdk.stopAsync(); } finally { await sdk.destroy(); } }
      if (!released) throw new Error('capture_stop_unconfirmed');
    }
  };
}
