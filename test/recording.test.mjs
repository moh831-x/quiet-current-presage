import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { RecordingWindow } from '../src/recording.mjs';
import { writeRecordingBundle, videoDigest } from '../desktop/export.mjs';
import { checkDemo } from '../src/demo-check.mjs';

const live = count => ({ mode: 'live', phase: 'live', sampleCount: count,
  value: .123456, secret: 'synthetic-payload-must-not-be-retained' });
function recording() {
  let clock = 1000;
  const window = new RecordingWindow({ now: () => clock });
  return { window, advance: ms => { clock += ms; } };
}

test('recording requires live input, measures counts/time, and labels fake runs as tests', () => {
  const { window, advance } = recording();
  assert.equal(window.begin('test-id', { mode: 'practice', sampleCount: 12 }).ok, false);
  assert.equal(window.begin('test-id', { ...live(100), phase: 'stale' }).ok, false);
  assert.equal(window.begin('test-id', live(100)).ok, true);
  assert.equal(window.begin('second-id', live(100)).ok, false);
  assert.equal(window.finish('wrong-id', 'duration'), null);
  for (let i = 1; i <= 60; i++) { advance(500); window.observe(live(100 + i * 10)); }
  const summary = window.finish('test-id', 'duration');
  assert.equal(summary.observedWindowMs, 30_000); assert.equal(summary.liveMs, 30_000);
  assert.equal(summary.heldMs, 0); assert.equal(summary.acceptedSamples, 600);
  assert.equal(summary.status, 'completed'); assert.equal(summary.source, 'offline-test');
  assert.equal(summary.reviewStatus, 'pending');
  assert.equal(checkDemo(summary, Buffer.from('synthetic non-video bytes')), 'offline-test-not-evidence');
  for (const excluded of ['value', 'secret', 'timestamp', 'apiKey', 'synthetic-payload', '.123456']) {
    assert.equal(JSON.stringify(summary).includes(excluded), false);
  }
  assert.equal(window.finish('test-id', 'duration'), null);
});

test('unstable input, counter reset, early stop and stalled app each prevent completed status', () => {
  for (const endState of [{ ...live(110), phase: 'unstable' }, { mode: 'practice', sampleCount: 0 }, live(5)]) {
    const { window, advance } = recording();
    window.begin('test-id', live(100)); advance(500);
    assert.equal(window.observe(endState), true);
    // Fresh samples cannot erase an earlier interruption.
    for (let i = 0; i < 60; i++) { advance(500); window.observe(live(120 + i)); }
    assert.equal(window.finish('test-id', 'duration').status, 'interrupted');
  }
  const early = recording(); early.window.begin('early', live(0)); early.advance(500); early.window.observe(live(2));
  assert.equal(early.window.finish('early', 'duration').status, 'interrupted');
  const stalled = recording(); stalled.window.begin('stalled', live(0)); stalled.advance(31_000);
  stalled.window.observe(live(100)); const result = stalled.window.finish('stalled', 'duration');
  assert.equal(result.status, 'interrupted'); assert.equal(result.heldMs, 29_200);
});

test('a recording with no newly accepted samples or an error is not complete', () => {
  for (const reason of ['duration', 'recording_error', 'cancelled', 'untrusted reason']) {
    const { window, advance } = recording(); window.begin('test-id', live(100));
    for (let i = 0; i < 60; i++) { advance(500); window.observe(live(100)); }
    const result = window.finish('test-id', reason);
    assert.equal(result.status, 'interrupted'); assert.equal(result.acceptedSamples, 0);
    assert.equal(JSON.stringify(result).includes('untrusted'), false);
  }
});

test('export binds a private video/summary pair and refuses to overwrite existing data', async () => {
  const temporary = await mkdtemp(join(tmpdir(), 'quiet-current-test-'));
  try {
    const directory = join(temporary, 'recording');
    const bytes = Buffer.from('offline test fixture, not a camera video');
    const summary = { schemaVersion: 1, source: 'offline-test', recordingId: 'synthetic-id' };
    await writeRecordingBundle(directory, bytes, summary);
    assert.deepEqual(await readFile(join(directory, 'scene.webm')), bytes);
    const receipt = JSON.parse(await readFile(join(directory, 'summary.json'), 'utf8'));
    assert.equal(receipt.videoBytes, bytes.length); assert.equal(receipt.videoSha256, videoDigest(bytes));
    if (process.platform !== 'win32') {
      assert.equal((await stat(directory)).mode & 0o777, 0o700);
      assert.equal((await stat(join(directory, 'scene.webm'))).mode & 0o777, 0o600);
      assert.equal((await stat(join(directory, 'summary.json'))).mode & 0o777, 0o600);
    }
    await writeFile(join(directory, 'user-note.txt'), 'keep this');
    await assert.rejects(writeRecordingBundle(directory, Buffer.from('replacement'), summary), { code: 'EEXIST' });
    assert.equal(await readFile(join(directory, 'user-note.txt'), 'utf8'), 'keep this');
    assert.deepEqual(await readFile(join(directory, 'scene.webm')), bytes);
  } finally { await rm(temporary, { recursive: true, force: true }); }
});

test('demo checker catches truncation, interruption and tests without claiming camera proof', () => {
  const video = Buffer.from('synthetic integrity fixture, not genuine evidence');
  const metadata = { schemaVersion: 1, kind: 'quiet-current-scene-recording', source: 'smartspectra-sdk',
    status: 'completed', endReason: 'duration', observedWindowMs: 30_100, liveMs: 30_100, heldMs: 0,
    acceptedSamples: 100, telemetryEnabled: false, cameraImagesIncluded: false, audioIncluded: false,
    videoBytes: video.length, videoSha256: videoDigest(video) };
  // This deliberately fabricated fixture can pass integrity. Human review is still mandatory.
  assert.equal(checkDemo(metadata, video), 'integrity-passed-review-pending');
  assert.equal(checkDemo({ ...metadata, source: 'offline-test' }, video), 'offline-test-not-evidence');
  assert.equal(checkDemo({ ...metadata, heldMs: 1 }, video), 'live-recording-incomplete');
  assert.equal(checkDemo({ ...metadata, audioIncluded: true }, video), 'unexpected-capture-settings');
  assert.equal(checkDemo(metadata, video.subarray(1)), 'video-integrity-failed');
});
