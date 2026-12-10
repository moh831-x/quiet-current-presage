import test from 'node:test';
import assert from 'node:assert/strict';
import { SceneCapture } from '../ui/capture.mjs';

function harness({ constructorThrows = false, startThrows = false, stopThrows = false, deferredGate = false, deferredSave = false, saveRejects = false } = {}) {
  const events = [], messages = [], saved = [], cancelled = [];
  let timer, releaseGate, releaseSave, currentRecorder;
  const track = { stop: () => events.push('track-stopped') };
  class Recorder {
    static isTypeSupported() { return true; }
    constructor() { if (constructorThrows) throw new Error('synthetic-private-error'); currentRecorder = this; this.state = 'inactive'; }
    start() { if (startThrows) throw new Error('synthetic-private-error'); this.state = 'recording'; }
    stop() {
      if (stopThrows) throw new Error('synthetic-private-error');
      this.state = 'inactive'; this.ondataavailable({ data: new Blob(['offline-test-scene']) }); this.onstop();
    }
  }
  const capture = new SceneCapture({
    bridge: {
      beginRecording: () => deferredGate ? new Promise(resolve => { releaseGate = resolve; }) : Promise.resolve({ ok: true, id: 'synthetic-id' }),
      cancelRecording: async id => { cancelled.push(id); },
      saveVideo: async payload => {
        if (saveRejects) throw new Error('synthetic-private-error');
        saved.push(payload);
        return deferredSave ? new Promise(resolve => { releaseSave = resolve; }) : { ok: true, status: 'completed' };
      }
    },
    ready: () => true, captureStream: () => ({ getTracks: () => [track] }), MediaRecorder: Recorder,
    onBusy: value => events.push(`busy:${value}`), onRecording: value => events.push(`recording:${value}`),
    notify: value => messages.push(value), setTimer: fn => { timer = fn; return 1; }, clearTimer: () => {}
  });
  return { capture, events, messages, saved, cancelled, expire: () => timer(),
    gate: () => releaseGate({ ok: true, id: 'synthetic-id' }),
    finishSave: () => releaseSave({ ok: true, status: 'completed' }), recorder: () => currentRecorder };
}
const settle = async () => { await new Promise(resolve => setImmediate(resolve)); };

test('canvas capture exports measured-window ID and bytes after the timer, while remaining busy until export ends', async () => {
  const h = harness({ deferredSave: true }); await h.capture.start(); h.expire(); await settle();
  assert.equal(h.saved.length, 1); assert.equal(h.saved[0].id, 'synthetic-id');
  assert.equal(h.saved[0].reason, 'duration'); assert.ok(h.saved[0].bytes instanceof Uint8Array);
  assert.ok(h.capture.active); assert.equal(h.events.includes('busy:false'), false);
  await h.capture.start(); assert.equal(h.saved.length, 1);
  h.finishSave(); await settle();
  assert.ok(h.events.indexOf('track-stopped') < h.events.lastIndexOf('busy:false'));
  assert.equal(h.capture.active, null);
});

test('an interruption while the gate is pending cancels without allocating a recorder', async () => {
  const h = harness({ deferredGate: true }); const pending = h.capture.start();
  h.capture.interrupt(); h.gate(); await pending;
  assert.equal(h.recorder(), undefined); assert.deepEqual(h.cancelled, ['synthetic-id']);
  assert.equal(h.saved.length, 0); assert.equal(h.capture.active, null);
});

test('constructor/start/stop and export failures release tracks and allow a new attempt without logging raw errors', async () => {
  for (const options of [{ constructorThrows: true }, { startThrows: true }, { stopThrows: true }, { saveRejects: true }]) {
    const h = harness(options); await h.capture.start();
    if (h.capture.active) h.capture.interrupt();
    await settle();
    assert.ok(h.events.includes('track-stopped')); assert.equal(h.capture.active, null);
    assert.deepEqual(h.cancelled, ['synthetic-id']);
    assert.equal(h.messages.join(' ').includes('synthetic-private-error'), false);
  }
});

test('recorder error discards the clip and cannot export it as completed', async () => {
  const h = harness(); await h.capture.start(); h.recorder().onerror(); await settle();
  assert.equal(h.saved.length, 0); assert.deepEqual(h.cancelled, ['synthetic-id']);
  assert.equal(h.capture.active, null);
});
