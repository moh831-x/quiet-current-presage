// Per-session stop acknowledgement. No credentials, camera names or pixels.
export class CaptureLease {
  constructor({ id, requestStop, onUnresponsive, timeoutMs = 1500, setTimer = setTimeout, clearTimer = clearTimeout }) {
    Object.assign(this, { id, requestStop, onUnresponsive, timeoutMs, setTimer, clearTimer });
    this.issued = false; this.retired = false; this.pending = null;
  }
  issue() { if (this.retired) return false; this.issued = true; return true; }
  finish(released) {
    if (!this.resolve) return;
    this.clearTimer(this.timer);
    const resolve = this.resolve; this.resolve = null;
    if (!released) { try { this.onUnresponsive(); } catch {} }
    resolve(released);
  }
  acknowledge(summary) {
    if (!this.retired || !this.resolve) return false;
    this.finish(summary?.released === true && Number.isInteger(summary?.tracksStopped)
      && summary.tracksStopped >= 0 && summary.tracksStopped <= 4);
    return true;
  }
  stop() {
    this.retired = true;
    if (!this.issued) return Promise.resolve(true);
    if (this.pending) return this.pending;
    this.pending = new Promise(resolve => { this.resolve = resolve; });
    this.timer = this.setTimer(() => this.finish(false), this.timeoutMs);
    try { this.requestStop(this.id); } catch { this.finish(false); }
    return this.pending;
  }
}
