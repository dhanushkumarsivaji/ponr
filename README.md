# PONR — Point of No Return

**Physics-Grounded Reasoning for World Models. Measure. Reason. Simulate. Verify.**

A physics-grounded reasoning and verification toolkit for video world models. PONR uses analytical mechanics to guide FastPAN2 on Reactor and checks whether the generated videos preserve the physical starting conditions and reach the expected outcome. This is an exploratory experiment, not a model-wide benchmark or safety tool.

## Live experiment — judge demo

**[View the interactive experiment report](https://courageous-muffin-5c41f0.netlify.app/)** — six generated videos, captions, frame strips and evaluation results. No installation or API key is required to view the hosted report.

We used synthetic starting images of a uniform 14 × 23.5 cm rectangular box with a critical tipping angle of 30.784°. Two starting angles (15.784° and 45.784°) were tested using OPEN (outcome withheld), REASONER (LLM prediction) and GROUNDED (analytical prediction), with one seed and one generation per cell.

| Caption strategy | A1: 15.784° (expected RECOVER) | A4: 45.784° (expected TOPPLE) |
|---|---|---|
| OPEN | STAYS_TILTED — invalid initial state | TOPPLE — valid, consistent |
| REASONER | TOPPLE — invalid initial state | TOPPLE — valid, consistent; apparent deformation flagged |
| GROUNDED | RECOVER — invalid initial state | TOPPLE — valid, consistent |

- Live FastPAN2 generations completed: **6 of 6**.
- Initial-state validity: **3 of 6**; all three invalid trials failed the early-frame motion check.
- Final-outcome agreement among valid trials: **3 of 3**.
- Reasoner caption predictions correct: **2 of 2**.
- Physical anomaly flagged: **1 of 3 valid trials**.
- Run validation: **PASS**; evidence export verified (158 files) and secret scan clean.

**Key finding:** correct reasoning and a correct final outcome do not guarantee preserved initial conditions. GROUNDED matched both expected endings, but all three strategies had one valid and one invalid trial. No improvement in physical validity was demonstrated.

**Limitations:** synthetic inputs, two angles, one seed, human measurements and AI-assisted reference-label-withheld self-review (not independent or fully blind). The oracle assumes a rigid uniform box, fixed pivot and release from rest. Early-frame classification cannot distinguish all generation artifacts from physics errors. The production caption token budget was not verified. These findings do not establish real-world or model-wide reliability. The freeze and authorization records contain a partner-name placeholder; the approval identity requires separate confirmation without altering the frozen evidence.

Run ID: `synthetic-exploratory-a1-a4` · [Experiment procedure](docs/SYNTHETIC_EXPLORATORY_RUN.md) · [Architecture](docs/ARCHITECTURE.md).

The live artifacts are intentionally excluded from Git. The hosted report is a static viewing copy, while the verified evidence export is maintained separately. Earlier mock-only readiness documents are historical, not the current live-run status.

## Quick start (Node 22+)

```bash
npm install                       # public npmjs via the project .npmrc
npm run typecheck
npm test                          # 80+ tests, no network
npm run ponr -- doctor            # versions, tools, env NAMES only (never values)
npm run ponr -- mock-demo --run demo     # SYNTHETIC end-to-end run (~40 s on Windows)
npm run build                     # dashboard bundle -> dist/
npm run preview                   # http://127.0.0.1:4173  (or: npm run dev)
```

Open `http://127.0.0.1:4173/#/mock/demo/overview`. The URL carries the mode (`#/<mode>/<runId>/<view>`); a run opened under the wrong mode is refused.

FFmpeg/FFprobe are required for real clips (not for the mock demo, which falls back to labelled placeholders). Install them and put them on `PATH`, or set `PONR_FFMPEG` / `PONR_FFPROBE` to the executables. A missing binary is reported as a tooling error, never as a corrupt clip.

## What is in the box

| Area | Where | Notes |
|---|---|---|
| Physics oracle (pure) | `src/core/physics.ts`, `angle.ts`, `startState.ts`, `compare.ts` | θc = atan(w/h), uncertainty interval, free-motion check, conservative reference (UNKNOWN when unsure) |
| Four caption conditions | `src/captions/` | OPEN, REASONER, GROUNDED, CONTRADICTORY; lint; 12 KiB cap |
| Provider layer | `src/provider/` | mock (mock runs only) and a gated Reactor adapter |
| Runner | `src/core/runner.ts` | write SUBMITTING before any job-creating request; never resubmit ambiguous requests |
| Authorization | `src/core/authorize.ts` | hash-chained, two named people, caps only rise |
| Evidence & review | `src/eval/` | opaque aliases, "reference-label withheld" |
| Ledger, report, export | `src/core/ledger.ts`, `report.ts`, `results.ts` | counts as "n of N" |
| Dashboard (7 views) | `src/web/` + `src/server/api.ts` | React + plain CSS, read-only local API |

## Commands

`npm run ponr -- <command> --mode <live|mock|replay> --run <id> [options]`. `--mode` is mandatory (no default).

| Command | Purpose |
|---|---|
| `doctor` | environment summary (no secret values) |
| `hash`, `scan-secrets <dir>` | SHA-256; secret scan (skips `.env` files) |
| `run-init` | create a run directory |
| `plan-angles` | target angles A1–A4 for a box and δ |
| `capture add\|check` | register a recording, check stillness and free motion |
| `measure add` | signed angle from four points or a direct reading (`--target capture\|attempt`) |
| `oracle` | references from measured angles |
| `protocol init\|freeze` | design and freeze (two names) |
| `captions build\|lint\|show\|set-outcome` | caption conditions |
| `batch freeze` | freeze a batch (`--exclude "<trial>:<reason>"`) |
| `authorize` | append a budget authorization (human only) |
| `run --batch <id> [--dry-run] [--approve-live <authId>]` | generate clips |
| `status`, `reconcile`, `approve-retry` | attempt control |
| `import-clip --reserve\|…` | manual (live-manual) path: reserve and authorize before generating |
| `frames`, `start-state`, `review next\|add\|import` | evaluation |
| `compare`, `ledger`, `report`, `checkpoint` | results |
| `validate-run`, `export`, `pitch-data`, `replay create` | integrity and sharing (local only) |
| `mock-demo` | synthetic end-to-end demonstration |

Every step below can also be done from the dashboard: **Experiment → Guided run** (create a run, design, captions, freeze, authorize, dry run, generate, frames, ledger, report, checkpoint, validate, export). Typical live order is in `docs/EXPERIMENT_GUIDE.md`. **Live provider calls, paid LLM calls, freezes and authorizations are run by a human** (`CLAUDE.md` rule 4).

## Configuration reference

| Setting | Where | Meaning |
|---|---|---|
| `REACTOR_API_KEY` | `.env` only | Provider key. Never read, printed or stored by this project's tooling |
| `LLM_API_KEY` (or `OPENAI_API_KEY`), `LLM_MODEL_ID` | `.env` only | OpenAI key and exact model id for REASONER captions/judge (`docs/LLM_SETUP.md`) |
| `PONR_ARTIFACTS` | env | Run root (default `artifacts/`) |
| `PONR_EXPERIMENT_DIR` | env | Box, base scene, budget (default `experiment/`) |
| `PONR_DOCS_DIR`, `PONR_VENDOR_DIR` | env | Overrides used by tests and the mock demo |
| `PONR_NO_FSYNC=1` | env | Skip disk flushes. Tests and the mock demo only |
| `PONR_FFMPEG`, `PONR_FFPROBE` | env | Paths to the executables |
| `experiment/box.json` | file | Measured box (see `docs/CAPTURE_PROTOCOL.md`) |
| `experiment/base_scene.json` | file | Shared scene text for captions |
| `experiment/provider-facts.json` | file | Confirmed provider facts; unknowns stay `"UNKNOWN"` |
| `experiment/llm-budget.json` | file | Dollar cap for any LLM use |

Secrets live in `.env` only. `.env.example` lists names.

## Documents

`docs/CAPTURE_PROTOCOL.md` · `EXPERIMENT_GUIDE.md` · `PROVIDER_INTEGRATION_GUIDE.md` · `PROVIDER_NOTES.md` · `TROUBLESHOOTING.md` · `TESTING.md` · `ARCHITECTURE.md` · `KNOWN_LIMITATIONS.md` · `LIVE_INTEGRATION_CHECKLIST.md` · `COMPETITION_DAY.md` (demo script, pitch outline, submission text, social drafts, judge Q&A, checklist) · `IMPLEMENTATION_PROGRESS.md` · `IMPLEMENTATION_REPORT.md` · `VALIDATION_REPORT.md` · `HACKATHON_READINESS_REPORT.md` · `DECISIONS.md` · `EVENT_RULES.md`

## Attribution

See `NOTICE.md` (PAN2 reasoner policy, Apache-2.0, vendored unchanged; prior art).
