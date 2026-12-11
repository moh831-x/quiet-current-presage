import test from 'node:test';
import assert from 'node:assert/strict';
import { LiveSession } from '../src/session.mjs';
import { makePresageProvider } from '../desktop/presage.mjs';

class FakeProvider {
  stopCount = 0; startCount = 0;
  onValidation(f) { this.validation = f; }
  onMetrics(f) { this.metrics = f; }
  onError(f) { this.error = f; }
  onProcessing(f) { this.processing = f; }
  onFrame(f) { this.frame = f; }
  async start() { this.startCount++; }
  async stop() { this.stopCount++; }
}
test('consent and a key are required before constructing a provider; telemetry is off', async () => {
  let creates = 0, options; const fake = new FakeProvider();
  const session = new LiveSession({ makeProvider: async config => { creates++; options = config; return fake; }, emit: () => {} });
  assert.equal(session.snapshot().diagnostics.attempted, false);
  assert.equal((await session.start({ apiKey: 'test-only' })).reason, 'consent_required');
  assert.equal((await session.start({ consent: true, apiKey: '' })).reason, 'key_required');
  assert.equal(creates, 0);
  assert.equal((await session.start({ consent: true, apiKey: 'test-only' })).ok, true);
  assert.equal(session.snapshot().diagnostics.attempted, true);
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
  fake.processing(3); fake.frame(true);
  assert.equal(states.length, calls); assert.equal(session.signal.samples.length, 0);
  assert.equal(session.snapshot().sampleCount, 0); assert.equal(session.snapshot().mode, 'practice');
  assert.equal(fake.stopCount, 1);
  assert.ok(states.every(s => !JSON.stringify(s).includes('test-only')));
});
test('cancel while native creation is pending destroys the eventual provider without starting it', async () => {
  let resolveProvider, enteredFactory; const fake = new FakeProvider();
  const creating = new Promise(resolve => { enteredFactory = resolve; });
  const session = new LiveSession({ makeProvider: () => { enteredFactory(); return new Promise(r => { resolveProvider = r; }); }, emit: () => {} });
  const pending = session.start({ consent: true, apiKey: 'test-only' });
  await creating; await session.stop(); resolveProvider(fake);
  assert.equal((await pending).reason, 'cancelled'); assert.equal(fake.startCount, 0); assert.equal(fake.stopCount, 1);
});
test('cancel during an asynchronous start stops again after it resolves', async () => {
  let resolveStart, enteredStart; const fake = new FakeProvider();
  const starting = new Promise(resolve => { enteredStart = resolve; });
  fake.start = () => { enteredStart(); return new Promise(r => { resolveStart = r; }); };
  const session = new LiveSession({ makeProvider: async () => fake, emit: () => {} });
  const pending = session.start({ consent: true, apiKey: 'test-only' });
  await starting; await session.stop(); resolveStart();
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
    useCustomInput(transform) { this.transform = transform; }
    sendFrame(...args) { this.frame = args; return true; }
    start() { this.started = true; }
    async stopAsync() { this.stopped = true; }
    async destroy() { this.destroyed = true; }
  }
  const fakeModule = { SmartSpectraSDK: SDK, MetricType: { CHEST_BREATHING: 1, BREATHING_RATE: 3 },
    FrameTransform: { kNone: 0 }, PixelFormat: { kRGBA: 1 }, SmartSpectraLogLevel: { kNone: 4 } };
  const provider = await makePresageProvider({ apiKey: 'test-only', enableTelemetry: true }, {
    load: name => name.endsWith('/messages') ? { decodeMetrics: value => value } : fakeModule });
  assert.equal(config.enableTelemetry, false); assert.equal(config.enableAccumulatedOutput, false);
  assert.equal(config.logLevel, 4); assert.deepEqual(config.requestedMetrics, [1, 3]);
  let received; provider.onMetrics(samples => { received = samples; });
  let processing, frame; provider.onProcessing(value => { processing = value; }); provider.onFrame(value => { frame = value; });
  callbacks.processingStatus(3, 'synthetic-private-hint'); assert.equal(processing, 3);
  callbacks.processingStatus('synthetic-private-message'); assert.equal(processing, -1);
  callbacks.frameSentThrough(true, 123); assert.equal(frame, true);
  callbacks.metrics({ breathing: { upperTrace: [{ value: .1, stable: true, timestamp: 123 }] }, SECRET: 'not-forwarded' });
  assert.equal(received.length, 1); assert.equal(received[0].value, .1);
  provider.start(); assert.equal(instance.started, true); assert.equal(instance.transform, 0);
  const frameData = { bytes: new Uint8Array(16), width: 2, height: 2, timestampUs: 1234 };
  assert.equal(provider.sendFrame(frameData), true);
  assert.deepEqual(instance.frame.slice(1), [2, 2, 8, 1, 1234]);
  const lastFrame = instance.frame;
  assert.equal(provider.sendFrame({ ...frameData, width: 9000 }), false); assert.equal(instance.frame, lastFrame);
  await provider.stop(); assert.equal(instance.stopped, true); assert.equal(instance.destroyed, true);
  received = null; callbacks.metrics({ breathing: { upperTrace: [{}] } }); assert.equal(received, null);
  callbacks.processingStatus(3); assert.equal(processing, -1);
});

