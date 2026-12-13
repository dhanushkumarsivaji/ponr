# Implementation report

Completion is **not** 100%: live integration, physical capture, an LLM provider, a pilot runner and seed repeats remain open (see §9, §10, §16).

## 1. Completed functionality
Physics oracle with uncertainty; signed-angle measurement (4-point and direct); capture stillness/free-motion checks; four caption conditions with lint; frozen protocol and batches with excluded slots; hash-chained two-person authorizations; attempt state machine with SUBMITTING-first persistence; retry policy; manual (live-manual) path with reserve-before-generate; reconcile and approve-retry; mock provider; gated Reactor adapter; FFmpeg/FFprobe wrappers; frame extraction; start-state classifier (S1–S7); alias review queue ("reference-label withheld"); optional judge (mock); compare/ledger/summary; static report; checkpoint; validate-run; export with secret scan; pitch data; replay copy; read-only API; 7-view React dashboard; docs.

## 2. Completion status by phase
See `IMPLEMENTATION_PROGRESS.md`.

## 3. Repository structure
`src/core` · `src/captions` · `src/llm` · `src/provider` · `src/eval` · `src/cli/commands` (one file per command) · `src/server` · `src/web` · `tests` (10 files) · `tools/measure.html` · `vendor/pan2` · `experiment/` (only `provider-facts.json` template) · `docs/` · `artifacts/` (git-ignored, regenerable) · `dist/` (build output).

## 4. Architecture decisions
`ARCHITECTURE.md`, `DECISIONS.md`. Notable: modes isolated by directory; pure core; Zod as truth; fail-closed; plain CSS dashboard; no DB/framework; read-only API; Node `execFile` for FFmpeg.

## 5. Test execution results
See `VALIDATION_REPORT.md` (counts there are from commands actually run).

## 6. Build results
`npm run build` (Vite 8): succeeded; bundle ≈ 352 kB JS (106 kB gzip) + 6 kB CSS; no `node:` imports in `dist/`; `scan-secrets dist` clean.

## 7. Mock experiment results (SYNTHETIC, not FastPAN2)
`mock-demo`: B1A 1/1, B1B 7/7, B2 4/4, B3 2/2 accepted. Primary: 10 of 12 completed valid; 1 invalid (initial condition), 1 validity-unknown; of 10 valid, 8 consistent, 2 contradiction, 1 with a physical anomaly. These are produced by scripted mock outcomes to exercise every code path; they say nothing about any model. Validation PASS; checkpoint verified; export 351 files.

## 8. Actual provider integration status
**BLOCKED BY EXTERNAL DEPENDENCY.** Adapter written from secondhand documentation summaries; never run against Reactor. Gated on `status: VERIFIED` and `REACTOR_API_KEY`. Unconfirmed: request body limit (16 vs 64 KiB), `raw` prompt behaviour, frame-0 equality, seed determinism, moderation, credits.

## 9. Unresolved defects / known gaps
No browser UI test. Report opened through the dashboard has broken start-frame images (relative paths not served; the file opened from disk is fine). Token budget unverifiable. Pilot runner and B4 not built. Mac/Linux untested. Reviewer labels are entered via CLI, not in the browser.

## 10. External blockers
Provider verification + key; real box/recordings; FFmpeg install; event credits/rules; LLM decision for REASONER.

## 11. Required credentials
`REACTOR_API_KEY` in `.env` (names in `.env.example`). `LLM_API_KEY`/`LLM_MODEL_ID` only if an LLM adapter is later chosen. No credential is read, printed or stored by this project's tooling.

## 12. Application startup
```
npm install
npm run build && npm run preview     # http://127.0.0.1:4173/#/mock/<runId>/overview
npm run dev                          # http://127.0.0.1:5173
```
## 13. Mock experiment commands
```
npm run ponr -- doctor
npm run ponr -- mock-demo --run demo
npm run ponr -- validate-run --mode mock --run demo
npm run ponr -- scan-secrets artifacts
```
## 14. Live experiment steps once authorized
`EXPERIMENT_GUIDE.md` and `LIVE_INTEGRATION_CHECKLIST.md` (humans type freezes, authorizations, `--approve-live`).

## 15. Competition readiness
`HACKATHON_READINESS_REPORT.md`: ready for a labelled mock demo, not for a live claim.

## 16. Deferred features and reasons
OpenAI adapter now implemented but untested against the real API; VLM judge live (optional, human label is of record); pilot runner (optional per spec); B4 seed repeats (deferred batch); in-browser review entry (API kept read-only); MUI styling (spec says plain CSS); browser E2E (no tool available).

## Deviations from the instructions
Plain CSS instead of MUI (spec); public npmjs via project `.npmrc` (the private feed returned 401; user approved); temporary static ffmpeg/ffprobe outside the project for testing (user approved); the user's "commit frequently" preference was overridden by the project's no-Git rule.
