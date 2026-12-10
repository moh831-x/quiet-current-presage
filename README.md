# Quiet Current

New work started December 10, 2026 for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09). A small Electron artwork whose water and reeds follow a live camera-measured chest-breathing trace. No target rate, score, diagnosis or treatment claim.

**Submission status: pending.** Real camera consent, an authenticated live SDK run and a genuine demo video are required before submission. [Public source](https://github.com/moh831-x/quiet-current-presage) is prepared separately. Practice controls and unit tests are not live Presage evidence. The earlier Sentry project is unrelated and unchanged.

## Run

Node 22.12+ (24 recommended), macOS Apple Silicon, supported Linux or Windows. The native SDK 3.5.0 comes from official npm packages. It downloads its native runtimes; no LLM is used.

```sh
npm ci
npm test
npm start
```

Practice can also run without installing Electron or the SDK:

```sh
node scripts/serve.mjs
# Open http://127.0.0.1:8890
```

For a live session, obtain your own developer key from https://physiology.presagetech.com, start the desktop app, select Use live breathing, review the consent dialog and enter the key in its password field. The key is kept in process memory for the session, not saved. Alternatively supply `PRESAGE_API_KEY` using your secret manager/process environment. Never commit or record a key or place it in command history. Do not upgrade to a paid plan automatically.

The desktop asks for macOS camera permission only after consent. Keep your shoulders/chest in view and breathe normally; initial stable samples may take time. The scene remains held until accepted validation, stable measurements and a varying calibration window arrive. If support, authentication, credit availability or camera permission prevents a session, report that limitation instead of using practice footage as evidence.

## Genuine SDK integration

`desktop/presage.mjs` creates the actual `SmartSpectraSDK` after consent, requests `CHEST_BREATHING` and `BREATHING_RATE`, disables telemetry and accumulated output, sets SDK logging to None, selects the real default camera, and decodes the `metrics` event with the official messages decoder. Only `breathing.upperTrace` enters the app's artistic normalization. The rate request supplies SDK stability; no rate or raw measurement is displayed.

The scene uses a bounded 20-second/600-sample window, rejects unstable, stale, invalid and reordered samples, and pauses on non-OK validation. It never generates a substitute breathing signal in live mode. Practice is an explicit manual slider. Stop clears samples and stops/destroys the SDK; late callbacks are ignored. Closing, minimizing, hiding the app, leaving the view and the two-minute session limit also stop it.

## Consent and data handling

- Camera starts only after consent for each session; no capture at app launch.
- On-device SDK measurements drive the artwork. Presage authentication and service requests still occur; the app is not described as anonymous or wholly offline.
- `enableTelemetry: false` is explicit. Presage's optional session and readiness reporting defaults to on, so this app opts out. There are no app analytics and no optional LLM insights.
- Camera images, raw traces and rates are not sent to the renderer, stored or logged by this app. Its bounded measurement buffer stays in main-process memory and is cleared on Stop. JS garbage collection and the native SDK govern actual memory reclamation.
- The SDK uses authenticated services whose server records and retention Presage controls. Disabling telemetry does not disable authentication. See the vendor policy; no undocumented fixed retention period is claimed.
- The API key stays in main-process/session memory after starting. It is cleared from the password field and is never intentionally saved or logged.
- Record scene captures only the drawn canvas, live SDK status and accepted-sample counts for 30 seconds. It includes no camera picture, raw trace, rate or audio. A local Save dialog writes a private WebM file. No upload happens. Sharing that derived artwork publicly requires a deliberate choice by the participant.

## Verification and evidence

`npm test` runs deterministic offline tests with synthetic sample objects and fake providers. Tests cover consent, stable/fresh input, quality holds, bounded retention, stop/error/timer cleanup, late callbacks, cancellation races and SDK privacy options. They are tests, not contest measurements.

Real session results and recording remain pending. Nothing in the source asserts that a native SDK authentication or camera run has succeeded until it is observed.

## Sources and credit

Created by Mohammed Hossain with OpenAI Codex assistance. MIT app source; the SmartSpectra SDK has its own upstream licensing and service terms. No November Presage entry is reused.

- [SDK repository](https://github.com/Presage-Security/SmartSpectra)
- [Node/Electron guide](https://smartspectra.presagetech.com/docs/nodejs)
- [Metric configuration and availability](https://smartspectra.presagetech.com/docs/nodejs/metrics)
- [Data types and stability](https://smartspectra.presagetech.com/docs/data-types)
- [Telemetry and privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy)
- [Presage service privacy policy](https://api.physiology.presagetech.com/privacypolicy)

The app's SDK calls follow the published API. Its custom IPC, artistic scene, signal gating, tests and recording flow are new for this round.
