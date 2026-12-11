---
title: Quiet Current — a waterscape that waits for a trustworthy camera signal
published: false
tags: devchallenge, presagechallenge, javascript
---

*Work-in-progress entry for the [Presage SmartSpectra SDK Challenge: Round Two](https://dev.to/challenges/presage-2026-12-09). The revised pipeline delivers real camera frames to the SDK, but five live attempts have produced no accepted trace samples. A successful authenticated measurement and live-signal demo video remain pending. This is not yet a complete submission.*

## What I Built

Quiet Current is a small interactive waterscape. A live camera-measured chest-movement trace changes the reeds, floating lights and water. Three palettes offer an evening lagoon, first light and a moon garden. There is no target breathing rate or score. It is an artwork, with no diagnosis, treatment or health-assessment claim.

I started this project on December 10 for this round. It does not reuse a November Presage submission. OpenAI Codex assisted the implementation and wrote this draft; the DEV AI disclosure reflects that.

## Demo

**PENDING: video showing a real live Presage signal.** The app has an optional 30-second canvas recorder, which excludes camera pictures and audio. Practice controls are a labeled manual slider and are not presented as SDK evidence. No live metrics or video have been invented.

## Code

Public repository: [moh831-x/quiet-current-presage](https://github.com/moh831-x/quiet-current-presage). It includes setup, source, tests, a recording script and data-handling instructions.

The desktop app uses Electron and the pinned official SmartSpectra Node SDK 3.5.0. Node 24 is recommended. After installation, run npm test and npm start. A separate practice preview uses node scripts/serve.mjs, without camera access. A participant supplies their own Presage developer key in a password field or process environment. The key is never committed or intentionally logged.

## How It Responds to Human Signals

The real adapter requests CHEST_BREATHING and BREATHING_RATE and decodes the official protobuf metrics event. The current capture path uses a video-only browser camera track in the sandboxed renderer, with one bounded RGBA frame at a time passed locally to the SDK's custom input. Source timestamps preserve real intervals and gaps. No camera preview is created. The artwork uses breathing.upperTrace. The rate request provides SDK stability; no rate is shown in the app or scene recording.

The live gate requires accepted camera validation, stable samples, increasing timestamps, fresh input and a varying calibration window. A bounded 20-second/600-sample window maps relative movement into an artistic control. This does not classify inhale/exhale or compare the person against a healthy range. Warning, unstable and stale states hold the scene instead of synthesizing a replacement signal.

Stop clears app measurements, ends camera tracks, waits for release acknowledgement and destroys the SDK session. Closing, hiding, minimizing and leaving the view also stop it. The 115-second budget reserves a shutdown margin within two minutes; an unresponsive capture window is closed after a 1.5-second acknowledgement timeout. Native teardown failures remain unconfirmed and block restart. Offline tests exercise cancellation races and ensure callbacks arriving after Stop cannot reopen the scene.

All 38 offline tests pass, including the installed SDK's real protobuf codec, camera lease and permission guards, frame backpressure, late permission results, timestamp gaps, bounded duplicate-frame rejection without retiming, release acknowledgement, recording cleanup, startup timeout, serialized shutdown and video-summary integrity. Native Electron practice controls and the refusal to start without consent were checked. These tests are separate from the actual frame-delivery runs below. Fake providers and synthetic protobuf fixtures do not establish that a person has been measured.

A local setup check reads package metadata without loading the SDK or starting a session. The camera stops before export. A recording folder contains the scene-only WebM and a summary of measured elapsed intervals, accepted-sample counts and status, bound by a SHA-256 digest. Signal interruptions are retained as incomplete status. The summary contains no raw signal or identity and is not proof of a camera run; the actual live footage still needs review.

Two approved attempts with the previous native-camera path produced no accepted samples. During the second, the SDK stayed Starting with zero validation, decoded trace and frame callbacks. The 45-second watchdog stopped it. Their cause remains inconclusive; signing settings were not changed.

The third approved session used browser-owned camera frames and reached SDK Running. Final counters showed 2,602 frames read/submitted and 2,602 validation updates, with zero decoded trace packets and zero accepted samples. The SDK alternated between Find more even light and Bring one person into view. The artwork correctly held its position and Record stayed disabled. Stop was requested 94,912 ms after Start intent, Camera off and a cleared sample display were observed at 95,392 ms, and the app process then exited normally. These UI timings do not measure exact hardware-active duration; the physical camera indicator was not independently observed. This establishes real frame delivery and validation, not a successful physiological measurement. No clip was made. Better camera conditions and another separately approved session are needed for the required live video.

A fourth approved session delivered 2,624 frames and 2,623 validation updates, again with zero trace packets or accepted samples. The SDK continued reporting TooDark. Stop was requested at 91,733 ms after Start intent, Camera off was observed at 92,487 ms, and the process then exited normally. No clip was created. The app's lighting message now explicitly asks for light in front of the person; physical lighting and framing still need attention before another approved run. These counts are integration observations, not physiological measurements or a qualifying live demo.

The fifth approved session reported TooDark and then stopped on a camera timestamp error. Camera off was observed 40,531 ms after Start intent, with final counters of 452 frames read/submitted, 447 validation updates and zero trace packets. The guard covered invalid, reversed and duplicate timestamps; the exact source-clock cause is unconfirmed. I changed the frame pump to discard and count up to three consecutive same-timestamp frames without retiming or submitting them. A fourth consecutive duplicate, invalid or reversed timestamp still stops capture. A new offline regression test verifies gaps, rejected-frame closure and persistent-repeat shutdown. This change has not had a live camera run. The remaining windowless process was terminated and exited with code 0. No video was produced.

## Prize Categories

Best Game or Interactive Experience: live movement shapes an ambient scene without a speed or performance objective. Choosing palettes and watching the artwork respond are the interaction. No medical outcome or therapeutic benefit is claimed.

## Consent and Data Handling

Camera capture requires consent for each session. The dialog explains the requested signals and authenticated Presage services before starting. Practice uses neither camera nor SDK. On-device measurements drive the artwork; service authentication means the session is not described as anonymous or wholly offline.

Our app does not store or log camera images or physiological values. Pixel buffers originate in the sandboxed renderer and pass locally to the main-process SDK without a preview. Raw traces and rates stay in main-process memory; only a relative artistic control, counts and status return to the UI. The bounded measurement buffer is cleared on Stop; actual memory reclamation depends on JS and the native runtime. Keys remain in process/session memory and are cleared from the input field.

SmartSpectra enableTelemetry is explicitly false, accumulated output is disabled and logging is set to None. No app analytics or optional AI insight requests are used. Presage controls its authenticated service records and retention; I do not infer a fixed deletion period from app cleanup. See [SDK telemetry and privacy](https://smartspectra.presagetech.com/docs/telemetry-and-privacy) and the [service policy](https://api.physiology.presagetech.com/privacypolicy).

The optional local WebM contains only the drawn artwork, SDK status and sample counts, with no face video, raw trace, rate or audio. Saving or sharing it is a deliberate choice. Participant approval for a 30-second artwork-only video on DEV/GitHub is retained privately; a genuine recording and its content review remain pending.

## Agent Session

No agent-session transcript is uploaded. The public source and this write-up disclose Codex assistance. Account details, keys, unrelated projects and private conversations are excluded.

The entry remains incomplete until the real live-signal run and video are reviewed. #presagechallenge
