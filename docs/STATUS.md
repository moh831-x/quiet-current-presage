# Quiet Current status

New Presage Round Two project, started December 10, 2026. Separate local Git repository on branch `codex/presage-quiet-current-20261210`. The Sentry entry and Zip1 production are unchanged.

Implemented: consent-gated Electron adapter for the actual SmartSpectra 3.5.0 SDK, supported chest/rate requests, real protobuf decoding, quality/freshness gating, bounded sample memory, shutdown and cancellation handling, manual practice mode, three canvas palettes, optional scene-only recording, consent/data-handling UI, setup guide, official-template DEV draft and recording script.

Offline UI verified in the native Electron app: scene displayed; palette and slider changed; Camera off and Practice labels remained visible; Record was disabled; Start without consent was refused. No SDK session or camera capture has been started. No Presage key is configured. Tests are synthetic and not contest evidence.

Public repository created: https://github.com/moh831-x/quiet-current-presage. All 11 offline tests pass, including a real-SDK protobuf serialization contract with a fake native session and no camera/network operation.

Remaining: push the reviewed source; obtain an existing Presage developer key privately; receive specific participant consent for one up-to-two-minute camera session and public sharing of the 30-second scene-only video; verify real SDK operation and shutdown; review the recorded video; complete and publish the DEV post. Keep the post unpublished if live evidence is unavailable.
