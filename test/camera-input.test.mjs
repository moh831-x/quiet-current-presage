import test from 'node:test';
import assert from 'node:assert/strict';
import { CameraClock, CameraInput, cameraFailure, makePixelReader } from '../ui/camera-input.mjs';
import { CaptureLease } from '../src/capture-lease.mjs';
import { permitsCamera, validCameraFrame } from '../src/frame.mjs';

const tick = () => new Promise(resolve => setImmediate(resolve));
function fakeSource({ deferred = false, valid = true, accepts = true, deferredFrame = false } = {}) {
  const track = { readyState: 'live', stop() { this.readyState = 'ended'; } };
  const stream = { getTracks: () => [track], getVideoTracks: () => [track], getAudioTracks: () => [] };
  let resolveStream, resolveRead, resolveSubmission, requests = 0, reads = 0, options;
  const frames = [], failures = [], statuses = [];
  const camera = new CameraInput({
    validate: async () => valid,
    getStream: request => { requests++; options = request; return deferred ? new Promise(resolve => { resolveStream = resolve; }) : Promise.resolve(stream); },
    makeReader: () => ({ read: () => { reads++; return new Promise(resolve => { resolveRead = resolve; }); }, cancel: async () => { resolveRead?.({ done: true }); } }),
    readPixels: () => ({ width: 2, height: 2, bytes: new Uint8Array(16) }), now: () => 1_796_900_000_000,
    sendFrame: async (lease, frame) => { frames.push({ lease, frame }); return deferredFrame ? new Promise(resolve => { resolveSubmission = resolve; }) : accepts; },
    reportFailure: async (lease, reason) => { failures.push({ lease, reason }); }, onStatus: value => statuses.push(value)
  });
  return { camera, track, frames, failures, statuses, get requests() { return requests; }, get options() { return options; }, get reads() { return reads; },
    grant: () => resolveStream(stream), deliver: frame => resolveRead({ done: false, value: frame }), acceptFrame: () => resolveSubmission(accepts) };
}

test('camera timestamps anchor once, preserve gaps, discard a repeated source time and reject invalid/reversed time', () => {
  const clock = new CameraClock(); const epoch = 1_796_900_000_000;
  assert.equal(clock.next(20, epoch), epoch * 1000);
  assert.equal(clock.next(33_353, epoch - 5000), epoch * 1000 + 33_333);
  assert.equal(clock.next(3_033_353, epoch), epoch * 1000 + 3_033_333);
  assert.equal(clock.next(3_033_353), null); assert.throws(() => clock.next(10));
  assert.throws(() => clock.next(undefined)); assert.throws(() => clock.next(-1));
});

test('an invalid or retired lease cannot open a browser camera', async () => {
  const h = fakeSource({ valid: false }); assert.equal(await h.camera.start('synthetic-lease'), false);
  assert.equal(h.requests, 0);
  const retired = fakeSource(); await retired.camera.stop('retired');
  assert.equal(await retired.camera.start('retired'), false); assert.equal(retired.requests, 0);
});

test('stop during a pending permission request closes a late stream before acknowledging release', async () => {
  const h = fakeSource({ deferred: true }); const opening = h.camera.start('synthetic-lease'); await tick();
  let acknowledged = false; const stopping = h.camera.stop('synthetic-lease').then(value => { acknowledged = true; return value; });
  await tick(); assert.equal(acknowledged, false);
  h.grant(); assert.equal(await opening, false);
  assert.deepEqual(await stopping, { released: true, tracksStopped: 1 });
  assert.equal(h.track.readyState, 'ended'); assert.equal(h.frames.length, 0);
});

test('offline camera input uses video only and retains a frame until its sole in-flight submission returns', async () => {
  const h = fakeSource({ deferredFrame: true }); await h.camera.start('synthetic-lease');
  let closed = 0; h.deliver({ timestamp: 100, close: () => { closed++; } }); await tick();
  assert.equal(h.options.audio, false); assert.equal(h.frames.length, 1); assert.equal(closed, 0);
  assert.equal(h.reads, 1); h.acceptFrame(); await tick(); assert.equal(h.reads, 2); assert.equal(closed, 1);
  assert.equal(h.frames[0].frame.timestampUs, 1_796_900_000_000_000);
  assert.ok(validCameraFrame(h.frames[0].frame));
  await h.camera.stop('synthetic-lease'); assert.equal(h.track.readyState, 'ended');
  assert.ok(h.statuses.every(value => Object.keys(value).every(key => ['phase', 'framesRead', 'framesSkipped'].includes(key))));
});

