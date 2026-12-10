import { videoDigest } from '../desktop/export.mjs';

// An integrity/readiness check, not proof of a camera session or video review.
export function checkDemo(summary, video) {
  if (summary?.schemaVersion !== 1 || summary.kind !== 'quiet-current-scene-recording') return 'invalid-summary';
  if (summary.source !== 'smartspectra-sdk') return 'offline-test-not-evidence';
  if (summary.status !== 'completed' || summary.endReason !== 'duration'
      || !Number.isSafeInteger(summary.observedWindowMs) || summary.observedWindowMs < 30_000
      || !Number.isSafeInteger(summary.liveMs) || summary.liveMs < 30_000 || summary.heldMs !== 0
      || !Number.isSafeInteger(summary.acceptedSamples) || summary.acceptedSamples < 1) return 'live-recording-incomplete';
  if (summary.telemetryEnabled !== false || summary.cameraImagesIncluded !== false || summary.audioIncluded !== false) return 'unexpected-capture-settings';
  if (!video?.byteLength || video.byteLength > 40_000_000 || summary.videoBytes !== video.byteLength
      || videoDigest(video) !== summary.videoSha256) return 'video-integrity-failed';
  return 'integrity-passed-review-pending';
}
