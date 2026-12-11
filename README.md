# Quiet Current

New work started December 10, 2026 for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09). A small Electron artwork whose water and reeds follow a live camera-measured chest-breathing trace. No target rate, score, diagnosis or treatment claim.

**Submission status: pending.** Real camera consent, an authenticated live SDK run and a genuine demo video are required before submission. [Public source](https://github.com/moh831-x/quiet-current-presage) is prepared separately. Practice controls and unit tests are not live Presage evidence. The earlier Sentry project is unrelated and unchanged.

## Run

Node 22.12+ (24 recommended), macOS Apple Silicon, supported Linux or Windows. The native SDK 3.5.0 comes from official npm packages with platform runtime packages. The app does not download a model; no LLM is used.

```sh
npm ci
npm run check-setup
npm test
npm start
```

Practice can also run without installing Electron or the SDK:

```sh
node scripts/serve.mjs
# Open http://127.0.0.1:8890
```

For a live session, obtain your own developer key from https://physiology.presagetech.com/auth/login, start the desktop app, select Use live breathing, review the consent dialog and enter the key in its password field. The key is kept in process memory for the session, not saved. Alternatively supply `PRESAGE_API_KEY` using your secret manager/process environment. Never commit or record a key or place it in command history. Do not upgrade to a paid plan automatically.

The setup dialog includes a button to open the developer portal. `npm run check-setup` reads package metadata and checks for the pinned native library file; it never imports the SDK, opens the camera, authenticates, downloads anything or prints a credential. A successful setup check establishes that the local dependencies are present. Camera operation, authentication and free-credit availability remain unchecked until a consented live session.

The desktop asks for macOS camera permission only after consent. Keep one person's face, shoulders and chest in view and breathe normally; initial stable samples may take time. Put a light source in front of you, with no bright window or lamp behind you. The SDK's TooDark status now says explicitly to add front lighting; it does not mean a software startup failure. The scene remains held until accepted validation, stable measurements and a varying calibration window arrive. If support, authentication, credit availability or camera permission prevents a session, report that limitation instead of using practice footage as evidence.

## Genuine SDK integration

`desktop/presage.mjs` creates the actual `SmartSpectraSDK` after consent, requests `CHEST_BREATHING` and `BREATHING_RATE`, disables telemetry and accumulated output, and sets SDK logging to None. The sandboxed renderer owns a video-only browser camera stream. A track reader and offscreen canvas send at most one bounded RGBA frame at a time through local IPC to `useCustomInput()` / `sendFrame()`. Camera permission requires an issued session lease and the bundled main frame; audio and other permissions are denied. No camera preview is created.

Camera timestamps are anchored to epoch microseconds once; real intervals and gaps are preserved. Up to three consecutive frames with the same source timestamp are discarded and counted in the UI, without copying or submitting their pixels. A fourth consecutive duplicate, reversed time or an invalid timestamp stops the session. No timestamp is ratcheted or invented. Frames are closed after submission or rejection. The official messages decoder reads the SDK's `metrics` event. Only `breathing.upperTrace` enters the app's artistic normalization. The rate request supplies SDK stability; no rate or raw measurement is displayed.

The scene uses a bounded 20-second/600-sample window, rejects unstable, stale, invalid and reordered samples, and pauses on non-OK validation. It never generates a substitute breathing signal in live mode. Practice is an explicit manual slider. Stop clears samples, ends browser camera tracks, waits for release acknowledgement and stops/destroys the SDK; late callbacks are ignored. Closing, minimizing, hiding the app and leaving the view also stop it. A 115-second session budget reserves shutdown margin within two minutes. If the capture page does not acknowledge release within 1.5 seconds, its window is destroyed. Native SDK teardown can take longer; an error remains unconfirmed and blocks restart.

The app shows camera frames read, frames submitted, SDK stage and callback counts, without native hints or payloads. Submission is not proof that the SDK measured a person. If neither validation updates nor decoded trace packets arrive within 45 seconds, it stops the session and reports a startup timeout. Native teardown is serialized before another session can start. While it is pending, the UI says Stopping camera.

## Consent and data handling

- Camera starts only after consent for each session; no capture at app launch.
- On-device SDK measurements drive the artwork. Presage authentication and service requests still occur; the app is not described as anonymous or wholly offline.
- `enableTelemetry: false` is explicit. Presage's optional session and readiness reporting defaults to on, so this app opts out. There are no app analytics and no optional LLM insights.
- Camera pixels originate in the sandboxed renderer and pass only to the local main-process SDK. They are not displayed, saved, logged or sent to app telemetry. Raw traces and rates stay in main-process memory; only the artistic control, counts and status return to the UI. The bounded measurement buffer is cleared on Stop. JS garbage collection and the native SDK govern actual memory reclamation.
- The SDK uses authenticated services whose server records and retention Presage controls. Disabling telemetry does not disable authentication. See the vendor policy; no undocumented fixed retention period is claimed.
- The API key stays in main-process/session memory after starting. It is cleared from the password field and is never intentionally saved or logged.
- Record scene captures only the drawn canvas, live SDK status and accepted-sample counts for 30 seconds. It includes no camera picture, raw trace, rate or audio. Lost/unstable input stops the clip and marks its summary interrupted. Recorder failures discard the clip, release capture tracks and stop the camera session.
- Export stops the camera before showing a Save dialog. Choose a **new folder** inside the ignored `recordings/` directory. The app writes `scene.webm` and `summary.json` with private permissions; it refuses to replace an existing folder. Nothing is uploaded. Sharing derived artwork publicly requires a deliberate choice by the participant.
- The summary contains a random recording ID, SDK version, status, counts, elapsed intervals and the video's size/SHA-256. It contains no key, signal value, raw packet, camera image, account information or file path. Deleting the local folder removes both exported files; public copies have their host's retention policy.

## Check a local recording

After a real session and export:

```sh
npm run check-demo -- recordings/your-new-recording-folder
```

The checker rejects offline-test summaries, incomplete recordings and changed/truncated video files. It never uploads files or prints their contents. An integrity pass **does not prove camera provenance, validate video duration or approve submission**. Replay the actual video, verify the real input and shutdown, and obtain public-sharing approval. [Live run notes](docs/LIVE_RUN_TEMPLATE.md) keep those observations separate from offline tests.

`observedWindowMs` measures the monotonic main-process interval between the recording gate and export request. `liveMs`/`heldMs` describe observed input status during that interval; they are not clinical measurements or frame-accurate video duration. Accepted-sample counts are increases during this window. A gap over 1.8 seconds, a counter reset, a short run or any observed signal interruption prevents completed status. The default source for offline recording tests is `offline-test`.

## Verification and evidence

`npm test` runs 38 deterministic offline tests with synthetic sample objects and fake providers. Tests cover consent, camera leases, video-only capture, frame backpressure, timestamp gaps, bounded duplicate-frame rejection without retiming, late permission/frame results, track-release acknowledgement, stable/fresh input, bounded retention, cancellation, SDK privacy options, recording failures, startup silence, serialized shutdown and private export integrity. They are tests, not contest measurements.

Two approved attempts using the earlier native-camera path produced zero accepted samples; the second stopped through its 45-second silent-input watchdog. Their cause remains inconclusive and no signing settings were changed. A third approved session using browser frames reached SDK Running with 2,602 frames read/submitted and 2,602 validation updates, but zero decoded trace packets or accepted samples. Guidance alternated between Find more even light and Bring one person into view. A fourth approved session delivered 2,624 frames and 2,623 validation updates, but the SDK still reported TooDark and produced no trace samples. Stop was requested at 91,733 ms after Start intent; Camera off and cleared sample display were observed at 92,487 ms, then the process exited normally. These UI timings are not exact hardware-active durations. Frame delivery works, but a successful physiological measurement is not established. No attempt produced a clip. The required live video remains pending; see [attempt notes](docs/LIVE_RUN_TEMPLATE.md).

A fifth approved session reported TooDark and then stopped through the timestamp guard. Camera off was observed at 40,531 ms after Start intent, with 452 frames read/submitted, 447 validation updates and zero decoded trace packets. The original guard did not distinguish invalid, reversed and duplicate timestamps, so the specific source-clock cause is unconfirmed. The new bounded duplicate-discard behavior has offline coverage only; no sixth camera run has tested it. The remaining windowless test process was terminated and its execution session exited with code 0.

## Sources and credit

Created by Mohammed Hossain with OpenAI Codex assistance. MIT app source; the SmartSpectra SDK has its own upstream licensing and service terms. No November Presage entry is reused.

- [SDK repository](https://github.com/Presage-Security/SmartSpectra)
- [Node/Electron guide](https://presagetech.com/docs/smartspectra-sdk/nodejs)
- [Metric configuration and availability](https://smartspectra.presagetech.com/docs/nodejs/metrics)
- [Data types and stability](https://smartspectra.presagetech.com/docs/data-types)
- [Telemetry and privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy)
- [Presage service privacy policy](https://api.physiology.presagetech.com/privacypolicy)

The app's SDK calls follow the published API. Its custom IPC, artistic scene, signal gating, tests and recording flow are new for this round.
