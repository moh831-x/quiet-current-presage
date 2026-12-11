import { Waterscape } from './scene.mjs';
import { SceneCapture } from './capture.mjs';
const $ = id => document.getElementById(id);
const bridge = window.quietCurrent;
const scene = new Waterscape($('landscape'));
let state = { mode: 'practice', phase: 'stopped', value: .5, sampleCount: 0 };
let recordingBusy = false, finishRecording = () => {};
const names = { lagoon: ['01', 'Evening lagoon'], dawn: ['02', 'First light'], moon: ['03', 'Moon garden'] };
const errors = { key_required: 'Add a Presage key for this session.', camera_denied: 'Camera access was denied. Practice remains available.',
  consent_required: 'Confirm camera consent first.', sdk_start_failed: 'The SDK could not start. Check your key, available credits and camera setup.',
  cancelled: 'The session was cancelled.', stop_unconfirmed: 'Native shutdown is not confirmed. Close the app before starting another session.' };
const sdkStages = ['Not initialized', 'Idle', 'Starting', 'Running', 'Stopping', 'Error'];
function render(next) {
  state = next; scene.update(next);
  const live = next.mode === 'live', ready = live && next.phase === 'live';
  $('camera-status').textContent = next.stopState === 'stopping' ? 'Stopping camera'
    : next.stopState === 'unconfirmed' ? 'Camera stop unconfirmed' : live ? 'Camera session active' : 'Camera off';
  $('mode-label').textContent = live ? 'Presage live session' : 'Practice · no camera signal';
  $('mode-label').classList.toggle('live', live);
  $('signal-dot').classList.toggle('live', ready);
  $('signal-message').textContent = next.message || 'Practice controls · camera off';
  $('sample-count').textContent = live ? String(next.sampleCount) : '—';
  $('source-label').textContent = live ? 'Presage chest trace' : 'Your slider';
  const diagnostics = next.diagnostics;
  $('sdk-stage-label').textContent = live ? 'SDK stage' : 'Last SDK stage';
  $('sdk-stage').textContent = diagnostics?.processingStatus === null || !diagnostics ? 'Not reported'
    : sdkStages[diagnostics.processingStatus] || 'Unknown status';
  $('sdk-events').textContent = diagnostics?.attempted ? `${live ? 'This' : 'Last'} SDK attempt: ${diagnostics.validationEvents} validation updates · ${diagnostics.metricsPackets} decoded trace packets · ${diagnostics.frameCallbacks} frame callbacks`
    : 'No SDK session has started.';
  $('input-title').textContent = live ? 'Live movement' : 'Practice tide';
  $('input-tag').textContent = live ? (ready ? 'Stable, fresh input' : 'Scene held') : 'Manual input';
  $('practice-tide').disabled = live;
  $('live-button').hidden = live;
  $('live-button').disabled = ['stopping', 'unconfirmed'].includes(next.stopState);
  $('stop-button').hidden = !live;
  $('record-button').disabled = !ready || !bridge || recordingBusy;
  $('art-caption').textContent = live ? (ready ? 'The water is following the measured movement.' : next.message) : 'Move the practice tide to explore.';
  if (recordingBusy && (!ready || next.recordingInterrupted)) finishRecording('signal_interrupted');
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
  $('setup-status').textContent = caps.setup?.localDependenciesReady
    ? 'Desktop packages are ready. Camera access, authentication and available free credits still need a live check.'
    : 'Desktop setup needs attention. Run npm run check-setup before starting a camera session.';
  $('key-hint').textContent = caps.apiKeyConfigured ? 'A key is configured in the app environment.' : 'Kept only in session memory. Never saved.';
  $('camera-consent').checked = false; $('start-message').textContent = '';
  $('consent-dialog').showModal();
});
$('open-portal').addEventListener('click', async () => {
  try {
    if (!(await bridge?.openPortal())?.ok) $('start-message').textContent = 'Open physiology.presagetech.com in your browser to get a developer key.';
  } catch { $('start-message').textContent = 'Open physiology.presagetech.com in your browser to get a developer key.'; }
});
$('consent-dialog').addEventListener('close', () => { $('api-key').value = ''; $('camera-consent').checked = false; });
$('confirm-start').addEventListener('click', async () => {
  if (!$('camera-consent').checked) { $('start-message').textContent = errors.consent_required; return; }
  if (!$('api-key').disabled && !$('api-key').value.trim()) {
    $('start-message').textContent = errors.key_required; $('api-key').focus(); return;
  }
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
  if (event.key === 'Escape' && state.mode === 'live') { finishRecording('signal_interrupted'); void bridge?.stop(); }
});
function toast(text) { $('record-status').hidden = false; $('record-status').textContent = text; }
const capture = new SceneCapture({
  bridge, ready: () => !!bridge && state.mode === 'live' && state.phase === 'live',
  captureStream: () => $('landscape').captureStream(24), MediaRecorder: window.MediaRecorder,
  onBusy: busy => { recordingBusy = busy; render(state); },
  onRecording: active => { scene.recording = active; }, notify: toast
});
finishRecording = reason => capture.interrupt(reason);
$('record-button').addEventListener('click', () => { void capture.start(); });
practice();
