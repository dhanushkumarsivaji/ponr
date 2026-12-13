# Reactor FastPAN2 provider notes

status: VERIFIED
path: HTTP_CLIP

The status above is the **human smoke-test gate** used by the runner and dashboard. The
REST contract has been reviewed against the FastPAN2 preview documentation. The event account passed one user-approved synthetic smoke test. This verifies the REST path and raw caption round trip for that fixture.

- [FastPAN2 overview](https://docs.reactor.inc/preview/fast-pan2-8q4x2m/overview)
- [FastPAN2 input and result schema](https://docs.reactor.inc/preview/fast-pan2-8q4x2m/schema)
- [FastPAN2 caption guide](https://docs.reactor.inc/preview/fast-pan2-8q4x2m/prompt-guide)
- [FastPAN2 tutorial](https://docs.reactor.inc/preview/fast-pan2-8q4x2m/tutorial)
- [Generations REST API reference](https://docs.reactor.inc/generations/api-reference)

## PONR configuration

Reactor `reactor/fast-pan2` at `https://api.reactor.inc`, with a server-side
`REACTOR_API_KEY`. Use raw prompt mode for all four conditions, a frozen non-negative
integer seed, and 5–20 whole seconds. PONR defaults to 5 seconds. The model-specific
limits are 64 KiB per request and 64 MiB per still, subject to account upload limits.
The general REST guide lists smaller defaults, so record any event-specific restrictions
that affect the smoke request. The provider enforces the 1536 model-token cap. PONR
records the local token check as unverified and never shortens a frozen caption.

Capture extraction scales and crops **before** angles are measured. Inspect the actual
start, before and after frames to confirm the box, pivot, table and geometry survive the
crop. The adapter accepts PNG, JPEG and WebP at the output aspect ratio, uploads the
same measured bytes without stretching or recropping, and records image hashes alongside
the capture's original recording and extracted image hashes. The smoke test preserved the visible conditioning geometry in frame zero, with differences in decoded RGB. Measure each real clip's early frames through the normal workflow.

PONR stores a generation ID before polling. If polling or downloading is interrupted,
resume the same authorized batch to use the saved ID. An ambiguous create response
requires reconciliation. Outputs are selected by their exact names and downloaded with
unauthenticated HTTPS requests. The sanitized result record includes raw response and
caption hashes. The clip and last frame are also hashed. Missing or inconsistent Reactor
evidence prevents a decisive result even when the clip itself can be reviewed.

## Before enabling live experiments

1. A human runs the tutorial's single 5-second smoke generation with the event account.
   Record the latency, provider model, file names, ffprobe results, caption round trip,
   and observations of frame zero. Keep the provider key and signed URLs private.
2. Check for 1248×704, 24 fps, 121 frames, no audio, and matching raw prompt and caption.
   Confirm the box and pivot are still visible. Document any discrepancies.
3. Mark `status: VERIFIED` here after confirming the smoke results. Build and freeze the
   real measurement protocol against these notes and authorize the batch with the
   existing two-person workflow and human-typed live approval.

## Recorded smoke result

- Generation `bf8de35b-d7b6-4952-95cf-ea05075814f1` on December 13, 2026. One approved submission, seed 42, five seconds, using a synthetic box still.
- First successful poll arrived 11.554 seconds after submission began. This includes polling delay.
- Returned prompt and caption matched the submitted SHA-256 after trimming surrounding whitespace. Prompt mode and rewrite status were both `raw`; rewrite reason was null.
- `output.mp4` decoded at 1248 × 704, 24 fps, and 121 frames with no audio. `last_frame.png` was 1248 × 704. The sanitized `result.json` preserves response and caption hashes.
- The frame-zero box silhouette overlapped the uploaded silhouette by 98.71%. Estimated pivot displacement was 0.53 px and apparent tilt differed by 0.08°. The first three frames retained the box, near-fixed corner, and table edge. Frame zero was not pixel-exact.
- Evidence and the verification report were saved under `artifacts/_provider-smoke/bf8de35b-d7b6-4952-95cf-ea05075814f1/`, outside the primary run tree. Account credits, quota, seed determinism, and the quality of real captures remain unverified.
