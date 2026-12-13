# PONR — project rules for Claude Code

PONR (Point of No Return) — Physics-Grounded Reasoning for World Models. Measure. Reason. Simulate. Verify.
The spec is `docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md`; the event-day order is in
`docs/PONR_HACKATHON_EXECUTION_PLAYBOOK.md`. Read the sections a task names before editing.

## Hard rules (permanent)
1. Never invent a FastPAN2 model identifier, Reactor endpoint, request field, auth contract or capability. Provider code comes only from `docs/PROVIDER_NOTES.md` and `experiment/provider-facts.json`. If a value is missing, stop and ask.
2. Never fabricate, edit, delete or backfill evidence or results. Mock fixtures are labelled SYNTHETIC and are never results.
3. Every run has one mode: live, mock or replay. Commands require `--mode`. A missing or wrong approval exits non-zero. Never fall back to mock. Mock and replay records never satisfy live trials.
4. Never run a live provider call, a paid LLM call, a freeze or an authorization. Print the command and wait. Only a human types approvals and authorization IDs. The dashboard Guided run page performs these same operations when a human clicks and types the gates; Claude Code never drives it or calls /api/action.
5. Never change a frozen protocol or frozen batch. Never raise a cap except through `authorize`, run by a human.
6. Write SUBMITTING to disk before any job-creating request. Never resubmit a request that may have reached the provider. Never regenerate a clip because of what it shows. A new attempt after a failure needs a logged human approval (`approve-retry`), except the single in-invocation transient retry.
7. Review, measurement and judge inputs never include the condition, caption, measured input angle, threshold or reference outcome.
8. Secrets stay in `.env` only. Never read, print, log, store or bundle them. Never store signed URLs. Browser code never touches credentials.
9. Log every attempt, including errors, ambiguous submissions, invalid clips and unknown results.
10. **NO GIT OPERATIONS.** This project is not under version control and must not be: no `git init`, commits, branches, tags, remotes or pushes. A `.gitignore` file is allowed. Nothing is published, deployed or posted.
11. Physical assumptions need written evidence. Human approval never substitutes for evidence; uncertainty is preserved.
12. Human review is "reference-label withheld", never "blind". Record whether the reviewer knew the setup.

## Engineering conventions
- TypeScript strict. Zod schemas under `src/core/schemas` are the source of truth. No `any`.
- Named exports. Pure functions for physics, start-state classification and comparison (no I/O, clock or randomness).
- Atomic JSON writes and append-only JSONL through `src/core/fsio.ts`. Paths go through its safe resolver.
- One file per CLI command under `src/cli/commands`. `src/cli/ponr.ts` is a dispatcher only.
- Call ffmpeg and ffprobe from Node (`execFile`, no shell). A missing binary is a tooling error, never a corrupt clip.
- Python: use `uv` only if ever needed. Python is not required by this project.
- Tests with vitest. No network in tests. Mock provider and mock LLM only, and only in mock runs.
- `src/web` imports only browser-safe modules (schemas, physics). Nothing that reaches `node:fs`.
- Plain CSS for the dashboard (spec choice); no chart or UI library.

## Wording
- Pilot experiment and developer toolkit. Not a benchmark, not a safety tool.
- OPEN is an outcome-withheld configuration that may be outside the official captioning policy.
- GROUNDED tests whether FastPAN2 renders a physically specified outcome.
- Early-frame jumps are initial-condition failures, not physics contradictions.
- Counts as "n of N" with the denominator named. No percentages below N = 10. No model-wide claims.
- Mock tests do not validate FastPAN2's behaviour.

## End of every task
Run `npm run typecheck` and `npm test`, show the output, list files changed, list unknowns and deviations.