test('offline frame pump discards bounded duplicate timestamps without retiming or submitting them, then stops persistent repeats', async () => {
  const h = fakeSource(); await h.camera.start('synthetic-lease');
  let closed = 0;
  const deliver = async timestamp => { h.deliver({ timestamp, close: () => { closed++; } }); await tick(); };
  await deliver(100);
  for (let i = 0; i < 3; i++) await deliver(100);
  assert.equal(h.frames.length, 1); assert.equal(h.camera.framesSkipped, 3); assert.equal(closed, 4);
  assert.equal(h.failures.length, 0); assert.equal(h.track.readyState, 'live');
  await deliver(3_000_100);
  assert.equal(h.frames.length, 2);
  assert.equal(h.frames[1].frame.timestampUs - h.frames[0].frame.timestampUs, 3_000_000);
  for (let i = 0; i < 4; i++) await deliver(3_000_100);
  assert.equal(h.frames.length, 2); assert.equal(closed, 9); assert.equal(h.camera.framesRead, 9);
  assert.equal(h.camera.framesSkipped, 6); assert.equal(h.failures[0].reason, 'camera_clock');
  assert.equal(h.track.readyState, 'ended'); await h.camera.stop('synthetic-lease');
});

test('offscreen pixel extraction creates bounded Uint8Array RGBA data compatible with main IPC validation', () => {
  let canvas, cleared = 0;
  const read = makePixelReader((width, height) => {
    canvas = { width, height, getContext: () => ({ drawImage() {}, clearRect() { cleared++; },
      getImageData: () => ({ data: new Uint8ClampedArray(canvas.width * canvas.height * 4) }) }) };
    return canvas;
  });
  const frame = read({ codedWidth: 2560, codedHeight: 1440 });
  assert.equal(frame.width, 1280); assert.equal(frame.height, 720); assert.ok(frame.bytes instanceof Uint8Array);
  assert.equal(validCameraFrame({ ...frame, timestampUs: 1234 }), true);
  assert.equal(cleared, 1); read.clear(); assert.equal(canvas.width, 0); assert.equal(canvas.height, 0);
});

test('frame rejection releases local capture and reports a bounded reason instead of raw pixels/errors', async () => {
  const h = fakeSource({ accepts: false }); await h.camera.start('synthetic-lease');
  h.deliver({ timestamp: 100, close: () => {} }); await tick();
  assert.equal(h.track.readyState, 'ended'); assert.equal(h.failures[0].reason, 'camera_delivery');
  await h.camera.stop('synthetic-lease');
  assert.equal(cameraFailure({ name: 'NotAllowedError', message: 'SECRET' }), 'camera_denied');
  assert.equal(cameraFailure(new Error('SECRET')), 'camera_failed');
});

test('camera permission is restricted to an issued lease, bundled main frame and video only', () => {
  const base = { ownPage: true, activeLease: true, permission: 'media', mainFrame: true, mediaType: 'video' };
  assert.equal(permitsCamera(base), true);
  for (const changed of [{ ownPage: false }, { activeLease: false }, { mainFrame: false }, { mediaType: 'audio' },
    { permission: 'display-capture' }, { mediaTypes: ['video', 'audio'] }, { mediaTypes: [] }]) {
    assert.equal(permitsCamera({ ...base, ...changed }), false);
  }
  assert.equal(permitsCamera({ ...base, mediaTypes: ['video'] }), true);
  assert.equal(validCameraFrame({ width: 1281, height: 1, bytes: new Uint8Array(4), timestampUs: 1 }), false);
  assert.equal(validCameraFrame({ width: 2, height: 2, bytes: new Uint8Array(4), timestampUs: 1 }), false);
});

test('capture stop lease waits for explicit release, is idempotent, and closes a nonresponsive host', async () => {
  let requests = 0, failures = 0, expire;
  const lease = new CaptureLease({ id: 'synthetic-lease', requestStop: () => { requests++; },
    onUnresponsive: () => { failures++; }, setTimer: callback => { expire = callback; return 1; }, clearTimer: () => {} });
  assert.equal(lease.acknowledge({ released: true, tracksStopped: 1 }), false);
  lease.issue(); const stopping = lease.stop(); assert.equal(lease.stop(), stopping); assert.equal(requests, 1);
  lease.acknowledge({ released: true, tracksStopped: 1 }); assert.equal(await stopping, true); assert.equal(failures, 0);
  const timed = new CaptureLease({ id: 'timeout', requestStop: () => {}, onUnresponsive: () => { failures++; },
    setTimer: callback => { expire = callback; return 1; }, clearTimer: () => {} });
  timed.issue(); const waiting = timed.stop(); expire(); assert.equal(await waiting, false); assert.equal(failures, 1);
  assert.equal(timed.acknowledge({ released: true, tracksStopped: 1 }), false);
});

test('a cancelled unissued capture lease needs no renderer and cannot subsequently authorize capture', async () => {
  let requests = 0;
  const lease = new CaptureLease({ id: 'never-issued', requestStop: () => { requests++; }, onUnresponsive() {} });
  assert.equal(await lease.stop(), true); assert.equal(requests, 0); assert.equal(lease.issue(), false);
});
