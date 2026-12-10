import test from 'node:test';
import assert from 'node:assert/strict';
import { SignalWindow, displayState } from '../src/signal.mjs';

const base = 1_796_900_000_000;
function feed(signal, count = 100) {
  for (let i = 0; i < count; i++) {
    const now = base + i * 40;
    signal.observe({ value: Math.sin(i / 12), stable: true, timestamp: now * 1000 }, now);
  }
}
test('realistic stable samples calibrate a bounded artistic control and become stale without fabricated motion', () => {
  const signal = new SignalWindow(); signal.validate(0); feed(signal);
  const live = signal.snapshot(base + 99 * 40);
  assert.equal(live.phase, 'live'); assert.equal(live.sampleCount, 100);
  assert.ok(live.value >= 0 && live.value <= 1);
  const stale = signal.snapshot(base + 8000);
  assert.equal(stale.phase, 'stale'); assert.equal(stale.value, live.value);
  signal.observe({ value: 10, stable: false, timestamp: (base + 4000) * 1000 }, base + 4000);
  assert.equal(signal.snapshot(base + 4000).phase, 'unstable');
});
test('unaccepted camera conditions and unstable, invalid, stale, future or reordered measurements cannot drive the scene', () => {
  const signal = new SignalWindow();
  const sample = { value: 1, stable: true, timestamp: base * 1000 };
  assert.equal(signal.observe(sample, base), false);
  signal.validate(0);
  for (const change of [{ stable: false }, { value: NaN }, { value: Infinity },
    { value: '1' }, { timestamp: (base - 5000) * 1000 }, { timestamp: (base + 5000) * 1000 }, { timestamp: 1.2 }]) {
    assert.equal(signal.observe({ ...sample, ...change }, base), false);
  }
  assert.equal(signal.observe(sample, base), true);
  assert.equal(signal.observe(sample, base), false);
  signal.validate(12);
  assert.equal(signal.observe({ ...sample, timestamp: (base + 1) * 1000 }, base + 1), false);
  assert.equal(signal.snapshot(base + 1).phase, 'paused');
});
test('flat input does not masquerade as an active breathing control; retention and reset are bounded', () => {
  const signal = new SignalWindow({ maxSamples: 50 }); signal.validate(0);
  for (let i = 0; i < 1000; i++) {
    const now = base + i * 40;
    signal.observe({ value: 10, stable: true, timestamp: now * 1000 }, now);
  }
  assert.equal(signal.snapshot(base + 39_960).phase, 'calibrating');
  assert.ok(signal.samples.length <= 50);
  signal.reset(); assert.equal(signal.samples.length, 0); assert.equal(signal.accepted, 0);
  assert.equal(signal.lastTimestamp, 0);
});
test('display status distinguishes a failed session from practice', () => {
  assert.match(displayState({ mode: 'practice', phase: 'error' }), /stopped/);
  assert.match(displayState({ mode: 'practice', phase: 'stopped' }), /Practice/);
});
