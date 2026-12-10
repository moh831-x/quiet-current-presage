// Counts, elapsed time and status only. Never retain signal values or SDK packets.
const ready = state => state?.mode === 'live' && state.phase === 'live'
  && Number.isSafeInteger(state.sampleCount) && state.sampleCount >= 0;

export class RecordingWindow {
  constructor({ now = () => performance.now(), source = 'offline-test', targetMs = 30_000 } = {}) {
    this.now = now;
    this.source = source;
    this.targetMs = targetMs;
    this.active = null;
  }
  begin(id, state) {
    if (this.active || !ready(state)) return { ok: false, reason: 'signal_required' };
    const time = this.now();
    this.active = { id, started: time, last: time,
      lastSamples: state.sampleCount, acceptedSamples: 0, liveMs: 0, heldMs: 0,
      lastReady: true, interrupted: false, observations: 1 };
    return { ok: true, id };
  }
  observe(state) {
    const row = this.active;
    if (!row) return false;
    this.advance();
    const isReady = ready(state) && state.sampleCount >= row.lastSamples;
    // A counter reset ends this recording; it must never span two sessions.
    if (!isReady) row.interrupted = true;
    if (state?.mode === 'live' && Number.isSafeInteger(state.sampleCount) && state.sampleCount >= row.lastSamples) {
      row.acceptedSamples += state.sampleCount - row.lastSamples;
      row.lastSamples = state.sampleCount;
    }
    row.lastReady = isReady;
    row.observations++;
    return row.interrupted;
  }
  advance() {
    const row = this.active;
    const time = Math.max(row.last, this.now());
    // A suspended/blocked app cannot establish continuous fresh input in the gap.
    const delta = time - row.last;
    const observed = Math.min(delta, 1800);
    if (row.lastReady) row.liveMs += observed;
    else row.heldMs += observed;
    if (delta > observed) { row.heldMs += delta - observed; row.interrupted = true; }
    row.last = time;
  }
  finish(id, reason = 'cancelled') {
    const row = this.active;
    if (!row || row.id !== id) return null;
    this.advance();
    this.active = null;
    const observedWindowMs = Math.round(row.last - row.started);
    const completed = reason === 'duration' && !row.interrupted
      && observedWindowMs >= this.targetMs && row.acceptedSamples > 0;
    return {
      schemaVersion: 1, kind: 'quiet-current-scene-recording', recordingId: row.id,
      source: this.source, sdkVersion: '3.5.0',
      status: completed ? 'completed' : 'interrupted',
      endReason: ['duration', 'signal_interrupted', 'recording_error', 'cancelled'].includes(reason) ? reason : 'cancelled',
      observedWindowMs, liveMs: Math.round(row.liveMs), heldMs: Math.round(row.heldMs),
      acceptedSamples: row.acceptedSamples, statusObservations: row.observations,
      telemetryEnabled: false, cameraImagesIncluded: false, audioIncluded: false,
      reviewStatus: 'pending'
    };
  }
}
