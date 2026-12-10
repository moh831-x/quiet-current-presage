# Quiet Current status

New Presage Round Two project, started December 10, 2026. Separate local Git repository on branch `codex/presage-quiet-current-20261210`. The Sentry entry and Zip1 production are unchanged.

Implemented: consent-gated Electron adapter for the actual SmartSpectra 3.5.0 SDK, supported chest/rate requests, real protobuf decoding, quality/freshness gating, bounded sample memory, shutdown and cancellation handling, manual practice mode, three canvas palettes, optional scene-only recording, consent/data-handling UI, setup guide, official-template DEV draft and recording script.

Offline UI verified in the native Electron app: scene displayed; palette and slider changed; Camera off and Practice labels remained visible; Record was disabled; Start without consent was refused. No SDK session or camera capture has been started. No Presage key is configured. Tests are synthetic and not contest evidence.

Public repository created: https://github.com/moh831-x/quiet-current-presage. All 11 offline tests pass, including a real-SDK protobuf serialization contract with a fake native session and no camera/network operation.

The reviewed source is pushed to the public repository; default branch is codex/presage-quiet-current-20261210. The app was reopened after the shutdown fixes and again visibly showed Camera off / Practice. A specific camera-and-public-video consent question is pending. No answer or key has been supplied.

Remaining: obtain an existing Presage developer key privately; receive specific participant consent for one up-to-two-minute camera session and public sharing of the 30-second scene-only video; verify real SDK operation and shutdown; review the recorded video; complete and publish the DEV post. Keep the post unpublished if live evidence is unavailable.

The browser account-setup step hit repeated CUA timeouts while the user was browsing, so no Presage login or account creation was performed. The DEV draft exists locally at docs/DEV_DRAFT.md and has not been saved or published on DEV. No claim of live SDK success, recorded footage or contest submission has been made.
