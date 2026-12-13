# Implementation progress

States: IMPLEMENTED · IMPLEMENTED AND TESTED · PARTIALLY IMPLEMENTED · BLOCKED BY EXTERNAL DEPENDENCY · NOT IMPLEMENTED. "Tested" means mock/unit tests only; nothing has run against FastPAN2.

| Phase | Scope | State |
|---|---|---|
| 0 | Rules, event rules, provider notes, decisions, project CLAUDE.md | IMPLEMENTED (provider notes are UNVERIFIED secondhand; event permission is user-relayed) |
| 1 | Core: schemas, hashing, atomic JSON/JSONL, run modes, authorization chain, attempt lifecycle | IMPLEMENTED AND TESTED |
| 2 | Physics oracle, angle measurement, capture checks, oracle, `tools/measure.html`, capture protocol | IMPLEMENTED AND TESTED (physical capture itself: BLOCKED BY EXTERNAL DEPENDENCY, needs the real box) |
| 3 | Captions (4 conditions), lint, reasoner path with budget | IMPLEMENTED AND TESTED with a mock LLM; live reasoner BLOCKED (no LLM decision/adapter) |
| 4 | Provider layer, runner, manual path, reconcile, retry policy | IMPLEMENTED AND TESTED with the mock provider; Reactor adapter IMPLEMENTED, gated, tested only with a fake fetch; live use BLOCKED BY EXTERNAL DEPENDENCY |
| 5 | Frames, start-state, alias review, optional judge | IMPLEMENTED AND TESTED (judge mock only) |
| 6 | Compare, ledger, summary, report, checkpoint, validate-run, export, pitch-data | IMPLEMENTED AND TESTED |
| 7 | Dashboard, 7 views, read-only API | IMPLEMENTED AND TESTED at API/schema/build/HTTP level; no browser UI test |
| 8 | Scenario validation (mock) | IMPLEMENTED AND TESTED for the cases listed in VALIDATION_REPORT |
| 9 | Stretch: B3 contradiction; B4 seed repeats | B3 IMPLEMENTED AND TESTED (mock); B4 NOT IMPLEMENTED; pilot runner NOT IMPLEMENTED |
| 10 | Docs and competition material | IMPLEMENTED |

## Fixed during the session (defects found by running things)
Mock demo leaking fixtures into `experiment/`; re-run resubmitting failed trials; missing ffmpeg misclassified as a corrupt clip; B-frame timestamp ordering; checkpoint protecting a stretch batch; dry-run doing an upload; dashboard schema rejecting `undefined` attempt fields; wrong rotation direction in the physics illustration; dev-server CSP blocking the React preamble; scanner opening `.env` files; `status` ignoring logged retry approvals; review view linking to reference-revealing views.
