# PONR — handover

**PONR (Point of No Return): Physics-Grounded Reasoning for World Models.** Measure. Reason. Simulate. Verify.
A pilot experiment and developer toolkit that tests whether a video world model (FastPAN2 on Reactor) renders a physically specified outcome for a box tipping about its bottom edge. Not a benchmark, not a safety tool.

## 1. Honest status (read first)
| Area | State |
|---|---|
| Harness, physics oracle, ledger, reports, dashboard | Built and tested **with mock data only** |
| Real FastPAN2 / Reactor call | **Never made.** Adapter written from secondhand doc summaries, gated until a human sets `status: VERIFIED` in `docs/PROVIDER_NOTES.md` and `REACTOR_API_KEY` is set |
| Physical capture (real box, recordings, measurements) | **Not done.** Needs the human |
| OpenAI (REASONER captions, judge) | Adapter built, **tested with a fake fetch only**; needs key, model id, `experiment/llm-budget.json` |
| Browser UI | Built and served; **no browser-based test was run** (API/schema/build/HTTP tests only) |
| Pilot runner, seed repeats (B4) | Not implemented |
| Results | **None exist.** Every number seen so far comes from synthetic mock runs |

Overall: ready for a clearly-labelled mock demonstration; **not ready for a live claim**.

## 2. What it does
1. **Measure**: physics oracle: tipping angle θc = atan(w/h) with uncertainty interval; four start angles A1–A4 around it; signed-angle measurement from images; stillness and free-motion checks; conservative reference (UNKNOWN when unsure).
2. **Reason**: four caption conditions (OPEN, REASONER, GROUNDED, CONTRADICTORY), linted; frozen protocol and batches; hash-chained two-person authorizations.
3. **Simulate**: runner with a mock provider and a gated Reactor adapter; attempt state machine (SUBMITTING is written before any job-creating request; ambiguous submissions are never auto-resubmitted; one transient retry; other retries need a logged human approval).
4. **Verify**: frame extraction, start-state classifier (S1–S7), reference-label-withheld review with opaque aliases, comparison, ledger and summary ("n of N" counts), static report, checkpoint, validation, export with a secret scan.

## 3. Key rules (full list in `CLAUDE.md`)
No invented provider facts; no fabricated or edited evidence; every run has one mode (live | mock | replay) with no fallback; Claude never runs live/paid calls, freezes or authorizations; frozen protocol/batches never change; reviews are "reference-label withheld", never "blind"; secrets only in `.env`; **no Git operations**; live runs are never deleted by the tool.

## 4. How to run
See `SETUP.md`. Quick: `npm install` → `npm test` → `npm run ponr -- mock-demo --run demo` → `npm run build` → `npm run preview` → http://127.0.0.1:4173.

## 5. Dashboard
Landing (start a run; demo/live) → per-run pages under 4 menu links: **Overview**, **Experiment** (Workspace, **Guided run**, Physics), **Results** (Results, Comparison lab), **Evidence** (Review, Explorer). Light/dark toggle. Guided run performs the human steps via a localhost POST API (`src/server/actions.ts`): create run, design, captions, freeze, authorize, dry run, generate, frames, ledger, report, checkpoint, validate, export, approve-retry/reconcile, delete demo runs. Review labels can be saved in the browser. Same core functions and guards as the CLI; two names, typed run id and typed authorization id still required. `PONR_READONLY=1` disables actions. Capture (recordings, clicking points) is not in the app: use `tools/measure.html` and the CLI.

## 6. Repository map
```
CLAUDE.md  NOTICE.md  README.md  SETUP.md  HANDOVER.md  package.json  tsconfig.json  vite.config.ts  vitest.config.ts  .npmrc  .gitignore  .env.example
src/core      schemas (Zod), physics, angle, startState, compare, fsio, hashing, runDir, authorize, attempts, runner, manual path, ledger, report, results, fixtures, demo
src/captions  caption schema, templates, lint, build, ops, reasoner
src/llm       types, mock, openai
src/provider  types, mock, reactor (gated), select
src/eval      rubric, frames, review, judge
src/cli       ponr.ts dispatcher + one file per command in commands/
src/server    api.ts (GET reads), actions.ts (POST actions, state, jobs)
src/web       React + plain CSS: atoms, molecules, organisms, views, lib
tests         12 test files (vitest; no network)
tools         measure.html (click four points, prints --points)
vendor/pan2   official reasoner policy, unchanged, hash-checked, Apache-2.0
experiment    provider-facts.json (UNKNOWN template), llm-budget.example.json
docs          see section 7
```
Generated and not shipped in the zip: `node_modules/`, `dist/`, `artifacts/`, `.env`.

## 7. Documents
| File | Purpose |
|---|---|
| `SETUP.md` | install, check, secrets, going live |
| `README.md` | overview, commands, config reference |
| `docs/IMPLEMENTATION_REPORT.md`, `IMPLEMENTATION_PROGRESS.md`, `VALIDATION_REPORT.md`, `HACKATHON_READINESS_REPORT.md` | status and evidence of what was run |
| `docs/ARCHITECTURE.md`, `DECISIONS.md` | design and the decision log |
| `docs/KNOWN_LIMITATIONS.md`, `LIMITATIONS.md` | honest gaps; scientific limits |
| `docs/LIVE_INTEGRATION_CHECKLIST.md`, `EXPERIMENT_GUIDE.md`, `CAPTURE_PROTOCOL.md` | doing the real experiment |
| `docs/PROVIDER_NOTES.md`, `PROVIDER_INTEGRATION_GUIDE.md`, `LLM_SETUP.md` | provider facts (unverified) and integration |
| `docs/TESTING.md`, `TROUBLESHOOTING.md`, `EVENT_RULES.md` | testing, fixes, event rules |
| `docs/COMPETITION_DAY.md` | demo script, pitch outline, submission text, social drafts (drafts only), judge Q&A, checklist |
| `docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md`, `PONR_HACKATHON_EXECUTION_PLAYBOOK.md` | original specs (supplied by the user) |

## 8. Decisions worth knowing
Plain CSS instead of MUI (spec); public npmjs via project `.npmrc`; OpenAI chosen as LLM provider; Reactor `prompt_mode` always `raw`; request body limit conflict (16 vs 64 KiB) resolved to 16; dashboard may perform human steps via a local POST API; demo runs are deletable, live runs are not. Full table: `docs/DECISIONS.md`.

## 9. Open items / next steps
1. Verify `docs/PROVIDER_NOTES.md` against the Reactor docs, run one clip by hand, set `status: VERIFIED`.
2. Obtain `REACTOR_API_KEY`; install FFmpeg.
3. Confirm event rules on data capture and sharing (`docs/EVENT_RULES.md` is user-relayed only).
4. Build the real box, film A1–A4, measure, `capture check`, `oracle`.
5. Optional: fill `experiment/llm-budget.json` and set OpenAI env for REASONER captions.
6. Run B1A (1 trial) first, inspect, then B1B; review; ledger; report; validate; export.
7. Decide: pilot runner, B4 seed repeats, browser UI test, token budget check, report images in the dashboard.

## 10. Known defects
Report opened through the dashboard shows broken start-frame images (open the file from disk instead). Mock demo takes ~40 s on Windows. Only Windows was exercised. Full list: `docs/KNOWN_LIMITATIONS.md`.

## 11. Last verified checks
See `docs/VALIDATION_REPORT.md` for the commands that were actually run and their results. The final pre-zip results are in the message that delivered this archive.
