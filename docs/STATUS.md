# Quiet Current status

New Presage Round Two project, started December 10, 2026. Separate local Git repository on branch `codex/presage-quiet-current-20261210`.

Implemented: consent-gated Electron adapter for the actual SmartSpectra 3.5.0 SDK, supported chest/rate requests, real protobuf decoding, quality/freshness gating, bounded sample memory, shutdown/cancellation handling, manual practice mode, three canvas palettes, scene-only recording, data-handling UI, setup guide, official-template DEV draft and demo script.

The latest local implementation adds a credential-safe dependency check, a developer-portal button, recording failure/cancellation cleanup, and private video-plus-summary export. The summary retains measured elapsed intervals, sample counts and status only, plus a video digest. Lost input, counter resets and blocked-app gaps mark clips interrupted. Export stops the camera before the save dialog; existing export folders cannot be overwritten. An offline checker rejects test summaries and mismatched video files, while leaving video review and submission pending.

All 22 offline tests pass, including the installed SDK protobuf codec with a fake native session, capture lifecycle failures, status timing, private exports and integrity checks. These tests are not contest evidence. The local setup check finds the pinned packages/native library and reports camera, authentication and free credits as not checked. No Presage key is configured in the checked environment.

Native desktop verification: the updated app displayed Practice / Camera off, a disabled Record button, package readiness and the key-portal control. Start without consent was refused. The consent dialog was closed and the app left in practice. No SDK session or camera capture was started. Actual recording/export through the native Save dialog still needs a consented live run.

Public repository: https://github.com/moh831-x/quiet-current-presage. The implementation is maintained on branch codex/presage-quiet-current-20261210. Source hosting is separate from DEV challenge submission; no complete Presage submission is claimed.

Remaining: privately supply an existing developer key, confirm free-credit availability, receive specific participant consent for a camera session and public scene-only video, verify real SDK operation and hardware shutdown, replay the recorded video, and complete the DEV post. Use docs/LIVE_RUN_TEMPLATE.md for actual observations. Do not promote an integrity check or offline fixture into proof of a camera session.

The DEV draft is stored locally at docs/DEV_DRAFT.md and was saved on DEV as draft 274819. The rendered page visibly confirmed Unpublished Post, the pending live-demo notice, official challenge tags and Fully Autonomous AI disclosure. Authenticated edit URL: https://dev.to/mohammed_hossain_1e478b41/quiet-current-a-waterscape-that-waits-for-a-trustworthy-camera-signal-1mmi-temp-slug-274819/edit. No completed Presage submission is claimed. The secret preview URL is not stored in source.

Developer setup follow-up: the vendor portal root redirected to the SDK marketing page. The app now opens the observed official /auth/login page directly. Account setup may require email verification before SDK access. Keys, account details and verification links are excluded from source. Key transfer, a live camera session and public derived-artwork sharing require participant-specific approval; no live evidence is claimed here.
