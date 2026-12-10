import { Waterscape } from './scene.mjs';
const $ = id => document.getElementById(id);
const bridge = window.quietCurrent;
const scene = new Waterscape($('landscape'));
let state = { mode: 'practice', phase: 'stopped', value: .5, sampleCount: 0 }, recorder, chunks = [], recordTimer;
const names = { lagoon: ['01', 'Evening lagoon'], dawn: ['02', 'First light'], moon: ['03', 'Moon garden'] };
const errors = { key_required: 'Add a Presage key for this session.', camera_denied: 'Camera access was denied. Practice remains available.',
  consent_required: 'Confirm camera consent first.', sdk_start_failed: 'The SDK could not start. Check your key, available credits and camera setup.',
  cancelled: 'The session was cancelled.' };
function render(next) {
  state = next; scene.update(next);
  const live = next.mode === 'live', ready = live && next.phase === 'live';
  $('camera-status').textContent = live ? 'Camera session active' : 'Camera off';
  $('mode-label').textContent = live ? 'Presage live session' : 'Practice · no camera signal';
  $('mode-label').classList.toggle('live', live);
  $('signal-dot').classList.toggle('live', ready);
  $('signal-message').textContent = next.message || 'Practice controls · camera off';
  $('sample-count').textContent = live ? String(next.sampleCount) : '—';
  $('source-label').textContent = live ? 'Presage chest trace' : 'Your slider';
  $('input-title').textContent = live ? 'Live movement' : 'Practice tide';
  $('input-tag').textContent = live ? (ready ? 'Stable, fresh input' : 'Scene held') : 'Manual input';
  $('practice-tide').disabled = live;
  $('live-button').hidden = live;
  $('stop-button').hidden = !live;
  $('record-button').disabled = !ready || !bridge || !!recorder;
  $('art-caption').textContent = live ? (ready ? 'The water is following the measured movement.' : next.message) : 'Move the practice tide to explore.';
  if (!live && recorder) finishRecording();
}
function practice() {
  const value = Number($('practice-tide').value) / 100;
  $('practice-number').textContent = `${Math.round(value * 100)}%`;
  $('practice-tide').setAttribute('aria-valuetext', `Artistic tide control ${Math.round(value * 100)} percent`);
  render({ mode: 'practice', phase: 'stopped', value, sampleCount: 0 });
}
$('practice-tide').addEventListener('input', practice);
for (const button of document.querySelectorAll('[data-palette]')) button.addEventListener('click', () => {
  scene.palette = button.dataset.palette;
  const [number, title] = names[scene.palette];
  $('scene-number').textContent = `Scene ${number}`; $('scene-title').textContent = title;
  for (const choice of document.querySelectorAll('[data-palette]')) {
    choice.classList.toggle('selected', choice === button); choice.setAttribute('aria-pressed', String(choice === button));
  }
});
$('privacy-open').addEventListener('click', () => $('privacy-dialog').showModal());
$('live-button').addEventListener('click', async () => {
  if (!bridge) {
    $('signal-message').textContent = 'Live camera input is available in the Electron desktop app. This browser preview supports practice controls.';
    return;
  }
  const caps = await bridge.capabilities();
  $('api-key').disabled = caps.apiKeyConfigured;
  $('api-key').value = '';
  $('key-hint').textContent = caps.apiKeyConfigured ? 'A key is configured in the app environment.' : 'Kept only in session memory. Never saved.';
  $('camera-consent').checked = false; $('start-message').textContent = '';
  $('consent-dialog').showModal();
});
$('consent-dialog').addEventListener('close', () => { $('api-key').value = ''; $('camera-consent').checked = false; });
$('confirm-start').addEventListener('click', async () => {
  if (!$('camera-consent').checked) { $('start-message').textContent = errors.consent_required; return; }
  $('confirm-start').disabled = true;
  const options = { consent: true, apiKey: $('api-key').value };
  $('api-key').value = '';
  $('consent-dialog').close();
  try {
    const result = await bridge.start(options); options.apiKey = '';
    if (!result.ok) $('signal-message').textContent = errors[result.reason] || 'The live session could not start. Practice remains available.';
  } catch { $('signal-message').textContent = 'The desktop bridge could not start the session.'; }
  finally { options.apiKey = ''; $('confirm-start').disabled = false; }
});
$('stop-button').addEventListener('click', async () => { await bridge?.stop(); practice(); });
bridge?.onState(next => {
  if (next.mode !== 'live') next.value = Number($('practice-tide').value) / 100;
  render(next);
});
document.addEventListener('visibilitychange', () => { if (document.hidden) void bridge?.stop(); });
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && state.mode === 'live') { void bridge?.stop(); finishRecording(); }
});
function toast(text) { $('record-status').hidden = false; $('record-status').textContent = text; }
async function finishRecording() {
  if (recorder?.state === 'recording') recorder.stop();
}
$('record-button').addEventListener('click', () => {
  if (!bridge || state.mode !== 'live' || state.phase !== 'live' || recorder) return;
  const mimeType = 'video/webm;codecs=vp9';
  if (!window.MediaRecorder || !MediaRecorder.isTypeSupported(mimeType)) { toast('Scene recording is unavailable on this device.'); return; }
  scene.recording = true; chunks = [];
  const stream = $('landscape').captureStream(24);
  recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 2_500_000 });
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  recorder.onstop = async () => {
    clearTimeout(recordTimer); stream.getTracks().forEach(track => track.stop()); scene.recording = false;
    const video = new Blob(chunks, { type: mimeType }); chunks = []; recorder = null;
    try { const result = await bridge.saveVideo(new Uint8Array(await video.arrayBuffer())); toast(result.ok ? 'Scene saved locally. Nothing was uploaded.' : 'Scene was not saved. Nothing was uploaded.'); }
    catch { toast('Scene could not be saved. Nothing was uploaded.'); }
    render(state);
  };
  recorder.onerror = () => { finishRecording(); toast('Recording stopped. Nothing was uploaded.'); };
  recorder.start(1000); $('record-button').disabled = true;
  toast('Recording the drawn scene for 30 seconds. No camera image or audio.');
  recordTimer = setTimeout(finishRecording, 30_000);
});
practice();
