# Provider integration guide

The adapter interface is `src/provider/types.ts`: `prepare`, `submit`, `poll`, `download`, `cancel`. The runner owns all safety (SUBMITTING first, no auto-resubmit of ambiguous requests, caps, authorization).

## Reactor (gated)
`src/provider/reactor.ts` is written only from `docs/PROVIDER_NOTES.md` (secondhand, UNVERIFIED). It refuses to construct unless:
1. `docs/PROVIDER_NOTES.md` contains `status: VERIFIED`, and
2. `REACTOR_API_KEY` is set (in `.env`; the project's tools do not read that file; load it into your shell yourself).

Flow implemented: register file → PUT bytes to the presigned URL (no key) → create generation with `prompt_mode: "raw"` → poll → download `output.mp4`, `last_frame.png`, `result.json`. No idempotency key is sent (none is documented). Signed URLs are never stored.

## To verify (human, once)
Follow "To flip status to VERIFIED" in `PROVIDER_NOTES.md`. Record the 16 KiB vs 64 KiB body limit resolution, whether `raw` returns the caption unchanged, latency, and the frame-0 finding. Then fill `experiment/provider-facts.json`.

## Adding another provider
Implement the interface, add a branch in `select.ts`, cite every request field in a notes file, and add a fake-fetch test like the Reactor one in `tests/runner.test.ts`. Do not invent endpoints or fields.
