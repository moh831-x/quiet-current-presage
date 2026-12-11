// One source per explicit session. No preview element, audio, storage or logging.
// Frame capture stays in this sandboxed renderer; pixels go only to the local SDK.
export class CameraClock {
  constructor() { this.offset = null; this.lastRaw = null; this.duplicates = 0; }
  next(raw, nowMs = Date.now()) {
    if (!Number.isSafeInteger(raw) || raw < 0 || (this.lastRaw !== null && raw < this.lastRaw)) throw new Error('camera_clock');
    if (raw === this.lastRaw) {
      if (++this.duplicates > 3) throw new Error('camera_clock');
      return null; // Discard a repeated source time; never ratchet it forward.
    }
    if (this.offset === null) this.offset = nowMs * 1000 - raw;
    const timestamp = raw + this.offset;
    if (!Number.isSafeInteger(timestamp) || timestamp <= 0) throw new Error('camera_clock');
    this.lastRaw = raw; this.duplicates = 0;
    return timestamp; // Preserve actual intervals and gaps; never synthesize timing.
  }
}

export function cameraFailure(error) {
  return ({ NotAllowedError: 'camera_denied', NotFoundError: 'camera_missing',
    NotReadableError: 'camera_busy', OverconstrainedError: 'camera_constraints' })[error?.name]
    || (error?.message === 'camera_clock' ? 'camera_clock' : 'camera_failed');
}

export function makePixelReader(createCanvas = (width, height) => new OffscreenCanvas(width, height)) {
  let canvas, context;
  const read = frame => {
    const scale = Math.min(1, 1280 / frame.codedWidth, 720 / frame.codedHeight);
    const width = Math.max(1, Math.floor(frame.codedWidth * scale));
    const height = Math.max(1, Math.floor(frame.codedHeight * scale));
    canvas ||= createCanvas(width, height);
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    context ||= canvas.getContext('2d', { willReadFrequently: true });
    if (!context) throw new Error('camera_failed');
    context.drawImage(frame, 0, 0, width, height);
    let data;
    try { data = context.getImageData(0, 0, width, height).data; }
    finally { context.clearRect(0, 0, width, height); }
    return { width, height, bytes: new Uint8Array(data.buffer, data.byteOffset, data.byteLength) };
  };
  read.clear = () => {
    if (canvas) { canvas.width = 0; canvas.height = 0; }
    context = null; canvas = null;
  };
  return read;
}

export class CameraInput {
  constructor({ validate, sendFrame, reportFailure, onStatus = () => {},
    getStream = options => navigator.mediaDevices.getUserMedia(options),
    makeReader = track => new MediaStreamTrackProcessor({ track, maxBufferSize: 1 }).readable.getReader(),
    readPixels = makePixelReader(), now = Date.now }) {
    Object.assign(this, { validate, sendFrame, reportFailure, onStatus, getStream, makeReader, readPixels, now });
    this.active = null; this.retired = new Set(); this.phase = 'off'; this.framesRead = 0; this.framesSkipped = 0;
  }
  status(phase, run) {
    this.phase = phase; this.framesRead = run?.framesRead || 0; this.framesSkipped = run?.framesSkipped || 0;
    this.onStatus({ phase, framesRead: this.framesRead, framesSkipped: this.framesSkipped });
  }
  async start(lease) {
    if (typeof lease !== 'string' || !lease || this.retired.has(lease) || this.active) return false;
    const run = { lease, cancelled: false, framesRead: 0, framesSkipped: 0, clock: new CameraClock() };
    this.active = run; this.status('opening', run);
    try {
      if (!(await this.validate(lease)) || run.cancelled || this.retired.has(lease)) {
        await this.stop(lease); return false;
      }
      run.opening = this.getStream({ audio: false, video: {
        facingMode: { ideal: 'user' }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30 }
      } });
      run.stream = await run.opening;
      if (run.cancelled) { await this.stop(lease); return false; }
      const tracks = run.stream.getVideoTracks();
      if (tracks.length !== 1 || tracks[0].readyState !== 'live' || run.stream.getAudioTracks().length) throw new Error('camera_failed');
      run.reader = this.makeReader(tracks[0]);
      this.status('capturing', run);
      run.loop = this.pump(run);
      return true;
    } catch (error) {
      if (!run.cancelled) this.fail(run, cameraFailure(error));
      return false;
    }
  }
  fail(run, reason) {
    if (run.failed || run.cancelled) return;
    run.failed = true;
    // Release capture immediately, before waiting for main-process cleanup.
    for (const track of run.stream?.getTracks() || []) { try { track.stop(); } catch {} }
    this.status('stopping', run);
    // Never await this from the frame loop: main teardown waits for our stop ack.
    void Promise.resolve().then(() => this.reportFailure(run.lease, reason)).catch(() => {});
  }
  async pump(run) {
    try {
      while (!run.cancelled && !run.failed) {
        const packet = await run.reader.read();
        if (packet.done) { if (!run.cancelled) this.fail(run, 'camera_ended'); break; }
        const frame = packet.value;
        if (!frame) continue;
        try {
          if (run.cancelled) break;
          run.framesRead++;
          const timestampUs = run.clock.next(frame.timestamp, this.now());
          if (timestampUs === null) {
            run.framesSkipped++; this.status('capturing', run); continue;
          }
          const pixels = this.readPixels(frame);
          this.status('capturing', run);
          // One frame in flight bounds memory and supplies real backpressure.
          const accepted = await this.sendFrame(run.lease, { ...pixels, timestampUs });
          if (!accepted && !run.cancelled) { this.fail(run, 'camera_delivery'); break; }
        } finally { frame.close(); }
      }
    } catch (error) { if (!run.cancelled) this.fail(run, cameraFailure(error)); }
  }
  stop(lease) {
    this.retired.add(lease);
    if (this.retired.size > 8) this.retired.delete(this.retired.values().next().value);
    const run = this.active;
    if (!run || run.lease !== lease) return Promise.resolve({ released: true, tracksStopped: 0 });
    if (run.stopping) return run.stopping;
    run.cancelled = true; this.status('stopping', run);
    const stopTracks = () => {
      for (const track of run.stream?.getTracks() || []) { try { track.stop(); } catch {} }
    };
    stopTracks();
    run.stopping = (async () => {
      // A late permission result must be closed before acknowledging release.
      if (run.opening && !run.stream) { try { run.stream = await run.opening; } catch {} }
      stopTracks();
      if (run.reader) { try { await run.reader.cancel(); } catch {} }
      if (run.loop) await run.loop;
      this.readPixels.clear?.();
      const tracks = run.stream?.getTracks() || [];
      const released = tracks.every(track => track.readyState === 'ended');
      run.stream = null; run.reader = null;
      if (this.active === run) { this.active = null; this.status(released ? 'off' : 'unconfirmed', run); }
      return { released, tracksStopped: tracks.filter(track => track.readyState === 'ended').length };
    })();
    return run.stopping;
  }
}
