import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);

// SDK is imported and constructed only after explicit session consent.
export async function makePresageProvider(options, { load = require } = {}) {
  const { SmartSpectraSDK, MetricType, CameraSelection, SmartSpectraLogLevel } = load('@smartspectra/node-sdk');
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
    start() { sdk.useCamera(CameraSelection.default, { width: 1280, height: 720, fps: 30 }); sdk.start(); },
    async stop() {
      if (destroyed) return;
      destroyed = true;
      try { await sdk.stopAsync(); } finally { await sdk.destroy(); }
    }
  };
}
