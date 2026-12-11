# Live demo script — pending actual capture

Target: 60–90 seconds. Never use practice controls, a synthetic packet, or prerecorded SDK input as live contest evidence. The video is incomplete until an actual camera session succeeds.

1. Show the new Quiet Current app in Practice mode. Briefly select a palette. Say that this is a manual preview, with no sensor evidence.
2. Review camera consent without filming any account or key. Stop screen capture while entering credentials. The app's built-in recorder records only the scene, not this dialog or camera footage.
3. With explicit participant consent, start one live session using available free SDK credits. Do not upgrade or enable optional AI services. The browser supplies video-only frames locally to the SDK; no camera preview is shown. Breathe normally. Give the SDK time to obtain accepted validation and stable trace samples. The camera budget is 115 seconds with shutdown margin within two minutes.
4. Show the genuine status changing from waiting/calibrating to Live chest trace. Camera frames read and submitted are diagnostics; accepted samples must increase from actual SDK packets. If it fails, record the failure honestly and stop; do not replace it with a fake trace. A 45-second silent-input watchdog may stop it automatically.
5. Click Record scene. Capture 30 seconds of the real, responding canvas with its built-in SDK status/count watermark. The recording includes no face, camera frame, raw rate or audio. Signal loss ends the clip and marks it interrupted; do not present that as a complete demo.
6. Export to a new folder inside the ignored recordings directory. The app stops the camera before opening Save and writes scene.webm plus summary.json. Verify Camera off, cleared measurements and the hardware camera indicator going out. Record that observation in LIVE_RUN_TEMPLATE.md; automated metadata cannot establish it.
7. Run npm run check-demo -- recordings/your-folder. Replay the actual video and verify its duration/content; a checksum pass does not review footage or prove a camera run. Include it in the DEV draft only after participant approval for public sharing of that breathing-derived artwork and status.

Explain the implementation: two supported metrics, stable/fresh gating, bounded memory, telemetry off, no AI insights. Credit Presage's SDK and disclose Codex assistance. A working practice UI does not replace the required live demonstration.
