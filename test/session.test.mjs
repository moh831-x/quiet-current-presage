import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveSession } from '../src/session.mjs';
import { makePresageProvider } from '../desktop/presage.mjs';

class FakeProvider {
  stopCount = 0; startCount = 0;
  onValidation(f) { this.validation = f; }
  onMetrics(f) { this.metrics = f; }
  onError(f) { this.error = f; }
  async start() { this.startCount++; }
  async stop() { this.stopCount++; }
}
test('consent and a key are required before constructing a provider; telemetry is off', async () => {
  let creates = 0, options; const fake = new FakeProvider();
  const session = new LiveSession({ makeProvider: async config => { creates++; options = config; return fake; }, emit: () => {} });
  assert.equal((await session.start({ apiKey: 'test-only' })).reason, 'consent_required');
  assert.equal((await session.start({ consent: true, apiKey: '' })).reason, 'key_required');
  assert.equal(creates, 0);
  assert.equal((await session.start({ consent: true, apiKey: 'test-only' })).ok, true);
  assert.equal(options.enableTelemetry, false); assert.equal(options.enableAccumulatedOutput, false);
  await session.stop(); assert.equal(fake.stopCount, 1);
});
test('stop clears samples and discards late SDK callbacks instead of reopening the scene', async () => {
  let clock = 1_796_900_000_000; const fake = new FakeProvider(), states = [];
  const session = new LiveSession({ makeProvider: async () => fake, emit: s => states.push(s), now: () => clock });
  await session.start({ consent: true, apiKey: 'test-only' }); fake.validation(0);
  for (let i = 0; i < 100; i++) { clock += 40; fake.metrics([{ timestamp: clock * 1000, value: Math.sin(i / 12), stable: true }]); }
  assert.equal(session.snapshot().phase, 'live');
  await session.stop(); const calls = states.length;
  fake.metrics([{ timestamp: (clock + 40) * 1000, value: 2, stable: true }]); fake.error(8);
  assert.equal(states.length, calls); assert.equal(session.signal.samples.length, 0);
  assert.equal(session.snapshot().sampleCount, 0); assert.equal(session.snapshot().mode, 'practice');
  assert.equal(fake.stopCount, 1);
  assert.ok(states.every(s => !JSON.stringify(s).includes('test-only')));
});
test('cancel while native creation is pending destroys the eventual provider without starting it', async () => {
  let resolveProvider; const fake = new FakeProvider();
  const session = new LiveSession({ makeProvider: () => new Promise(r => { resolveProvider = r; }), emit: () => {} });
  const pending = session.start({ consent: true, apiKey: 'test-only' });
  await Promise.resolve(); await session.stop(); resolveProvider(fake);
  assert.equal((await pending).reason, 'cancelled'); assert.equal(fake.startCount, 0); assert.equal(fake.stopCount, 1);
});
test('cancel during an asynchronous start stops again after it resolves', async () => {
  let resolveStart; const fake = new FakeProvider();
  fake.start = () => new Promise(r => { resolveStart = r; });
  const session = new LiveSession({ makeProvider: async () => fake, emit: () => {} });
  const pending = session.start({ consent: true, apiKey: 'test-only' });
  await Promise.resolve(); await Promise.resolve(); await session.stop(); resolveStart();
  assert.equal((await pending).reason, 'cancelled'); assert.equal(fake.stopCount, 2);
});
test('SDK errors and the two-minute limit stop the provider without exposing its message', async () => {
  let clock = 1000; const fake = new FakeProvider(), states = [];
  const session = new LiveSession({ makeProvider: async () => fake, emit: s => states.push(s), now: () => clock });
  await session.start({ consent: true, apiKey: 'test-only' }); fake.error(2, 'SECRET vendor message');
  await Promise.resolve();
  assert.equal(session.snapshot().phase, 'error'); assert.equal(fake.stopCount, 1);
  assert.ok(!JSON.stringify(states).includes('SECRET'));
  await session.start({ consent: true, apiKey: 'test-only' }); clock += 120001; session.tick();
  await Promise.resolve(); assert.equal(session.snapshot().mode, 'practice'); assert.equal(fake.stopCount, 2);
});
test('SDK adapter pins requested supported metrics, suppresses logging and never enables telemetry or insights', async () => {
  let instance, config; const callbacks = {};
  class SDK {
    constructor(options) { config = options; instance = this; }
    on(name, callback) { callbacks[name] = callback; }
    useCamera(selection, options) { this.camera = [selection, options]; }
    start() { this.started = true; }
    async stopAsync() { this.stopped = true; }
    async destroy() { this.destroyed = true; }
  }
  const fakeModule = { SmartSpectraSDK: SDK, MetricType: { CHEST_BREATHING: 1, BREATHING_RATE: 3 },
    CameraSelection: { default: 'test-camera' }, SmartSpectraLogLevel: { kNone: 4 } };
  const provider = await makePresageProvider({ apiKey: 'test-only', enableTelemetry: true }, {
    load: name => name.endsWith('/messages') ? { decodeMetrics: value => value } : fakeModule });
  assert.equal(config.enableTelemetry, false); assert.equal(config.enableAccumulatedOutput, false);
  assert.equal(config.logLevel, 4); assert.deepEqual(config.requestedMetrics, [1, 3]);
  let received; provider.onMetrics(samples => { received = samples; });
  callbacks.metrics({ breathing: { upperTrace: [{ value: .1, stable: true, timestamp: 123 }] }, SECRET: 'not-forwarded' });
  assert.equal(received.length, 1); assert.equal(received[0].value, .1);
  provider.start(); assert.equal(instance.started, true); assert.equal(instance.camera[0], 'test-camera');
  await provider.stop(); assert.equal(instance.stopped, true); assert.equal(instance.destroyed, true);
  received = null; callbacks.metrics({ breathing: { upperTrace: [{}] } }); assert.equal(received, null);
});
