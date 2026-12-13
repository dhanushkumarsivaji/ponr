# Validation report

Only commands that were actually executed are listed, with their real output summaries. Windows 11, Node v26.13.0, npm 11.20.

| Check | Command | Result |
|---|---|---|
| Dependency install | `npm install` (public npmjs via project `.npmrc`) | succeeded earlier in session |
| Typecheck | `npm run typecheck` | clean (no errors) after the final code edit |
| Unit/integration tests, no ffmpeg env | `npm test` | **10 files passed; 90 tests passed, 2 skipped (92)** |
| Same, with temporary ffmpeg 6.1.1 / ffprobe 4.0.2 (`PONR_FFMPEG`/`PONR_FFPROBE`) | `npm test` | full run: 91 passed, 1 failed (92). The one failure (`safety` demo-isolation) was caused by my writing a temp file into `docs/` mid-run; re-running `tests/safety.test.ts` alone with ffmpeg: **9 passed**. A single clean full run with ffmpeg after that was not repeated. |
| Production build | `npm run build` | succeeded; JS 352 kB (106 kB gzip), CSS 5.9 kB |
| Mock end-to-end | `npm run ponr -- mock-demo --run final-demo` | B1A 1, B1B 7, B2 4, B3 2 accepted; "checkpoint verified"; export 351 files |
| Run validation | `npm run ponr -- validate-run --mode mock --run final-demo` | PASS |
| Ledger/report/export | produced by the demo; `report.html` served 200 (36 kB) | OK |
| Secret scan | `scan-secrets` on `artifacts`, `dist`, `src`, `docs`, `vendor`, `tools` | all clean |
| Secret scan on `tests/` | same | 4 **expected** hits: intentional fake keys in `runner.test.ts` and `safety.test.ts`, used to test detection |
| Local app startup (preview) | `npm run preview` + curl | page 200, JS asset 200; `/api/runs`, `overview`, `ledger`, `oracle`, `captures`, `attempts`, `validation`, `review-queue`, `report` all 200; wrong mode → 404; POST → 405 |
| Local app startup (dev) | `npm run dev` + curl | page served with React-refresh preamble (needed removing the meta CSP; fixed), `/api/runs` 200, `/main.tsx` 200 |
| Servers stopped | by process id (4173, 5199) | done |
| Browser UI smoke test | — | **NOT RUN: no browser tool available.** UI correctness is covered only by typecheck, build, schema-parsing API tests and a geometry unit test |

## Test coverage (files)
`physics` 13 (spec Appendix G vectors) · `startState` 10 · `compare` · `captions` · `runner` 20 · `media.real` 3 (skipped without ffmpeg) · `safety` 9 · `scenarios` 4 · `api` 2 · `geometry` 2.

Scenarios covered: slice (1 trial) and larger batches (7, 4, 2) in the demo; exclusion/partial batch; invalid start state and unknown validity in the demo; failed requests (429, 503-style retry, moderated, model_error, timeout); interrupted submissions (transport error, crash after SUBMITTING, restart polling); manual path; authorization tamper; broken clip hash; planted secret during export; report determinism; demo isolation from `experiment/` and `docs/`.

## Not validated
Anything involving FastPAN2 or Reactor; real recordings and measurements; a real LLM; macOS/Linux; browser rendering; an 8/12/14-trial live run.
