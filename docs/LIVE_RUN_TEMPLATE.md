# Live run notes — pending

This is a blank observation template, not contest evidence. Populate it only from an actual authenticated camera session. Do not paste credentials, raw metrics, private paths or account information here. Keep personal consent records private.

| Observation | Result |
| --- | --- |
| SDK version | Pending real run |
| Participant consent before capture | Pending |
| Existing free credits confirmed; no paid upgrade | Pending |
| Accepted validation and stable/fresh input observed | Pending |
| New accepted samples during recording | Pending; copy actual summary count |
| Observed window/live/held milliseconds | Pending; copy actual summary values |
| Recording status and interruptions | Pending |
| Integrity checker result | Pending |
| Actual video replayed and duration checked | Pending |
| Camera off, cleared app state and hardware indicator off | Pending manual observation |
| Video contains artwork/status only; no face, raw trace, rate, key or audio | Pending video review |
| Participant approved public derived-artwork video | Approved for 30-second artwork-only DEV/GitHub video; consent retained privately |
| Public video URL | Pending approval and upload |
| DEV article | Existing public work-in-progress article; required live video still pending |

`npm test` results belong to offline verification, not this table. A summary hash detects file changes; it cannot prove camera provenance or participant consent. The existing public DEV article explicitly marks its required real footage as pending; it is not a complete entry.

## Attempt 1: unsuccessful

The approved SDK start returned. Observed accepted-sample count: 0. No validation update was observed. Stop was requested before the approved two-minute deadline and the old UI returned to Practice / Camera off. No video or summary exists. Native capture duration, authenticated measurement success and hardware-indicator shutdown remain unverified. Discovery reported 0 cameras in the sandbox and 2 outside it; the cause is inconclusive. Do not fill the successful-run table from this attempt.

## Attempt 2: unsuccessful — December 11, 2026

Before starting, the account UI showed Free with approximately 50 included minutes. The existing key was copied privately into the session password field; no key or account payload was logged. Clipboard contents were replaced afterward.

Observed elapsed times are relative to the UI Start intent, not measured camera-active durations:

| Observation | Actual result |
| --- | --- |
| 17,796 ms | SDK Starting; 0 accepted samples, validation updates, decoded trace packets and frame callbacks |
| 42,221 ms | No change observed |
| 83,512 ms | Practice / Camera off; 45-second silent-input timeout shown; teardown completed; counters still 0 |
| Afterward | Native app quit; owning process exited code 0 |

No video, summary or upload was created. Hardware-indicator state and exact native capture duration were not observed. A successful measurement is not established. Signing checks did not prove a cause and no signing/security settings were changed.

This attempt preceded the browser-frame capture pipeline. Keep the successful-run table pending until a real measurement and recording succeed.

## Attempt 3: frame delivery confirmed; measurement incomplete — December 11, 2026

One additional session of at most two minutes was explicitly approved. The account UI showed Free with approximately 50 included minutes before starting. The existing key was transferred through native Copy and the app's password field without reading or logging it; the clipboard was replaced with harmless text before starting. No paid upgrade or optional AI request was made.

This run used the revised browser-owned video track and local SDK custom input. Observations below are relative to the UI Start intent, not exact hardware-active durations.

| Observation | Actual result |
| --- | --- |
| 6,831 ms | Camera session active; SDK Starting; 0 frames read/submitted and 0 validation/trace callbacks |
| 25,645 ms | SDK Running; 542 camera frames read, 541 submitted, 541 validation updates, 0 decoded trace packets |
| 29,800 ms | Find more even light; 668 frames read/submitted, 668 validation updates, 0 accepted samples |
| 47,305 ms | Bring one person into view; 1,171 frames read/submitted and validation updates; 0 accepted samples |
| 69,106 ms | Find more even light; 1,820 frames read, 1,819 submitted and validation updates; 0 decoded trace packets |
| 85,669 ms | Find more even light; 2,319 frames read/submitted, 2,318 validation updates; 0 accepted samples |
| 94,912 ms | Stop requested; no time remained for a valid 30-second recording |
| 95,392 ms | Practice / Camera off, accepted-sample display cleared, Record disabled |
| Final retained counters | 2,602 frames read, 2,602 submitted, 2,602 validation updates, 0 decoded trace packets |
| Afterward | Native app quit; owning process exited code 0 |

The observed SDK validation alternated between lighting and person-in-view guidance. Real frame delivery and validation are established; stable/fresh physiological trace input and successful authenticated measurement are not. The scene remained held, recording never became available, and no video, summary or upload was produced. The physical camera indicator was not independently observed.

## Attempt 4: TooDark validation; measurement incomplete — December 11, 2026

One further camera session of at most two minutes was explicitly approved. The existing Free plan showed approximately 50 included minutes before starting. The existing key was transferred privately through native Copy and the session password field; clipboard contents were replaced before starting. No key, raw camera frame or physiological payload was stored or logged.

| Observation from UI Start intent | Actual result |
| --- | --- |
| 18,266 ms | SDK Running; 413 frames read/submitted and validation updates; Find more even light; 0 accepted samples |
| 39,998 ms | 1,063 frames read/submitted and validation updates; same guidance; 0 decoded trace packets |
| 57,319 ms | 1,583 frames read/submitted and validation updates; same guidance; 0 accepted samples |
| 86,333 ms | 2,454 frames read/submitted and validation updates; same guidance; Record disabled |
| 91,733 ms | Stop requested before the two-minute limit |
| 92,487 ms | Camera off / Practice, sample display cleared; Record disabled |
| Final retained counters | 2,624 frames read/submitted, 2,623 validation updates, 0 decoded trace packets |
| Afterward | App quit; owning process exited code 0 |

No accepted trace samples, recording, summary or upload were produced. UI timings are not exact hardware-active durations, and the physical camera indicator was not independently observed. A read-only check of the installed SDK's ValidationCode confirmed that the displayed lighting guidance maps to kTooDark (5). The lighting message was changed afterward to Camera view is too dark · add light in front of you.

## Attempt 5: automatic timestamp stop; measurement incomplete — December 11, 2026

The participant stated ready after being asked to approve one two-minute session with improved front lighting. Existing Free credits were confirmed at approximately 50 included minutes. The existing key was copied privately into the session password field and the clipboard replaced before Start. No paid upgrade, optional AI request or camera recording was performed.

| Observation from UI Start intent | Actual result |
| --- | --- |
| 1,818 ms | Opening camera; counters 0 |
| 16,992 ms | SDK Running; TooDark guidance; 377 frames read/submitted and validation updates, 0 accepted samples |
| 40,531 ms | Camera off / Practice; Camera timestamps stopped increasing · session stopped; sample display cleared, Record disabled |
| Final retained counters | 452 frames read/submitted, 447 validation updates, 0 decoded trace packets |
| Afterward | Window closed; remaining windowless test process terminated with SIGTERM; execution session exited code 0 |

The automatic stop time is not known exactly; 40,531 ms is the first observation of stopped state. Physical-indicator state was not independently observed. The old guard covered invalid, reversed and duplicate timestamps, so the specific clock condition is inconclusive. No raw timestamps were logged or reconstructed. No accepted physiological samples, video, summary or upload were produced.

After this run, the frame pump was changed to discard and count up to three consecutive duplicate source timestamps, preserving real gaps and never inventing replacement timestamps. Invalid or reversed time and a fourth consecutive duplicate still stop capture. The new regression test is offline evidence only. No sixth camera session has been authorized or performed.
