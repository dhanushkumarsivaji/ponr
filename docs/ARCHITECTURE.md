# Architecture

For the six-video live-run architecture diagram, see [System architecture in the README](../README.md#system-architecture). The diagram below describes the broader toolkit, including physical capture and the optional CONTRADICTORY condition, which were not used in the synthetic exploratory live run. See [the actual run procedure](SYNTHETIC_EXPLORATORY_RUN.md).

```
 physical recordings ──► capture add / measure / capture check ──► oracle (references, UNKNOWN when unsure)
                                                                        │
 protocol init ─► captions (OPEN/REASONER/GROUNDED/CONTRADICTORY) ─► protocol freeze ─► batch freeze ─► authorize (human)
                                                                                                          │
                                       provider (mock | gated Reactor) ◄── runner (SUBMITTING first, caps, retry policy)
                                                                                │ clips + attempt records (JSON/JSONL, SHA-256)
 frames ─► start-state (S1–S7) ─► human review (aliases) ─► compare ─► ledger.json / summary.json ─► report.html / export / pitch-data
                                                                                │
                                                      read-only API (src/server/api.ts) ─► React dashboard (src/web)
```

## Principles
- **Run modes are directories**: `artifacts/<live|mock|replay>/<runId>/`. Opening a run under the wrong mode throws. Mock/replay records never satisfy live trials.
- **Evidence is append-only or atomic**: `fsio.ts` provides atomic JSON writes and append-only JSONL; paths go through `safeJoin`.
- **Pure core**: physics, start-state classification and comparison have no I/O, clock or randomness; Zod schemas are the source of truth.
- **Fail closed**: missing mode, authorization, verified provider notes, or key stops the run. There is no fallback to mock.
- **Separation**: `src/web` imports only browser-safe modules (schemas, physics). Reads are a GET-only API (traversal-safe; review endpoints return aliases and media only). Writes are a separate localhost action API (`src/server/actions.ts`): POST + JSON only, same-origin and localhost-Host checks, one job per run, same core functions as the CLI so every guard is identical; `PONR_READONLY=1` disables it. Credentials stay in the server process environment and are never returned.

## Modules
`src/core` (schemas, physics, fsio, hashing, run dir, authorize, attempts, runner, manual path, ledger, report, results, fixtures) · `src/captions` · `src/llm` (mock and OpenAI integration) · `src/provider` · `src/eval` · `src/cli` (one file per command; `ponr.ts` dispatches) · `src/server` · `src/web` (atoms → molecules → organisms → views, plain CSS) · `tools/measure.html` · `vendor/pan2` (official reasoner policy, unchanged, hash-checked).

## Live-run data flow

| Stage | Inputs | Outputs |
|---|---|---|
| Measure | Box dimensions, synthetic PNGs, release assumptions | Analytical threshold and reference outcomes; frozen trial design |
| Reason | Shared scene, controlled starting image, pinned reasoner policy or oracle outcome | OPEN, REASONER and GROUNDED caption records; linted, hashed batches |
| Simulate | Approved trial cap, frozen batches, raw captions and PNGs | Reactor FastPAN2 clips and attempt provenance |
| Verify | FFmpeg early frames, human angle measurements and outcome reviews | Start-state classification, scene validity, outcome comparison and separate anomaly flags |
| Report | All attempts and classifications | Ledger, summary, local dashboard, static HTML report and verified evidence export |

The hosted judge report is a static copy with its media assets, not a deployed generation backend. Paid calls and credentials remain local. The run used human measurements and AI-assisted self-review; the deterministic classifier and reporting are automated. There is no automatic feedback or regeneration loop in this run.

## Attempt state machine
`PLANNED → SUBMITTING → SUBMITTED → SUCCEEDED | FAILED | TIMED_OUT | CANCELLED`; `SUBMITTING → SUBMIT_AMBIGUOUS → (human reconcile) → SUBMITTED | NOT_RECEIVED`.

## Dashboard views
Overview · Experiment workspace · Guided run (human-clicked steps) · Physics (what-if) · Comparison lab · Evidence review (alias-only) · Results · Evidence explorer (unblinded). The browser computes no verdicts or counts; it renders `summary.json` and `ledger.json`.
