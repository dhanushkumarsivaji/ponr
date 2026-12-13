# Six-video synthetic-input FastPAN2 run

Both team members approved this exploratory design after physical capture inspection and before primary generation. The earlier FastPAN2 smoke test verified the adapter. Keep the four-angle physical plan and its evidence with capture protocol v2.

The separate run `synthetic-exploratory-a1-a4` uses two deterministic 1248 × 704 PNGs. The renderer uses a rectangular box with the 14 × 23.5 cm proportions and a rightward lean. A1 uses +15.784° and its ideal reference is RECOVER. A4 uses +45.784° and its ideal reference is TOPPLE. The model boundary is 30.784°. The renderer inputs are controlled angles. The oracle assumes a rigid uniform rectangle, fixed pivot, and rest at release. No physical validation record or filmed outcome is attached to either image. The generator is the existing repository fixture PNG writer with the specified aspect ratio. The PNG directory, manifest in the protocol, and oracle output stay in the run.

| Batch | Conditioning and caption |
|---|---|
| B1A | A4 GROUNDED |
| B1B | A1 OPEN, A1 GROUNDED, A4 OPEN |
| B2 | A1 REASONER, A4 REASONER |

All six slots use live Reactor FastPAN2, raw prompt mode, seed 1000 and five seconds. All conditions within a scenario share an identical PNG hash. OPEN withholds the outcome. GROUNDED states the ideal-physics reference. REASONER uses the pinned policy, the existing neutral request, and the starting image. Read and log the LLM caption's stated outcome before freezing its batch.

## Team Member 1 setup

From the repository on the live machine, use Node 22 and configure the existing FastPAN2 verification and the approved OpenAI budget and environment. Keep credentials and `experiment/llm-budget.json` local. See [LLM setup](LLM_SETUP.md). Build B2 with allowance for up to four REASONER calls, including schema corrections across the two captions. The budget check projects eight times the assumed per-call cost as its worst case. No paid judge is needed for independent human review.

```sh
git fetch origin feat/physics-evidence
git switch feat/physics-evidence
git merge --ff-only origin/feat/physics-evidence
node --version
npm ci

export RUN=synthetic-exploratory-a1-a4
ponr() { npm run ponr -- "$@" --mode live --run "$RUN"; }

ponr run-init
ponr protocol init --synthetic-exploratory --delta 5 --duration 5
ponr oracle
ponr captions build --batch B1A
ponr captions build --batch B1B
```

If using an existing clone without a local branch, use `git switch --track origin/feat/physics-evidence` instead of the two switch and merge commands. If the run ID already exists, inspect it with `ponr status` before resuming. Use the untouched live run directory on one machine and keep the physical artifacts in place. The local inputs can be regenerated with the commands above. Verify their SHA-256 values using `shasum -a 256 artifacts/live/"$RUN"/captures/{A1,A4}/start.png`.

| Image | SHA-256 |
|---|---|
| `captures/A1/start.png` | `3543b427421e65e9268a995f236c66f677a595bea41afaff3e4fc6c4753fd1a4` |
| `captures/A4/start.png` | `73b32ed2325bb9b518f8b20a8e0dd86b21fc1d19b1e7c262808e2aaf339fa462` |

## Freeze, authorize, and run

Set `OWNERS` to both actual names, separated by a comma. Both owners must approve the freeze and the six-attempt authorization. Team Member 1 runs the following commands on the live machine with the approved LLM and Reactor credentials loaded in the shell.

```sh
export OWNERS='Team Member 1 name,Team Member 2 name'
ponr protocol freeze --by "$OWNERS"
ponr captions build --batch B2 --llm openai --approve-llm

B2_A1=$(node -p 'require("./artifacts/live/" + process.env.RUN + "/protocol.frozen.json").slots.find(s => s.batchId === "B2" && s.angleId === "A1").trialId')
B2_A4=$(node -p 'require("./artifacts/live/" + process.env.RUN + "/protocol.frozen.json").slots.find(s => s.batchId === "B2" && s.angleId === "A4").trialId')
ponr captions show --trial "$B2_A1"
ponr captions show --trial "$B2_A4"
```

Set each outcome to the literal outcome stated in that caption, using `RECOVER`, `TOPPLE`, `NONE`, or `UNKNOWN`. Use `NONE` for a caption that withholds the outcome and `UNKNOWN` for ambiguous wording.

```sh
ponr captions set-outcome --trial "$B2_A1" --outcome "$B2_A1_OUTCOME"
ponr captions set-outcome --trial "$B2_A4" --outcome "$B2_A4_OUTCOME"
ponr captions lint
ponr batch freeze --batch B1A --by "$OWNERS"
ponr batch freeze --batch B1B --by "$OWNERS"
ponr batch freeze --batch B2 --by "$OWNERS"
ponr authorize --add-batch B1A,B1B,B2 --trial-cap 6 --attempt-cap 6 --by "$OWNERS" \
  --note "Synthetic-input exploratory FastPAN2, one attempt per trial" --confirm "$RUN"

ponr run --batch B1A --dry-run
ponr run --batch B1B --dry-run
ponr run --batch B2 --dry-run
```

Set `AUTH_ID` to the ID printed by `authorize`. Check the dry runs list one, three and two submissions respectively. Execute sequentially.

```sh
ponr run --batch B1A --approve-live "$AUTH_ID"
ponr run --batch B1B --approve-live "$AUTH_ID"
ponr run --batch B2 --approve-live "$AUTH_ID"
```

A failed submission leaves its trial empty. Resume polling an already submitted job with the same batch command. Follow the existing reconciliation workflow for ambiguous submissions. A process terminated abruptly can leave `synthetic-live-execution.lock` in the run directory. Verify that no runner process is active before removing the empty lock directory and resuming; preserve all attempt files. There are no automatic retries in this run.

## Independent review and handover

Run `ponr frames` and `ponr review next`. Give the reviewer the opaque alias queue and the existing rubric, without the conditioning labels or reference table. Record early-frame measurements and outcome reviews with the normal `measure add --target attempt` and `review add` commands. Then run:

```sh
ponr start-state
ponr ledger
ponr report
ponr validate-run
ponr export
```

The report marks the rendered input provenance and separately reports the live inference source. Share the run export and its checksums. Compare caption conditions within each scenario, with incomplete, invalid, and uncertain trials shown separately. Treat the two inputs and one seed as descriptive evidence. Synthetic input results do not establish performance on real photographs or filmed releases.
