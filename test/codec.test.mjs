import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { makePresageProvider } from '../desktop/presage.mjs';
import { SignalWindow } from '../src/signal.mjs';
const require = createRequire(import.meta.url);
let messages;
try { messages = require('@smartspectra/node-sdk/messages'); } catch { /* Optional for dependency-free tests. */ }

test('installed SDK protobuf packets pass through the adapter into the freshness/stability gate; no native session',
  { skip: !messages && 'Install the pinned SDK to run the real codec contract test.' }, async () => {
    let onPacket;
    class SDK {
      on(name, callback) { if (name === 'metrics') onPacket = callback; }
      async stopAsync() {}
      async destroy() {}
    }
    const nativeStub = { SmartSpectraSDK: SDK, MetricType: messages.presage.smartspectra.MetricType,
      CameraSelection: {}, SmartSpectraLogLevel: { kNone: 4 } };
    const provider = await makePresageProvider({ apiKey: 'synthetic-test-only' }, {
      load: name => name.endsWith('/messages') ? messages : nativeStub });
    const signal = new SignalWindow(); signal.validate(0);
    const start = 1_796_900_000_000; let now;
    provider.onMetrics(samples => samples.forEach(sample => signal.observe(sample, now)));
    for (let i = 0; i < 100; i++) {
      now = start + i * 40;
      const bytes = messages.Metrics.encode(messages.Metrics.create({ breathing: { upperTrace: [
        { timestamp: now * 1000, value: Math.sin(i / 12), stable: true }
      ] } })).finish();
      onPacket(bytes);
    }
    assert.equal(signal.snapshot(now).phase, 'live'); assert.equal(signal.accepted, 100);
    onPacket(new Uint8Array([255])); assert.equal(signal.accepted, 100);
    await provider.stop();
  });
