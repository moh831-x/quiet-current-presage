// Artistic normalization only. No breathing rate, health score or diagnosis.
export class SignalWindow {
  constructor({ staleMs = 1800, calibrationMs = 2500, maxSamples = 600 } = {}) {
    this.staleMs = staleMs;
    this.calibrationMs = calibrationMs;
    this.maxSamples = maxSamples;
    this.reset();
  }
  reset() {
    this.samples = [];
    this.lastTimestamp = 0;
    this.lastAccepted = null;
    this.accepted = 0;
    this.value = 0.5;
    this.validation = null;
    this.state = 'waiting';
  }
  validate(code) {
    this.validation = Number.isInteger(code) ? code : -1;
    if (this.validation !== 0) this.state = 'paused';
  }
  observe(sample, nowMs) {
    if (this.validation !== 0) return false;
    if (sample?.stable !== true) { this.state = 'unstable'; return false; }
    const timestamp = Number(sample?.timestamp);
    const value = sample?.value;
    if (sample?.stable !== true || !Number.isFinite(value) || !Number.isSafeInteger(timestamp)
        || timestamp <= this.lastTimestamp || timestamp < (nowMs - this.staleMs) * 1000
        || timestamp > (nowMs + 2000) * 1000) return false;
    this.lastTimestamp = timestamp;
    this.lastAccepted = timestamp / 1000;
    this.accepted += 1;
    this.samples.push({ value, timestamp });
    const cutoff = timestamp - 20_000_000;
    this.samples = this.samples.filter(row => row.timestamp >= cutoff).slice(-this.maxSamples);
    const elapsed = (timestamp - this.samples[0].timestamp) / 1000;
    const values = this.samples.map(row => row.value);
    const low = Math.min(...values), high = Math.max(...values);
    if (this.samples.length < 20 || elapsed < this.calibrationMs || high - low < 1e-9) {
      this.state = 'calibrating';
      return true;
    }
    const normalized = Math.max(0, Math.min(1, (value - low) / (high - low)));
    this.value += (normalized - this.value) * 0.2;
    this.state = 'live';
    return true;
  }
  snapshot(nowMs) {
    let phase = this.state;
    if (this.validation !== 0) phase = 'paused';
    else if (this.lastAccepted === null) phase = 'waiting';
    else if (nowMs - this.lastAccepted > this.staleMs) phase = 'stale';
    return { phase, value: this.value, sampleCount: this.accepted, validationCode: this.validation };
  }
}

export const VALIDATION = Object.freeze({
  0: 'Camera conditions accepted', 1: 'Bring one person into view', 2: 'More than one person — scene paused',
  3: 'Center yourself in the camera', 4: 'Adjust your distance from the camera',
  5: 'Camera view is too dark · add light in front of you', 6: 'Reduce bright light on your face', 7: 'Include your shoulders and chest',
  10: 'The camera is adjusting', 11: 'Camera frame rate is too low', 12: 'Movement detected — scene paused',
  13: 'Move a little farther from the camera', 14: 'Move a little closer to the camera',
  15: 'Lower the camera framing', 16: 'Raise the camera framing', 17: 'Face the camera'
});

export function displayState(snapshot) {
  if (snapshot.stopState === 'unconfirmed') return 'Camera shutdown could not be confirmed · close the app and check its camera indicator';
  if (snapshot.stopState === 'stopping') return 'Stopping the SDK · measurements cleared';
  if (snapshot.errorReason === 'startup_timeout') return `No SDK validation or decoded trace packets within ${Math.round((snapshot.startupTimeoutMs ?? 45_000) / 1000)} seconds · session stopped`;
  const captureErrors = {
    camera_denied: 'Camera access was denied · session stopped',
    camera_missing: 'No browser camera was found · session stopped',
    camera_busy: 'The browser could not open the camera · check other apps and permissions',
    camera_constraints: 'The camera could not supply the requested video format',
    camera_clock: 'Camera timestamps are invalid or not increasing · session stopped',
    camera_failed: 'Browser camera capture failed · session stopped',
    camera_ended: 'The camera track ended · session stopped',
    camera_delivery: 'Camera frame delivery failed · session stopped'
  };
  if (captureErrors[snapshot.errorReason] && !snapshot.errorCode) return captureErrors[snapshot.errorReason];
  if (snapshot.phase === 'error') return ({
    2: 'Presage authentication failed · check your developer key',
    3: 'SDK configuration was rejected · check the pinned setup',
    4: 'No SDK credits available · practice is still available',
    5: 'SDK network connection failed · session stopped',
    7: 'The camera is unavailable · check permission and other apps',
    13: 'Your SDK plan does not allow this metric · practice is available'
  })[snapshot.errorCode] || 'The SDK session stopped · check the setup instructions';
  if (snapshot.mode === 'practice') return 'Practice controls · camera off';
  if (snapshot.phase === 'starting') return 'Opening the camera';
  if (snapshot.phase === 'stopped') return 'Camera off · session cleared';
  if (snapshot.phase === 'live') return 'Live chest trace · scene responding';
  if (snapshot.phase === 'stale') return 'Signal stopped arriving · scene held';
  if (snapshot.phase === 'unstable') return 'SDK measurements are not stable · scene held';
  if (snapshot.validationCode !== 0) return VALIDATION[snapshot.validationCode] || 'Waiting for accepted camera conditions';
  if (snapshot.phase === 'calibrating') return 'Gathering a movement range · breathe normally';
  return 'Waiting for stable SDK measurements';
}
