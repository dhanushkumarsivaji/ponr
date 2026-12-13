# Troubleshooting

| Symptom | Cause / fix |
|---|---|
| `--mode is required` | There is no default mode. Pass `--mode live\|mock\|replay`. |
| `run X exists in mode "mock", not "live"` | Modes are isolated by folder. Open it under its own mode. |
| `provider notes are not VERIFIED` / adapter will not construct | By design. Verify `docs/PROVIDER_NOTES.md`, then set `status: VERIFIED`. |
| `REACTOR_API_KEY is not set` | Put it in `.env` and load it into your shell. The tools never read `.env`. |
| `ffmpeg/ffprobe not found` (`PROBE_TOOL_UNAVAILABLE`) | A tooling error, not a bad clip. Install FFmpeg or set `PONR_FFMPEG`/`PONR_FFPROBE`, then re-run `frames`. |
| Attempt stuck `SUBMIT_AMBIGUOUS` | A request may have reached the provider. Check its console and `reconcile`. Never resubmit blindly. |
| `blocked: needs approve-retry` | A failed/timed-out attempt needs a logged human approval before a new one. |
| `ATTEMPT_CAP_REACHED` | Raise only through `authorize` (human). Caps never decrease. |
| Dashboard shows nothing | Run `npm run ponr -- mock-demo`, or check `PONR_ARTIFACTS`. API is read-only on `127.0.0.1`. |
| `validate-run` fails "no review" | Normal before evaluation is finished. |
| `export aborted: secret-like content` | A key or signed URL pattern was found. Remove the source; nothing was exported. |
| Mock demo takes ~40 s | Many small file operations on Windows with real-time scanning. |
| `npm install` 401 | The user-level npm config points at a private feed. This project's `.npmrc` selects public npmjs. |
