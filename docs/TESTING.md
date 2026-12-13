# Testing

```
npm run typecheck
npm test                      # vitest, no network, mock provider and mock LLM only
npm run ponr -- mock-demo --run demo
npm run build && npm run ponr -- scan-secrets dist
```
Real-video tests (`tests/media.real.test.ts`) run only when FFmpeg/FFprobe are available (`PONR_FFMPEG`/`PONR_FFPROBE` or PATH); otherwise they are skipped and a tool-unavailable test runs instead.

Coverage by file: `physics`/`startState`/`compare` (spec Appendix G vectors), `captions` (schema, lint, reasoner/budget with the mock LLM), `runner` (fail-closed, caps, interruption, retry, authorization chain, manual path, secrets, Reactor adapter with a fake fetch), `safety` (no resubmission after failure, review leakage, validate-run, export abort, demo isolation), `scenarios` (exclusions, deterministic report, freeze refusals), `api` (read-only dashboard API, alias-only review queue), `actions` (guided-run action API: full mock chain, typed gates, cross-origin/host/content-type refusals, read-only switch, live synthetic-box refusal), `openai` (adapter with fake fetch).

Mock tests validate the harness. They say nothing about FastPAN2's behaviour.
