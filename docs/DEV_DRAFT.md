---
title: Quiet Current — a waterscape that waits for a trustworthy camera signal
published: false
tags: devchallenge, presagechallenge, javascript
---

*Draft for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09). The first live attempt produced no validation updates or accepted samples. A successful authenticated measurement and live-signal demo video remain pending. This is not yet a complete submission.*

## What I Built

Quiet Current is a small interactive waterscape. A live camera-measured chest-movement trace changes the reeds, floating lights and water. Three palettes offer an evening lagoon, first light and a moon garden. There is no target breathing rate or score. It is an artwork, with no diagnosis, treatment or health-assessment claim.

I started this project on December 10 for this round. It does not reuse a November Presage submission. OpenAI Codex assisted the implementation and wrote this draft; the DEV AI disclosure will reflect that.

## Demo

**PENDING: video showing a real live Presage signal.** The app has an optional 30-second canvas recorder, which excludes camera pictures and audio. Practice controls are a labeled manual slider and are not presented as SDK evidence. No live metrics or video have been invented.

## Code

Public repository: [moh831-x/quiet-current-presage](https://github.com/moh831-x/quiet-current-presage). It includes setup, source, tests, a recording script and data-handling instructions.

The desktop app uses Electron and the pinned official SmartSpectra Node SDK 3.5.0. Node 24 is recommended. After installation, run npm test and npm start. A separate practice preview uses node scripts/serve.mjs, without camera access. A participant supplies their own Presage developer key in a password field or process environment. The key is never committed or intentionally logged.

## How It Responds to Human Signals

The real adapter requests CHEST_BREATHING and BREATHING_RATE, chooses the default camera, and decodes the official protobuf metrics event. The artwork uses breathing.upperTrace. The rate request provides SDK stability; no rate is shown in the app or scene recording.

The live gate requires accepted camera validation, stable samples, increasing timestamps, fresh input and a varying calibration window. A bounded 20-second/600-sample window maps relative movement into an artistic control. This does not classify inhale/exhale or compare the person against a healthy range. Warning, unstable and stale states hold the scene instead of synthesizing a replacement signal.

Stop clears app measurements and destroys the SDK session. Closing, hiding, minimizing, leaving the view and a two-minute limit also stop it. Offline tests exercise cancellation races and ensure callbacks arriving after Stop cannot reopen the scene.

All 26 offline tests pass, including the installed SDK's real protobuf codec, recording cancellation/error cleanup, startup timeout, serialized shutdown and video-summary integrity. Native Electron practice controls, setup guidance and the refusal to start without consent were checked. Actual camera performance, capture lifecycle and live video remain pending verification. Fake providers and synthetic protobuf fixtures do not establish that a person has been measured.

A local setup check reads package metadata without loading the SDK or starting a session. The camera stops before export. A recording folder contains the scene-only WebM and a summary of measured elapsed intervals, accepted-sample counts and status, bound by a SHA-256 digest. Signal interruptions are retained as incomplete status. The summary contains no raw signal or identity and is not proof of a camera run; the actual live footage still needs review.

The first approved live attempt returned from SDK start, but no validation update or accepted sample was observed. Stop was requested before the two-minute limit and the UI returned to practice; no clip was created. Camera discovery returned zero devices inside the sandbox and two outside it, which does not identify the capture failure. I added a 45-second input-startup timeout and status-only callback counters, but these are offline-tested improvements, not a successful live fix. Native capture duration and hardware-indicator shutdown were not measured in that attempt.

## Prize Categories

Best Game or Interactive Experience: live movement shapes an ambient scene without a speed or performance objective. Choosing palettes and watching the artwork respond are the interaction. No medical outcome or therapeutic benefit is claimed.

## Consent and Data Handling

Camera capture requires consent for each session. The dialog explains the requested signals and authenticated Presage services before starting. Practice uses neither camera nor SDK. On-device measurements drive the artwork; service authentication means the session is not described as anonymous or wholly offline.

Our app stores no camera images or physiological values and sends no raw camera data or measurements to its renderer. Only a relative artistic control, counts and status reach the UI. The bounded main-process buffer is cleared on Stop; actual memory reclamation depends on JS and the native runtime. Keys remain in process/session memory and are cleared from the input field.

SmartSpectra enableTelemetry is explicitly false, accumulated output is disabled and logging is set to None. No app analytics or optional AI insight requests are used. Presage controls its authenticated service records and retention; I do not infer a fixed deletion period from app cleanup. See [SDK telemetry and privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) and the [service policy](https://api.physiology.presagetech.com/privacypolicy).

The optional local WebM contains only the drawn artwork, SDK status and sample counts, with no face video, raw trace, rate or audio. Saving or sharing it is a deliberate choice. Public video consent and a genuine recording are pending.

## Agent Session

No agent-session transcript is uploaded. The public source and this write-up disclose Codex assistance. Account details, keys, unrelated projects and private conversations are excluded.

The real live-signal run and video must be completed before publishing this entry with #presagechallenge.
