import { SignalWindow, displayState } from './signal.mjs';

export class LiveSession {
  constructor({ makeProvider, emit, now = Date.now, maxDurationMs = 120_000, startupTimeoutMs = 45_000 }) {
    this.makeProvider = makeProvider;
    this.emit = emit;
    this.now = now;
    this.maxDurationMs = maxDurationMs;
    this.startupTimeoutMs = startupTimeoutMs;
    this.signal = new SignalWindow();
    this.generation = 0;
    this.mode = 'practice';
    this.phase = 'stopped';
    this.provider = null;
    this.startTime = null;
    this.errorCode = null;
    this.errorReason = null;
    this.stopState = 'released';
    this.teardown = Promise.resolve();
    this.resetDiagnostics();
  }
  resetDiagnostics(attempted = false) {
    this.diagnostics = { attempted, processingStatus: null, processingEvents: 0, validationEvents: 0,
      metricsPackets: 0, frameCallbacks: 0, framesPassed: 0, framesSubmitted: 0 };
  }
  async sendFrame(frame) {
    const provider = this.provider, generation = this.generation;
    if (this.mode !== 'live' || this.phase !== 'measuring' || !provider?.sendFrame) return false;
    try {
      const accepted = await provider.sendFrame(frame);
      if (generation !== this.generation || provider !== this.provider) return false;
      if (!accepted) { void this.stop('error', null, 'camera_delivery'); return false; }
      this.diagnostics.framesSubmitted++;
      return true;
    } catch (error) {
      if (generation === this.generation) {
        const code = Number.isInteger(error?.code) && error.code >= 0 && error.code <= 15 ? error.code : 0;
        void this.stop('error', code, 'camera_delivery');
      }
      return false;
    }
  }
  snapshot() {
    const base = this.signal.snapshot(this.now());
    const active = this.mode === 'live';
    const phase = ['starting', 'error', 'stopped'].includes(this.phase) ? this.phase : base.phase;
    const state = { ...base, mode: this.mode, phase, errorCode: this.errorCode, errorReason: this.errorReason,
      stopState: this.stopState, diagnostics: { ...this.diagnostics },
      startupTimeoutMs: this.startupTimeoutMs,
      elapsedSeconds: active && this.startTime !== null ? Math.max(0, Math.floor((this.now() - this.startTime) / 1000)) : 0,
      telemetryEnabled: false };
    state.message = displayState(state);
    return state;
  }
  publish() { this.emit(this.snapshot()); }
  async start({ consent, apiKey }) {
    if (consent !== true) return { ok: false, reason: 'consent_required' };
    if (typeof apiKey !== 'string' || !apiKey.trim() || apiKey.length > 4096) return { ok: false, reason: 'key_required' };
    const retiring = this.stop();
    const startIntent = this.generation;
    await retiring;
    if (startIntent !== this.generation) return { ok: false, reason: 'cancelled' };
    if (this.stopState === 'unconfirmed') return { ok: false, reason: 'stop_unconfirmed' };
    const generation = ++this.generation;
    this.mode = 'live'; this.phase = 'starting'; this.errorCode = null; this.errorReason = null;
    this.startTime = this.now(); this.resetDiagnostics(true);
    this.publish();
    let provider;
    try {
      provider = await this.makeProvider({ apiKey: apiKey.trim(), enableTelemetry: false,
        enableAccumulatedOutput: false });
      if (generation !== this.generation) { await provider.stop(); return { ok: false, reason: 'cancelled' }; }
      this.provider = provider;
      const current = () => generation === this.generation && this.provider === provider;
      provider.onProcessing?.(code => {
        if (!current()) return;
        this.diagnostics.processingStatus = Number.isInteger(code) && code >= 0 && code <= 5 ? code : -1;
        this.diagnostics.processingEvents++; this.publish();
      });
      provider.onFrame?.(sent => {
        if (!current()) return;
        this.diagnostics.frameCallbacks++;
        if (sent === true) this.diagnostics.framesPassed++;
        this.publish();
      });
      provider.onValidation(code => {
        if (current()) { this.diagnostics.validationEvents++; this.signal.validate(code); this.publish(); }
      });
      provider.onMetrics(samples => {
        if (!current()) return;
        this.diagnostics.metricsPackets++;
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
  async stop(phase = 'stopped', errorCode = null, errorReason = null) {
    ++this.generation;
    const old = this.provider;
    this.provider = null;
    this.mode = 'practice'; this.phase = phase; this.errorCode = errorCode; this.errorReason = errorReason;
    this.signal.reset(); this.startTime = null;
    if (old) {
      this.stopState = 'stopping';
      // Later starts must await this native teardown even after clearing the
      // provider reference to discard callbacks from the retiring session.
      const cleanup = this.teardown.then(async () => {
        try { await old.stop(); return true; } catch { return false; }
      });
      this.teardown = cleanup;
      this.publish();
      const released = await cleanup;
      if (this.teardown === cleanup) {
        this.stopState = released ? 'released' : 'unconfirmed'; this.publish();
      }
      return;
    }
    // Clear app-visible measurements before waiting on the native SDK.
    this.publish();
    await this.teardown;
  }
  tick() {
    if (this.mode === 'live' && this.startTime !== null && this.now() - this.startTime >= this.maxDurationMs) {
      void this.stop();
    } else if (this.mode === 'live' && this.startTime !== null
      && this.now() - this.startTime >= this.startupTimeoutMs
      && !this.diagnostics.validationEvents && !this.diagnostics.metricsPackets) {
      void this.stop('error', null, 'startup_timeout');
    } else this.publish();
  }
}
