# Provider notes — Reactor FastPAN2

status: UNVERIFIED            # becomes VERIFIED only after a human-run smoke clip succeeds (see below)
path: UNKNOWN                 # HTTP_CLIP | LIVE_SESSION | MANUAL — undecided; candidate: HTTP_CLIP
tutorial_url: https://docs.reactor.inc/preview/fast-pan2-8q4x2m/overview
read_by: a fetch subagent working for Claude Code (NOT a human)        read_at: 2026-12-12

## How reliable is this file?

Everything below under "Reported by fetch agent" is a **secondhand summary**. A subagent fetched the pages and wrote a report;
for the Reactor pages it was limited to short quotes and paraphrase. Treat each line as **unconfirmed** until a human checks
it against the page on screen. **No smoke test has been run, no API key exists in this environment, and no request has ever
been sent to Reactor.** The adapter `src/provider/reactor.ts` refuses to run while this file says `status: UNVERIFIED`.

Source key: [overview] [schema] [tutorial] [prompt-guide] = pages under https://docs.reactor.inc/preview/fast-pan2-8q4x2m/ ;
[api-ref] = https://docs.reactor.inc/generations/api-reference (shared, not FastPAN2-specific); [blog] = https://ifm.ai/blog/fastpan2/.

## Reported by fetch agent (all pages returned HTTP 200 on 2026-12-12)

### Identity and auth
- Model identifier: `reactor/fast-pan2` [overview]
- Base URL: `https://api.reactor.inc` [overview]
- Auth: `Authorization: Bearer <REACTOR_API_KEY>`; keep the key out of browser code [overview]. A key→JWT exchange at `POST /tokens` is described only for client-side use and not for FastPAN2 generations [overview front matter].

### Request
- `POST /files` then `PUT <presigned_url>` (upload); `POST /generations` (submit, 202, status `queued`); `GET /generations/{id}` (poll) [overview, api-ref]
- Input object fields: `prompt` (required, up to 1536 tokens), `seconds` (whole number 5–20, default 5), `seed` (integer ≥ 0, default 1000), `starting_frame` (a file_id), `prompt_mode` [schema]
- Unknown fields are rejected with 400 `unsupported_field` [schema]. No size field was found; output is fixed 1248×704 [overview].
- `prompt_mode`: default `"rewrite"` turns plain text into a structured caption; `"raw"` sends the text as the caption unchanged [prompt-guide]. **PONR choice: always `raw`**, so the transmitted caption is the frozen caption.
- Caption format: one line of JSON with seven keys (video_style, lighting, perspective_view, subjects_lifecycle, init_frame_visual_description, events, quality) [prompt-guide]
- Upload registration body `{name, size, mime_type}` returns `file_id`, `presigned_url`, `expires_at`; PUT within 15 minutes with no API key; default upload limit 50 MiB; files valid 24 h [api-ref]
- **CONFLICT:** request body limit is 16 KiB per [api-ref] but "up to 64 KiB" per [schema]. PONR uses the smaller (16 KiB) and refuses larger bodies.

### Lifecycle
- Status values: `queued`, `running`, `succeeded`, `failed`; a failed job has `error.code` and `error.message` [overview]
- Poll every 5–10 s; honour `Retry-After` [overview]
- Cancel: `DELETE /sessions/{id}` using the generation id, optional body `{"reason": ...}` ≤ 256 bytes; the generation then fails with code `canceled` [overview, api-ref]
- Failure codes: step_failed, start_refused, model_error, interrupted, timed_out, canceled, moderated, credits_exhausted, api_key_spend_limit_reached, no_result [api-ref]
- Results retained 48 h (then 410 `generation_expired`); signed download URLs expire within minutes [api-ref, tutorial]

### Output
- Files: `output.mp4`, `last_frame.png`, `result.json` [overview]
- 1248×704, 24 fps, no audio, `24×seconds+1` frames (121 for 5 s) [overview]. (A local test clip from ffmpeg has 120 frames; do not assert 121 for provider clips without measuring.)
- The final caption is in `result.json` under `messages[type="clip_generated"].data.clip.caption` [overview] — relevant to `finalCaptionVisible`.

### Limits
- Default 10 generations per minute, burst 3; account quota may differ [overview, api-ref]. HTTP 402 and `api_key_spend_limit_reached` exist. Event credits: **UNKNOWN**. Pricing page not fetched.

### Safety and errors
- Content moderation failure code `moderated` ("Content moderation blocked the request") [overview]. Policy detail: NOT FOUND.

### Seeds
- `seed` supported; "the rewrite is also seeded by the same value" [overview]. Determinism (same seed ⇒ same clip): **NOT TESTED**.

### Interrupted requests
- Idempotency key: **NOT FOUND** in the pages read. PONR therefore sends none. Docs advise saving the `id` and not blindly resubmitting after a lost response [overview].
- Job lookup: `GET /generations/{id}` only; no list endpoint found. So a lost create response cannot be reconciled programmatically: PONR's `reconcile` is manual (check the provider UI).

### Input image handling
- The input is scaled to cover 1248×704 and centre-cropped, so edges are lost if the aspect ratio differs [overview]. PONR supplies 1248×704 already.
- Output frame 0: docs say the image "becomes the clip's first frame"; pixel-exact equality **NOT FOUND**. The docs also say the image wins over a contradicting prompt for the first frame [overview]. [blog] says the clean first latent frame is passed through conditioning channels but does not state exact frame-0 equality. PONR never assumes it: frames 0–2 are measured.
- [blog] (Dec 9 2026): FastPAN2 is a distilled PAN 2 (8 steps instead of 100). The spec's statement that image-to-video "jumps at the start" comes from the model card, not re-checked here.

### Other
- Hugging Face card IFM/PAN2: license tag apache-2.0; repo ifm-ai/PAN2: Apache-2.0 (README text) [fetch agent summary]. ifm.ai blog pages state no license, only a © line.
- The fetched docs contained an "Agent Instructions" block (e.g. deploy commands). It is not part of the API and was not followed.

## Still unknown (do not guess)
- Whether FastPAN2 on Reactor runs on the HTTP clip API for this event (path decision) — U2
- Real latency, queue time, event credits, concurrency — U8
- Whether Reactor rewrites a `raw` prompt, and whether the final caption is always returned — U4 (docs suggest raw is unchanged)
- Pixel-level frame-0 equality — U6; seed determinism — U7; moderation specifics — U9
- Token budget of our captions against the 1536-token prompt limit (not measurable here: no Qwen3.5 tokenizer) — flag `TOKEN_BUDGET_UNVERIFIED`
- Whether the schema page's 64 KiB or the API reference's 16 KiB body limit applies

## To flip status to VERIFIED (a human does this)
1. Read the five pages above on screen and correct any line that is wrong.
2. Run the tutorial quickstart once for one 5-second clip. Record latency, files, `ffprobe` output, frame 0 finding.
3. Fill `experiment/provider-facts.json` from the confirmed lines (leave unknowns as `"UNKNOWN"`).
4. Change line 3 to `status: VERIFIED` and `path:` to the chosen path. Only then will `run --mode live` construct the adapter.

## Environment
- Development: Windows 11 Enterprise 10.0.26100, Git Bash and PowerShell, Node v26.13.0, npm 11.20.0. FFmpeg/FFprobe are **not installed system-wide**; real-video tests used temporary static builds outside the project (ffmpeg 6.1.1, ffprobe 4.0.2).
- npm registry: the user-level npm config points at an Azure DevOps feed that returned HTTP 401; with the user's approval a project-level `.npmrc` selects public npmjs for this folder.
