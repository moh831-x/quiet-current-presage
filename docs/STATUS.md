# Quiet Current status

New Presage Round Two project, started December 10, 2026. Isolated repository on branch `codex/presage-quiet-current-20261210`. The Sentry entry, original workbench, Jira and Zip1 production are unchanged by this project.

Implemented: consent-gated SmartSpectra 3.5.0 integration, official protobuf decoding, chest/rate requests, quality/freshness gating, bounded memory, cancellation and shutdown handling, manual practice, three palettes, scene-only recording, private export, setup guide, official-template DEV draft and demo script.

The revised capture path uses a browser-owned video-only track in the sandboxed renderer. One bounded RGBA frame at a time passes locally to SDK custom input. Camera timestamps preserve source intervals and gaps. Issued session leases guard capture and permissions. Stop waits for track-release acknowledgement; an unresponsive capture window is destroyed after 1.5 seconds. The session budget is 115 seconds, leaving margin before two minutes. Native SDK shutdown failures remain unconfirmed and block restart. No signing or operating-system security setting was changed.

All **37 offline tests pass**, including real installed protobuf decoding with a fake native session, late permission/frame results, frame backpressure, timestamp gaps, camera lease/permission bounds, release acknowledgement, startup silence, serialized shutdown, recording failures and export integrity. These are tests, not contest evidence. The dependency check does not load the SDK, authenticate or capture. Camera, authentication and free credits are not established by that check.

## Observed live attempts

Both approved attempts used the earlier native-camera path and produced zero accepted samples. Neither produced a clip, summary or upload.

1. SDK start returned, but no validation updates or accepted samples were observed. Stop was requested before its two-minute deadline and the old UI returned to Practice / Camera off. Exact native capture duration and the hardware indicator were not observed. Discovery reported zero cameras in the sandbox and two outside it; that did not establish a cause.
2. On December 11 the free plan showed approximately 50 included minutes before starting. The SDK remained Starting, with zero validation updates, decoded trace packets and frame callbacks. The 45-second silent-input watchdog stopped it. At an observation 83,512 ms after Start intent, the UI showed Practice / Camera off and completed teardown. The owning process was then quit and exited with code 0. This does not measure exact native capture duration or the physical indicator.

The cause remains inconclusive. Read-only checks found two signing identities outside the sandbox; they did not establish a signing failure. No certificate, profile or signing configuration was changed. The revised browser-frame pipeline has **not had a live camera run**. Another session requires additional participant authorization; prior key-use and DEV/GitHub artwork-video approvals persist privately.

## Preview and publication

The revised native build was opened without starting a camera session. It showed Camera off, Practice, Record disabled, No SDK session has started, and browser capture APIs ready. Starting without consent was refused. The setup dialog was closed and the app left in practice. Recording/export through the native Save dialog remains pending successful live input and actual video review.

Public source: https://github.com/moh831-x/quiet-current-presage. Source publication is separate from contest completion. The canonical local write-up is `docs/DEV_DRAFT.md`; its front matter stays `published: false` to prevent automated publication. Earlier DEV draft **274819** was visibly verified as Unpublished Post. On the latest revisit, DEV instead showed an existing published article, Posted on December 10, with Save changes / Unpublish controls. This session updated that existing article to disclose the two failed attempts, 37 offline tests, revised pixel flow and pending video. It did not change publication status or claim eligibility. Current article: https://dev.to/mohammed_hossain_1e478b41/quiet-current-a-waterscape-that-waits-for-a-trustworthy-camera-signal-5ajo. Official tags and Fully Autonomous AI disclosure remain. No secret preview URL is stored.

Remaining: obtain approval for a further bounded camera check, establish real stable/fresh SDK input, record and review a genuine artwork-only video, then complete the DEV entry. Use `docs/LIVE_RUN_TEMPLATE.md`. Do not promote tests, frame counts or an integrity hash into proof of a successful physiological measurement. **The Presage submission remains pending.**
