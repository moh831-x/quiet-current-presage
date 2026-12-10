// Canvas-only capture. Dependencies are injectable for offline lifecycle tests.
export class SceneCapture {
  constructor({ bridge, ready, captureStream, MediaRecorder, makeBlob = chunks => new Blob(chunks, { type: 'video/webm;codecs=vp9' }),
    onBusy = () => {}, onRecording = () => {}, notify = () => {},
    setTimer = setTimeout, clearTimer = clearTimeout }) {
    Object.assign(this, { bridge, ready, captureStream, MediaRecorder, makeBlob, onBusy, onRecording, notify, setTimer, clearTimer });
    this.active = null;
  }
  interrupt(reason = 'signal_interrupted') {
    const run = this.active;
    if (!run) return;
    if (!run.reason || run.reason === 'duration' || reason === 'recording_error') run.reason = reason;
    if (run.recorder?.state === 'recording') {
      try { run.recorder.stop(); }
      catch { void this.fail(run); }
    }
  }
  cleanup(run) {
    this.clearTimer(run.timer);
    run.stream?.getTracks().forEach(track => track.stop());
    run.chunks = [];
    if (this.active === run) {
      this.active = null; this.onRecording(false); this.onBusy(false);
    }
  }
  async fail(run) {
    if (run.finishing) return;
    run.finishing = true;
    // Release canvas tracks before waiting for IPC/native cleanup.
    run.stream?.getTracks().forEach(track => track.stop());
    if (run.id) await this.bridge.cancelRecording(run.id).catch(() => {});
    this.cleanup(run);
    this.notify('Scene recording failed. Nothing was saved or uploaded.');
  }
  async start() {
    const mimeType = 'video/webm;codecs=vp9';
    if (this.active || !this.ready()) return;
    if (!this.MediaRecorder?.isTypeSupported(mimeType)) { this.notify('Scene recording is unavailable on this device.'); return; }
    const run = { chunks: [], bytes: 0, finishing: false };
    this.active = run; this.onBusy(true);
    try {
      const gate = await this.bridge.beginRecording();
      if (!gate.ok) { this.cleanup(run); this.notify('Wait for fresh, stable live input before recording.'); return; }
      run.id = gate.id;
      if (run.reason || !this.ready()) { await this.fail(run); return; }
      run.stream = this.captureStream();
      run.recorder = new this.MediaRecorder(run.stream, { mimeType, videoBitsPerSecond: 2_500_000 });
      run.recorder.ondataavailable = event => {
        run.bytes += event.data.size;
        if (run.bytes > 40_000_000) this.interrupt('recording_error');
        else if (event.data.size) run.chunks.push(event.data);
      };
      run.recorder.onstop = () => { void this.save(run); };
      run.recorder.onerror = () => { this.interrupt('recording_error'); void this.fail(run); };
      this.onRecording(true); run.recorder.start(1000);
      this.notify('Recording the scene while live input stays fresh and stable. No camera image or audio.');
      run.timer = this.setTimer(() => this.interrupt('duration'), 30_000);
    } catch { await this.fail(run); }
  }
  async save(run) {
    if (run.finishing) return;
    run.finishing = true; this.clearTimer(run.timer);
    run.stream.getTracks().forEach(track => track.stop()); this.onRecording(false);
    try {
      if (run.reason === 'recording_error' || run.bytes > 40_000_000) {
        await this.bridge.cancelRecording(run.id);
        this.notify('Recording failed and was not saved. Nothing was uploaded.');
      } else {
        const video = this.makeBlob(run.chunks); run.chunks = [];
        const result = await this.bridge.saveVideo({ id: run.id, reason: run.reason || 'cancelled',
          bytes: new Uint8Array(await video.arrayBuffer()) });
        this.notify(result.ok ? (result.status === 'completed'
          ? 'Video and status summary saved locally. Review the video before sharing. Nothing was uploaded.'
          : 'Interrupted clip and status summary saved locally. A full live demo is still pending. Nothing was uploaded.')
          : 'Recording was not saved. Choose a new folder name next time. Nothing was uploaded.');
      }
    } catch {
      await this.bridge.cancelRecording(run.id).catch(() => {});
      this.notify('Recording could not be saved. Nothing was uploaded.');
    } finally { this.cleanup(run); }
  }
}
