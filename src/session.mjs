import { SignalWindow, displayState } from './signal.mjs';

export class LiveSession {
  constructor({ makeProvider, emit, now = Date.now, maxDurationMs = 120_000 }) {
    this.makeProvider = makeProvider;
    this.emit = emit;
    this.now = now;
    this.maxDurationMs = maxDurationMs;
    this.signal = new SignalWindow();
    this.generation = 0;
    this.mode = 'practice';
    this.phase = 'stopped';
    this.provider = null;
    this.startTime = null;
    this.errorCode = null;
  }
  snapshot() {
    const base = this.signal.snapshot(this.now());
    const active = this.mode === 'live';
    const phase = ['starting', 'error', 'stopped'].includes(this.phase) ? this.phase : base.phase;
    const state = { ...base, mode: this.mode, phase, errorCode: this.errorCode,
      elapsedSeconds: active && this.startTime !== null ? Math.max(0, Math.floor((this.now() - this.startTime) / 1000)) : 0,
      telemetryEnabled: false };
    state.message = displayState(state);
    return state;
  }
  publish() { this.emit(this.snapshot()); }
  async start({ consent, apiKey }) {
    if (consent !== true) return { ok: false, reason: 'consent_required' };
    if (typeof apiKey !== 'string' || !apiKey.trim() || apiKey.length > 4096) return { ok: false, reason: 'key_required' };
    await this.stop();
    const generation = ++this.generation;
    this.mode = 'live'; this.phase = 'starting'; this.errorCode = null; this.startTime = this.now();
    this.publish();
    let provider;
    try {
      provider = await this.makeProvider({ apiKey: apiKey.trim(), enableTelemetry: false,
        enableAccumulatedOutput: false });
      if (generation !== this.generation) { await provider.stop(); return { ok: false, reason: 'cancelled' }; }
      this.provider = provider;
      const current = () => generation === this.generation && this.provider === provider;
      provider.onValidation(code => { if (current()) { this.signal.validate(code); this.publish(); } });
      provider.onMetrics(samples => {
        if (!current()) return;
        for (const sample of samples) this.signal.observe(sample, this.now());
        this.phase = 'measuring'; this.publish();
      });
      provider.onError(code => { if (current()) void this.stop('error', Number.isInteger(code) ? code : 0); });
      await provider.start();
      if (!current()) { await provider.stop(); return { ok: false, reason: 'cancelled' }; }
      this.phase = 'measuring'; this.publish();
      return { ok: true };
    } catch {
      if (generation === this.generation) await this.stop('error', 0);
      return { ok: false, reason: 'sdk_start_failed' };
    }
  }
  async stop(phase = 'stopped', errorCode = null) {
    ++this.generation;
    const old = this.provider;
    this.provider = null;
    this.mode = 'practice'; this.phase = phase; this.errorCode = errorCode;
    this.signal.reset(); this.startTime = null;
    // Clear app-visible measurements before waiting on the native SDK.
    this.publish();
    if (old) { try { await old.stop(); } catch { /* No raw SDK error logging. */ } }
  }
  tick() {
    if (this.mode === 'live' && this.startTime !== null && this.now() - this.startTime >= this.maxDurationMs) {
      void this.stop();
    } else this.publish();
  }
}
