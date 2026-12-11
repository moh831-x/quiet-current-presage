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
| DEV submission URL | Pending publication |

`npm test` results belong to offline verification, not this table. A summary hash detects file changes; it cannot prove camera provenance or participant consent. Keep the DEV post unpublished until the required real footage and observations are complete.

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

The new browser-frame capture pipeline has only offline test coverage so far. No third camera session has been performed. Keep the successful-run table pending until a real run succeeds.
