# Hackathon readiness report

**Overall: NOT READY for a live experiment. READY for a clearly-labelled mock demonstration.** The tooling is built and tested with synthetic data; every step that touches the real world is still open.

## Ready now
- Mock end-to-end demo (`mock-demo`), dashboard, report, export, validation, secret scanning: run and passing.
- All safety rules enforced in code and tests: mode isolation, authorization chain, SUBMITTING-first, no auto-resubmit, no fallback to mock, reference-label withheld review.

## Blocking (external)
| # | Blocker | Who |
|---|---|---|
| B1 | Provider notes are secondhand and UNVERIFIED; adapter refuses to run | human: read docs, one smoke clip, set VERIFIED |
| B2 | `REACTOR_API_KEY` not available in this environment | human, in `.env` |
| B3 | No real box or recordings; `experiment/box.json` is not yet created | human, per `CAPTURE_PROTOCOL.md` |
| B4 | FFmpeg/FFprobe not installed system-wide | human |
| B5 | Event credits, rate limits, organiser rules on data capture and clip sharing: UNKNOWN | human / organisers |
| B6 | REASONER condition: OpenAI adapter built (untested live); needs key, model id, filled budget file (`docs/LLM_SETUP.md`) | human |

## Decisions still open
D-SLICE (which slice of trials), D-SYNC, D-PILOT (pilot runner not built), D-BOX, D-TOL, D-RAW (`raw` assumed), D-LLM.

## Suggested event-day order
1. Close B1–B5 (≈ the smoke clip). 2. Capture and measure (A1–A4). 3. Freeze protocol/B1A, authorize 1 trial, run, inspect. 4. B1B. 5. Review, ledger, report. 6. Dashboard demo. If anything above stalls, demo the mock run **and say it is synthetic**.

## Do not claim
Any FastPAN2 result, any model-wide finding, "blind" review, or a percentage below N = 10. Nothing here is published; nothing may be posted without organiser permission.
