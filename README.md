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

## System architecture

The diagram follows the actual six-video live run, from controlled inputs to the public judge report. The dashed connections carry reference or provenance data rather than video.

```mermaid
flowchart TD
    subgraph DESIGN["1 · MEASURE — Controlled experiment"]
        direction LR
        BOX["Box geometry<br/>14 × 23.5 cm<br/>Rigid, uniform, fixed pivot"]
        INPUT["Synthetic starting PNGs<br/>A1: 15.784° · A4: 45.784°<br/>1248 × 704"]
        ORACLE["Physics oracle<br/>θc = atan(w/h) = 30.784°<br/>A1 RECOVER · A4 TOPPLE"]
        PLAN["Frozen protocol<br/>2 angles × 3 strategies<br/>Seed 1000 · 5 s · six trials"]
        BOX --> INPUT
        BOX --> ORACLE
        INPUT --> PLAN
    end

    subgraph CAPTIONS["2 · REASON — Three caption strategies"]
        direction LR
        OPEN["OPEN<br/>Neutral release-from-rest caption<br/>Outcome withheld"]
        REASONER["REASONER<br/>OpenAI vision-capable LLM<br/>Pinned PAN2 caption policy"]
        GROUND["GROUNDED<br/>Deterministic caption<br/>Uses physics oracle outcome"]
        PACK["Caption records<br/>Structured scene + events<br/>Lint · hash · freeze batches"]
        OPEN --> PACK
        REASONER --> PACK
        GROUND --> PACK
    end
    PLAN --> OPEN
    PLAN --> REASONER
    PLAN --> GROUND
    ORACLE -. "expected outcome" .-> GROUND

    subgraph GENERATE["3 · SIMULATE — Live FastPAN2"]
        direction LR
        AUTH["Human authorization<br/>Six-attempt cap · dry run"]
        RUNNER["TypeScript runner<br/>Attempt states · no blind retries<br/>Reactor provider adapter"]
        MODEL["Reactor-hosted FastPAN2<br/>Starting PNG + raw caption<br/>Matched generation settings"]
        CLIP["Six generated MP4s<br/>Provider and attempt records<br/>6 of 6 completed"]
        AUTH --> RUNNER --> MODEL --> CLIP
    end
    PACK --> AUTH
    INPUT -. "same image within each angle" .-> MODEL

    subgraph EVALUATE["4 · VERIFY — Separate validity from outcome"]
        direction LR
        FRAMES["FFmpeg / FFprobe<br/>Early frames 0, 1, 2<br/>Frame strips + timestamps"]
        MEASURE["Human four-point measurements<br/>Table direction + box long edge<br/>18 signed angles · uncertainty"]
        START["Deterministic start-state classifier<br/>Expected early free motion<br/>PRESERVED / NOT_PRESERVED / UNCERTAIN"]
        REVIEW["Reference-label-withheld human review<br/>Opaque aliases · AI-assisted<br/>Outcome + scene flags + anomalies"]
        COMPARE{"Compare and classify<br/>Initial state + scene validity<br/>Observed vs oracle outcome"}
        FRAMES --> MEASURE --> START --> COMPARE
        FRAMES --> REVIEW --> COMPARE
    end
    CLIP --> FRAMES
    ORACLE -. "reference outcome" .-> COMPARE
    PLAN -. "conditioning and tolerances" .-> START

    subgraph RESULTS["5 · RESULTS — Trial-level evidence"]
        direction LR
        VALID["3 valid trials<br/>3 consistent final outcomes<br/>1 physical anomaly flagged"]
        INVALID["3 invalid trials<br/>Initial-state checks failed<br/>Not counted as contradictions"]
        LEDGER["Evidence ledger + summary<br/>All six attempts retained<br/>Per-condition denominators"]
        VALID --> LEDGER
        INVALID --> LEDGER
    end
    COMPARE --> VALID
    COMPARE --> INVALID

    subgraph DELIVERY["6 · SHARE — Reproducible outputs"]
        direction LR
        CHECK["validate-run: PASS<br/>SHA-256 integrity checks"]
        EXPORT["Verified evidence export<br/>158 files · secret scan clean"]
        DASH["Local React dashboard<br/>Node read API + guarded actions"]
        REPORT["Static HTML report<br/>Videos · captions · results<br/>Public Netlify judge demo"]
        CHECK --> EXPORT
    end
    LEDGER --> CHECK
    LEDGER --> DASH
    LEDGER --> REPORT
    CLIP -. "local media" .-> REPORT

    classDef input fill:#e8f1ff,stroke:#3666a6,color:#142f56
    classDef reason fill:#f1eaff,stroke:#7955aa,color:#392361
    classDef external fill:#fff1dc,stroke:#b77924,color:#603c12
    classDef verify fill:#e0f4f3,stroke:#398a87,color:#154d4b
    classDef valid fill:#e2f5e9,stroke:#318753,color:#174d2e
    classDef invalid fill:#fff0ee,stroke:#b95147,color:#742b25
    class BOX,INPUT,ORACLE,PLAN input
    class OPEN,REASONER,GROUND,PACK reason
    class MODEL external
    class FRAMES,MEASURE,START,REVIEW,COMPARE verify
    class VALID,CHECK,EXPORT valid
    class INVALID invalid
```

**Demo reading order:** follow the numbered stages. PONR supplies analytical reference outcomes and optional caption guidance, but it does not modify or train FastPAN2. The verification stage is a separate post-generation check; it does not regenerate failed clips. The live run used three caption conditions; the optional CONTRADICTORY condition in the general toolkit was not used.

[Technical architecture and module map](docs/ARCHITECTURE.md) · [Open the live experiment report](https://courageous-muffin-5c41f0.netlify.app/).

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