test('a silent native startup stops after 45 seconds even if it reported Running', async () => {
  let clock = 1000; const fake = new FakeProvider(), states = [];
  const session = new LiveSession({ makeProvider: async () => fake, emit: state => states.push(state), now: () => clock });
  await session.start({ consent: true, apiKey: 'test-only' });
  fake.processing(3, 'private hint'); fake.frame(false, 'private timestamp');
  clock += 44_999; session.tick(); assert.equal(session.snapshot().mode, 'live');
  clock++; session.tick(); await session.teardown; await Promise.resolve();
  const snapshot = session.snapshot();
  assert.equal(snapshot.mode, 'practice'); assert.equal(snapshot.errorReason, 'startup_timeout');
  assert.equal(snapshot.stopState, 'released'); assert.equal(fake.stopCount, 1);
  assert.equal(snapshot.diagnostics.processingStatus, 3); assert.equal(snapshot.diagnostics.frameCallbacks, 1);
  assert.equal(snapshot.diagnostics.validationEvents, 0); assert.equal(snapshot.diagnostics.metricsPackets, 0);
  assert.ok(snapshot.message.includes('45 seconds'));
  assert.ok(!JSON.stringify(states).includes('private'));
});

test('real validation/trace callbacks satisfy startup watchdog without inventing accepted samples', async () => {
  let clock = 1000; const fake = new FakeProvider();
  const session = new LiveSession({ makeProvider: async () => fake, emit: () => {}, now: () => clock });
  await session.start({ consent: true, apiKey: 'test-only' }); fake.validation(1); fake.metrics([]);
  clock += 46_000; session.tick();
  assert.equal(session.snapshot().mode, 'live'); assert.equal(session.snapshot().sampleCount, 0);
  assert.equal(session.snapshot().diagnostics.validationEvents, 1);
  assert.equal(session.snapshot().diagnostics.metricsPackets, 1);
  await session.stop();
});

test('a replacement session waits for native teardown and Stop can cancel it while waiting', async () => {
  let releaseStop, enteredStop, creates = 0; const fake = new FakeProvider();
  const stopping = new Promise(resolve => { enteredStop = resolve; });
  fake.stop = () => { fake.stopCount++; enteredStop(); return new Promise(resolve => { releaseStop = resolve; }); };
  const session = new LiveSession({ makeProvider: async () => { creates++; return fake; }, emit: () => {} });
  await session.start({ consent: true, apiKey: 'test-only' });
  const stopped = session.stop(); await stopping;
  assert.equal(session.snapshot().stopState, 'stopping');
  const pending = session.start({ consent: true, apiKey: 'test-only' });
  await Promise.resolve(); assert.equal(creates, 1);
  const cancelled = session.stop(); releaseStop(); await stopped; await cancelled;
  assert.equal((await pending).reason, 'cancelled'); assert.equal(creates, 1);
  assert.equal(session.snapshot().stopState, 'released');
});

test('shutdown failure stays unconfirmed and blocks another provider rather than claiming Camera off', async () => {
  const fake = new FakeProvider(); let creates = 0;
  fake.stop = async () => { throw new Error('synthetic-private-shutdown-error'); };
  const session = new LiveSession({ makeProvider: async () => { creates++; return fake; }, emit: () => {} });
  await session.start({ consent: true, apiKey: 'test-only' }); await session.stop();
  assert.equal(session.snapshot().stopState, 'unconfirmed');
  assert.ok(session.snapshot().message.includes('could not be confirmed'));
  assert.equal((await session.start({ consent: true, apiKey: 'test-only' })).reason, 'stop_unconfirmed');
  assert.equal(creates, 1); assert.ok(!JSON.stringify(session.snapshot()).includes('private-shutdown-error'));
});

test('a late frame acknowledgement cannot count toward a stopped or replacement session', async () => {
  const fake = new FakeProvider(); let resolveFrame;
  fake.sendFrame = () => new Promise(resolve => { resolveFrame = resolve; });
  const session = new LiveSession({ makeProvider: async () => fake, emit: () => {} });
  await session.start({ consent: true, apiKey: 'test-only' });
  const sending = session.sendFrame({ synthetic: true });
  await session.stop();
  await session.start({ consent: true, apiKey: 'test-only' });
  resolveFrame(true);
  assert.equal(await sending, false);
  assert.equal(session.snapshot().diagnostics.framesSubmitted, 0);
  await session.stop();
});

test('frame delivery failure returns before teardown waits for the renderer acknowledgement', async () => {
  const fake = new FakeProvider(); let releaseCapture;
  fake.sendFrame = () => { throw new Error('synthetic-private-frame-error'); };
  fake.stop = () => new Promise(resolve => { releaseCapture = resolve; });
  const session = new LiveSession({ makeProvider: async () => fake, emit: () => {} });
  await session.start({ consent: true, apiKey: 'test-only' });
  assert.equal(await session.sendFrame({ synthetic: true }), false);
  assert.equal(session.snapshot().stopState, 'stopping');
  assert.equal(session.snapshot().errorReason, 'camera_delivery');
  assert.ok(!JSON.stringify(session.snapshot()).includes('private-frame-error'));
  releaseCapture(); await session.teardown; await Promise.resolve();
  assert.equal(session.snapshot().stopState, 'released');
});
