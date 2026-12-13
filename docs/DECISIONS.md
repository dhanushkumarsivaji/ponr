# DECISIONS

Dated decision log and sign-off table. Times are local session time. "User" = Dhanush Kumar (relayed in the Claude Code session).

## Log

| Date | ID | Decision | Why / evidence |
|---|---|---|---|
| 2026-12-12 | D-RULES | Pre-event coding treated as permitted: "Permission confirmed" stated by the user. Organizer wording NOT supplied. | `docs/EVENT_RULES.md`. Clip sharing and early data capture remain UNKNOWN; nothing is posted or published. |
| 2026-12-12 | D-GIT | No Git operations of any kind. Spec instructions to commit/tag/push are ignored. | User directive §4. `.gitignore` is allowed and exists. |
| 2026-12-12 | D-STACK | TypeScript strict + Node + Zod + Vitest + Vite/React. No Python (Reactor docs describe a Python tutorial script, but plain HTTP is sufficient and the tutorial is not required for the adapter). | Spec §5.2; user §6. |
| 2026-12-12 | D-NPM | Public npmjs selected via project-level `.npmrc` because the user's configured Azure DevOps feed returned 401. | User approved in session. Feed untouched. |
| 2026-12-12 | D-CSS | Dashboard uses plain CSS (spec choice: "no UI or chart library"), not MUI styled components from the user's global preferences. Component folders follow atomic design (atoms/molecules/organisms). | Avoids new dependencies (user §6: no unnecessary dependencies). Revisit if MUI is wanted. |
| 2026-12-12 | D-PILOT | Pilot attempts: authorization kind PILOT exists in the log (cap 2) but the runner does not execute pilot batches. | Pilot is optional (spec D-PILOT). Marked PARTIALLY IMPLEMENTED. |
| 2026-12-13 | D-LLM | **OpenAI chosen** (user). Adapter `src/llm/openai.ts`, Chat Completions, no default model; gated by key, model id, budget file and `--approve-llm`. Earlier text: no LLM provider chosen. The minimum tier needs none. A real LLM adapter is NOT implemented (BLOCKED on this decision and an SDK/key). LLM controls, Reasoner path and judge are implemented and tested against a mock LLM only. | User §10; spec D-LLM "no LLM". |
| 2026-12-12 | D-PROMPT-MODE | Reactor `prompt_mode` is always `raw` so the transmitted caption equals the frozen caption. | Provider notes (secondhand). |
| 2026-12-12 | D-RETRY | A new attempt after FAILED / TIMED_OUT / CANCELLED needs a logged human approval (`approve-retry`). Only the single in-invocation transient retry is automatic. | Prevents duplicate provider submissions on re-runs (advisor review). |
| 2026-12-12 | D-EXCLUDE | Partial batches: `batch freeze --exclude "<trialId>:<reason>"`. Excluded slots stay in the ledger as planned but unattempted. | User §18. The protocol itself is never modified after freezing. |
| 2026-12-12 | D-MANUAL | Manual generation: `import-clip --reserve` creates and authorizes the counted attempt BEFORE the human generates the clip. | User §18. |
| 2026-12-12 | D-REVIEW | Reviews record `referenceWithheld: true` AND `reviewerHadPriorKnowledgeOfSetup`; wording is never "blind". | User §18. |
| 2026-12-12 | D-ASSUME | `SUPPORTED` assumption statuses need a written evidence note (≥ 8 chars) or are downgraded to UNKNOWN. `START_NEAR_REST` comes only from the two capture checks. | User §18: approval ≠ evidence. |
| 2026-12-12 | D-CKPT | Checkpoints protect only PRIMARY batch hashes and the primary hash. A stretch batch's own hash changes when it runs. | Found by the mock demo. |
| 2026-12-12 | D-FIXTURES | Mock fixtures and demo output are scoped to `artifacts/_mock-inputs/<run>/` and the run directory. They never touch `experiment/` or `docs/`. A synthetic box or budget is refused outside mock runs. | Defect found in review: first demo run leaked synthetic files into `experiment/` (removed). |
| 2026-12-12 | D-FFMPEG | Real-video code was verified with temporary static ffmpeg/ffprobe from public npm in the session scratchpad (user approved). Not part of the project. | No system ffmpeg. |

| 2026-12-13 | D-WEBACTIONS | Dashboard can perform the human-run steps (create run, design, captions, freeze, authorize, generate, evaluate, verify) via a localhost POST API. Same core functions and guards as the CLI; two names and typed run id / authorization id still required. Replaces the earlier read-only-API decision for writes only; reads stay GET-only. | User request: interactive actions in the web app. |

## Sign-off table (phases)

Implementation was done in one continuous session; there is no human sign-off yet. Columns are for the human owners.

| Item | Implemented by Claude | Human sign-off |
|---|---|---|
| Phase 0 rules, notes | notes written (UNVERIFIED); rules: user-confirmed | |
| Phase 1 core | yes | |
| Phase 2 physics/capture | yes | |
| Phase 3 captions | yes (Reasoner path mock-only) | |
| Phase 4 provider/runner | yes (Reactor adapter gated) | |
| Phase 5 evaluation | yes (judge mock-only) | |
| Phase 6 ledger/report | yes | |
| Phase 7 dashboard | see IMPLEMENTATION_PROGRESS.md | |
| Phase 8 validation | mock only | |
| Phase 9 stretch | B3 implemented; B4 not | |
| Phase 10 docs | see docs/ | |
| D-SLICE, D-SYNC, D-LLM, D-PILOT, D-BOX, D-TOL, D-RAW | D-SLICE/D-BOX/D-TOL/D-RAW/D-SYNC undecided | |
