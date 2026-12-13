# Known limitations

## Scientific (also shown in the report and dashboard)
See `docs/LIMITATIONS.md` (generated, 17 statements). In short: one box, four angles, few clips; no model-wide claims; "reference-label withheld", not blind; start-state checks cover only the first three frames; OPEN may be outside the official captioning policy; GROUNDED tests rendering of a specified outcome, not independent physical understanding.

## Implementation (honest status)
- **No live evidence exists.** No FastPAN2 call, no physical capture, no real results. Everything run so far is SYNTHETIC mock data.
- **Reactor adapter is untested against the real service** and gated (`status: UNVERIFIED`). Its contents are from secondhand summaries of the docs; the 16 vs 64 KiB request limit conflict is unresolved (16 KiB enforced).
- **Idempotency and job lookup are absent** in the documented API, so an ambiguous submission can only be reconciled manually.
- **OpenAI adapter exists but is untested against the real API** (fake-fetch tests only; see `docs/LLM_SETUP.md`). It needs your key, an explicit model id, and a filled `experiment/llm-budget.json`. REASONER captions (B2) and the judge work in live runs only after that.
- **Pilot runner**: the PILOT authorization kind exists (cap 2) but no pilot command executes it. Seed-repeat batch B4 is not implemented.
- **Caption token budget** cannot be verified (no tokenizer): flagged `TOKEN_BUDGET_UNVERIFIED`.
- **Dashboard** actions (Guided run) were verified by API-level tests in mock mode only (no browser, no live provider). The page that can spend credits (live Generate) has never been exercised. It was verified by API, schema and build tests; **no browser-based UI test was run** (no browser tool available). Review labels can be saved in the browser (or via `review import`). Physical capture (recordings, clicking measurement points) and early-frame measurements are not in the web app: use `tools/measure.html` and the CLI.
- **Dashboard uses plain CSS** (spec choice) instead of MUI.
- Windows-only behaviour was exercised; macOS/Linux untested.
- FFmpeg is not bundled; real-video tests used temporary static builds outside the project.
- `mock-demo` takes ~40 s on Windows because of many small file operations.
