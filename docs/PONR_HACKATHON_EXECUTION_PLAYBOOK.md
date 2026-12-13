# PONR_HACKATHON_EXECUTION_PLAYBOOK.md

**PONR — Physics-Grounded Reasoning for World Models**
**Use:** the event-day guide. Sunday 13 December 2026. Hacking 9:50 AM, feature freeze 2:30 PM, submit by 4:40 PM, deadline 5:00 PM (PST).
**Reference:** `PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md`, called "the spec" below. This playbook gives the order. The spec gives the detail.
**Status:** Plan only. Nothing here has been built or run.

---

## 1. The day in one page

**Goal.** A real, honest evidence ledger for one box at four angles, with FastPAN2 clips under OPEN and GROUNDED captions (8 trials). More only if time allows.

**Order.** One complete real trial first. Then widen.

| Step | What | Done when |
|---|---|---|
| 1 | Provider smoke test | One real FastPAN2 clip saved and probed |
| 2 | One complete real trial (batch B1A) | Its row is in the ledger and the report |
| 3 | Four-angle capture and oracle | Four valid captures with references |
| 4 | All template captions and the bounded runner | B1B frozen, authorized and submitted |
| 5 | Complete experiment and review | Every B1 clip measured, reviewed, compared |
| 6 | Results and evidence export | `validate-run` and `export` pass |
| 7 | Optional contradictory-caption trials (B3) | Two more trials, primary hashes unchanged |
| 8 | Submission | Form confirmed by 4:40 |

**Never skip:** the physics oracle, real FastPAN2 clips, reference-label isolation, matched controls, provenance, logging every attempt.

**First to drop when late:** seed repeats, second evaluator, extra providers, web review views, dashboard extras, extra export formats, advanced CLI commands, VLM judge, Reasoner batch (B2), contradiction batch (B3).

**Ten rules for the day:**

1. No guessed Reactor or FastPAN2 detail. Provider code comes from `docs/PROVIDER_NOTES.md` only.
2. Every run has one mode. Commands need `--mode`. Missing approval means the command fails. Nothing falls back to mock.
3. Freeze the protocol, then each batch, before it runs. Frozen files never change.
4. Each batch needs a budget authorization signed by both owners. So does any cap increase.
5. A human types every approval and authorization ID. Claude Code prints commands and stops.
6. Never regenerate a clip for its content. Never resubmit a request that may have reached the provider.
7. Reviewers and the judge never see the condition, caption, input angle, threshold or reference.
8. Every attempt stays on disk and in the counts.
9. No push, no post, no paid call without approval.
10. Feature freeze at 2:30. Submit at 4:40 whatever the state.

---

## 2. Before 9:50 (no project code unless organizers allow it in writing)

- [ ] Environment checks pass on each laptop. Note the operating system and shell.

```text
node -v
npm -v
git --version
ffmpeg -version
ffprobe -version
claude --version
```

- [ ] Materials: rigid box (width-to-height near 0.5), ruler, tape, phone level app or protractor, phone stand, plain backdrop, steady light.
- [ ] Box measured: width, height, to the millimetre.
- [ ] Both documents on each laptop. Kickoff questions (spec Appendix E) ready.
- [ ] Decisions written down: D-SLICE (slice as B1A or as a pilot clip), D-LLM (provider, models, dollar cap, or "no LLM"), D-SYNC (shared private remote or one build machine), D-TOL (default tolerances), D-RAW.
- [ ] If an LLM will be used: `experiment/llm-budget.json` values ready (dollar cap, prices from the provider's pricing page, assumed maximum cost per call).
- [ ] Ask organizers: pre-written code, coding agents, data capture before 9:50, public clip sharing, when X views are counted.
- [ ] Ask Reactor: slug, path, input fields, caption handling, seeds, quota, idempotency keys, job lookup, image resizing, whether frame 0 is the input image.

---

## 3. Roles

| Owner | Builds | Operates |
|---|---|---|
| **A** (integration) | Captions, provider adapter, attempts, authorization, runner, LLM path | Smoke test, live runs, reconciliation |
| **B** (physics and evidence) | Core, physics, capture, start state, review, comparison, report | Measurement, review, validation, export |
| **Both** | — | Filming, freezes, authorizations, clip review, submission |

One owner per file (spec section 5.3). One file per CLI command, so the two Claude Code sessions do not collide.

---

## 4. Timeline

| Time | Owner A | Owner B | Gate |
|---|---|---|---|
| 9:00-9:50 | Rules, tutorial, key, provider notes | Rules, capture station, box | Rules recorded |
| 9:50-10:10 | **Step 1** smoke clip | Prompt B1 | Real clip or named blocker |
| 10:10-10:30 | Film all four angles with B. Prompt A1 running | Film with A. Prompt B2 running | Recordings saved |
| 10:30-11:00 | Check adapter against notes | Measure A4, capture check, oracle, base scene. Prompt B3 running | A4 capture valid |
| 11:00-11:20 | **Step 2** freezes, authorization, run the slice trial | With A | Slice attempt submitted |
| 11:20-11:45 | **Step 3** measure captures A1 to A3. Prompt A2 running | Evaluate the slice clip end to end | Slice row in the ledger |
| 11:45-12:00 | **Step 4** B1B freeze, authorization, run | With A | B1B submitted |
| 12:00-12:30 | Lunch | Lunch | Tier decision |
| 12:30-1:30 | B2 only if authorized (Prompt A3) | **Step 5** measure and review. **Step 6** Prompt B4 | Primary ledger, checkpoint |
| 1:30-2:30 | **Step 7** B3 if green | Evaluate, validate, export, pitch data | Freeze at 2:30 |
| 2:30-4:40 | **Step 8** video, deck | **Step 8** post, claims check, form | Submitted |

---

## 5. Step 1 — Provider smoke test (A, 9:50-10:10)

**Do.**

1. Open the Reactor FastPAN2 tutorial. Copy the facts into `docs/PROVIDER_NOTES.md` with a source on every line.
2. Run the tutorial's own quickstart once: one 5-second image-to-video clip from a 1248 by 704 image.
3. Record latency, output files, and the probe.
4. Extract frames 0 to 2. Record whether frame 0 is the input image: true, false or UNKNOWN.
5. Fill `experiment/provider-facts.json`. Unknown stays `"UNKNOWN"`.
6. Choose the path: `HTTP_CLIP`, `LIVE_SESSION` or `MANUAL`.

**Prompt A0** (only to create the templates; optional):

```text
Read docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md sections 0, 2, 3 and the Phase 0 section. Carry out the Phase 0 prompt in that section exactly. Write no provider code. STOP when the templates exist.
```

**Verify.**

```text
ffprobe -v error -show_streams smoke/clip.mp4
ffmpeg -y -i smoke/clip.mp4 -frames:v 3 smoke/frame_%03d.png
```

**Checkpoint.** Both read the notes against the tutorial. Status set to VERIFIED. Path chosen.

**Fallback.** No clip by 10:30: A stays with Reactor staff; path becomes `MANUAL` and clips will be registered with `import-clip`. No access by 11:00: stop and escalate to organizers.

---

## 6. Step 2 — One complete real trial (10:10-11:45)

The slice trial is **A4 under GROUNDED, batch B1A**. It is frozen, authorized and counted. If D-SLICE approved a pilot instead, run the same steps with a pilot authorization; the clip goes under `pilot/` and B1A is then run together with B1B in Step 4.

### 6.1 Build prompts

**Prompt B1** (B, 9:50):

```text
Read docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md ("the spec") sections 3, 4.4, 4.5, 4.9, 4.12, 5 and 6, then the Phase 1 section. Carry out the Phase 1 prompt in the spec exactly, [CORE] items only. Run its verification commands, show the output, commit locally, and STOP. Do not push.
```

**Prompt B2** (B, about 10:10):

```text
Read CLAUDE.md, then the spec sections 4.1 to 4.3, 6.3, Appendix G and the Phase 2 section. Carry out the Phase 2 prompt in the spec exactly. All measured values come from me; invent none. Run its verification commands, show the output, commit locally, and STOP.
```

**Prompt A1** (A, about 10:10, after Prompt B1 is committed and the provider notes are VERIFIED):

```text
Read CLAUDE.md, then the spec sections 2.2, 2.3, 3, 4.4 to 4.6, 4.9 to 4.11, 6.2, 6.4, Appendix C, and the Phase 3 and Phase 4 sections. Read docs/PROVIDER_NOTES.md and experiment/provider-facts.json in full.

Do two things, in order, committing after each.

1. Carry out the [CORE] part of the Phase 3 prompt: caption schema, templates, build, lint, provenance and the captions command for OPEN, GROUNDED and CONTRADICTORY. No Reasoner path, no LLM code.

2. Build the slice path of Phase 4: authorize (with the hash chain and both-owner rule), the attempt state machine with SUBMITTING written before submit and start-up recovery to SUBMIT_AMBIGUOUS, the mock provider (mock runs only), the run command for one batch run sequentially with every fail-closed check, the budget check, blocked trials, immediate download, hash, probe, redaction and --dry-run, and the provider adapter per Part 2 of the Phase 4 prompt. Include the tests for: fail-closed behavior, cap enforcement, SUBMITTING recovery, transport error during submit, and no mock provider in a live run. Leave the automatic retry policy, reconcile, status and their tests for a later prompt. If the path in the notes is MANUAL, build import-clip now instead of the adapter.

Never call the real provider. For any provider value missing from the notes, leave a named placeholder that throws and list it. Run npm run typecheck and npm test, show output, list every provider-specific value with its source line, and STOP.
```

**Prompt B3** (B, about 10:40):

```text
Read CLAUDE.md, then the spec sections 3, 4.7, 4.8, 4.11, 6.5, 6.6, Appendix D, Appendix G, and the Phase 5 and Phase 6 sections.

Do two things, in order, committing after each.

1. Carry out the [CORE] part of the Phase 5 prompt: frames, review queue with aliases, early-frame measurement, the start-state classifier with all rule tests, and the review command. No judge.

2. Build the slice part of Phase 6: compare.ts with its full named test set, ledger.ts, and the compare, ledger and report commands, with summary.json per section 6.6 and report.html as the Phase 6 requirements describe. Leave checkpoint, validate-run, export and pitch-data for a later prompt.

No model calls. Run npm run typecheck and npm test, show output, and STOP.
```

### 6.2 Human procedure

1. **Film** all four angles in one session, three takes each, following `docs/CAPTURE_PROTOCOL.md`. Hold still one second, then lift all supporting fingertips straight up and clear of the box.
2. **Register and measure A4.** Use `tools/measure.html` on the start, before and after frames. Complete `capture.input.json`.
3. **Check and compute.** `capture check`, then `oracle`. The real outcome must equal the reference.
4. **Write `experiment/base_scene.json`** from spec Appendix C.1. No angle value, no stability word.
5. **Create the live run, build the slice caption, read it aloud.**
6. **Freeze the protocol.** Both owners. Record hash and time in `docs/DECISIONS.md`. If the Reasoner batch (B2) is a possibility, download and verify the reasoner policy first (section 9); a protocol frozen without it cannot run B2.
7. **Freeze B1A. Authorize it** (trial cap 1, attempt cap 2). Dry run. A runs it.
8. **Evaluate.** `frames`; measure frames 0, 1, 2 by alias; `start-state`; `review next` and `review add`; `compare`; `ledger`; `report`.

### 6.3 Commands

```text
npm run ponr -- run-init --mode live --run <runId>
npm run ponr -- capture add --angle A4 --recording <path> --fps <n> --start-frame <n>
npm run ponr -- measure add --target capture --angle A4 --role start --points "<x1,y1;x2,y2;x3,y3;x4,y4>"
npm run ponr -- measure add --target capture --angle A4 --role before --points "<...>"
npm run ponr -- measure add --target capture --angle A4 --role after --points "<...>"
npm run ponr -- capture check --angle A4
npm run ponr -- oracle
npm run ponr -- protocol init --mode live --run <runId> --delta 5 --duration 5
npm run ponr -- captions build --mode live --run <runId> --batch B1A
npm run ponr -- captions lint --mode live --run <runId>
npm run ponr -- captions show --mode live --run <runId> --trial <trialId>
npm run ponr -- protocol freeze --mode live --run <runId> --by "<A>,<B>"
npm run ponr -- batch freeze --mode live --run <runId> --batch B1A --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B1A --trial-cap 1 --attempt-cap 2 --by "<A>,<B>" --note "slice" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B1A --dry-run
npm run ponr -- run --mode live --run <runId> --batch B1A --approve-live <authId>
npm run ponr -- frames --mode live --run <runId>
npm run ponr -- review next --mode live --run <runId>
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias <alias> --frame 0 --points "<...>"
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias <alias> --frame 1 --points "<...>"
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias <alias> --frame 2 --points "<...>"
npm run ponr -- start-state --mode live --run <runId>
npm run ponr -- review add --mode live --run <runId> --alias <alias> --observed <label> --evidence-sufficient yes --reviewer <name>
npm run ponr -- compare --mode live --run <runId>
npm run ponr -- ledger --mode live --run <runId>
npm run ponr -- report --mode live --run <runId>
```

If `npm run ponr -- ...` misbehaves in a shell, use `npx tsx src/cli/ponr.ts ...`.

### 6.4 Checkpoint

- [ ] The protocol was frozen before the attempt. Hash recorded.
- [ ] B1A was frozen and authorized before the attempt.
- [ ] The attempt record shows `SUBMITTING`, then `SUBMITTED`, then a final state.
- [ ] The clip, its hash and probe are stored. No secret in `artifacts`.
- [ ] The start state was classified from frames 0 to 2.
- [ ] The review was entered without seeing the condition or reference.
- [ ] The ledger has the row. `report.html` opens from disk and shows it.
- [ ] Both owners sign the slice in `docs/DECISIONS.md`.

### 6.5 Fallbacks

| Problem | Action |
|---|---|
| Adapter not ready by 11:15 | Generate the clip through the provider's interface with the exact frozen caption and start image; register with `import-clip` (`live-manual`). |
| Attempt is `SUBMIT_AMBIGUOUS` | Check the provider's interface for the job. `reconcile`. Never resubmit blindly. |
| Start state `NOT_PRESERVED` | Keep the trial. It is `INVALID` for initial conditions. Do not rerun for a better one. |
| A defect needs a change to a frozen item | Decide together: report as is, or start a new run with a new protocol. Old evidence stays, labeled superseded. |
| Slice not in the ledger by 12:00 | Drop B2 and B3 now. Everything goes to B1. |

---

## 7. Step 3 — Four-angle capture and oracle (A, 11:20-11:45)

All four angles were filmed in Step 2. Now measure and check A1, A2 and A3.

```text
npm run ponr -- capture add --angle A1 --recording <path> --fps <n> --start-frame <n>
npm run ponr -- measure add --target capture --angle A1 --role start --points "<...>"
npm run ponr -- measure add --target capture --angle A1 --role before --points "<...>"
npm run ponr -- measure add --target capture --angle A1 --role after --points "<...>"
npm run ponr -- capture check --angle A1
npm run ponr -- oracle
```

Repeat for A2 and A3.

**Checkpoint.**

- [ ] Each capture: stillness PASS, free motion not FAIL, every required assumption SUPPORTED, sign matches the lean direction.
- [ ] Each measured interval is clear of the threshold interval. Order A1 < A2 < threshold < A3 < A4.
- [ ] Each real outcome equals its reference.

**Fallback.** A capture fails: use another take. Still failing: reshoot that angle once. Still failing: freeze B1B without that angle's trials; they are reported as planned and unattempted.

---

## 8. Step 4 — Template captions and the bounded runner (11:20-12:00)

**Prompt A2** (A, about 11:20, runs while A measures):

```text
Read CLAUDE.md, then the spec sections 4.5, 4.9, 4.10 and the Phase 4 section. Complete the remaining [CORE] items of Phase 4 that are not yet built: the automatic retry policy exactly as section 4.10 states, per-job timeout with documented cancel, the reconcile command, the import-clip command if missing, and the status command, with the tests the Phase 4 prompt lists for them. Change nothing in the attempt state machine's existing behavior. Never call the real provider. Run npm run typecheck and npm test, show output, commit locally, and STOP.
```

**Human procedure.**

```text
npm run ponr -- captions build --mode live --run <runId> --batch B1B
npm run ponr -- captions lint --mode live --run <runId>
npm run ponr -- batch freeze --mode live --run <runId> --batch B1B --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B1B --trial-cap 8 --attempt-cap 10 --by "<A>,<B>" --note "minimum tier" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B1B --dry-run
npm run ponr -- run --mode live --run <runId> --batch B1B --approve-live <authId>
npm run ponr -- status --mode live --run <runId>
```

**Checkpoint.**

- [ ] Both read the OPEN and GROUNDED captions aloud. No lint findings.
- [ ] B1B frozen and authorized before the first attempt. Hashes recorded.
- [ ] Dry run shows seven trials in the declared order and a cap of 10.

**Fallback.** Cap reached by failures: stop. A new authorization with a higher attempt cap needs both owners and a reason. Capacity errors: wait and let the single automatic retry work; do not loop.

---

## 9. Step 5 — Complete experiment and review (12:30-1:30)

**B: evaluate every B1 clip.**

```text
npm run ponr -- frames --mode live --run <runId>
npm run ponr -- review next --mode live --run <runId>
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias <alias> --frame 0 --points "<...>"
npm run ponr -- start-state --mode live --run <runId>
npm run ponr -- review add --mode live --run <runId> --alias <alias> --observed <label> --evidence-sufficient yes --reviewer <name>
npm run ponr -- compare --mode live --run <runId>
npm run ponr -- ledger --mode live --run <runId>
npm run ponr -- report --mode live --run <runId>
```

Measure frames 0, 1 and 2 for each alias. Mark a frame `--unmeasurable <reason>` when it cannot be measured.

**12:30 tier decision (both).** Add the Reasoner batch only if all three hold: B1 clips are arriving normally, latency allows four more clips by 1:30, and the LLM dollar budget file is in place. Otherwise record "MINIMUM" in `docs/DECISIONS.md` and move on.

**Prompt A3** (A, only if B2 is going ahead):

```text
Read CLAUDE.md, then the spec sections 4.11, 4.13, 6.4, 6.7, Appendix C.3 and the Phase 3 section. Include the Reasoner path: carry out the [DEFER] items 6 to 9 of the Phase 3 prompt exactly, for the LLM provider named in docs/DECISIONS.md. Fail closed when the budget file, the approval flags or the vendored policy are missing. No real LLM call in tests and none by you. Run npm run typecheck and npm test, show output, commit locally, and STOP.
```

Before Prompt A3 matters, the vendored policy must already have been in place at the protocol freeze. Download it before Step 2's freeze if B2 is a possibility, and verify it:

```text
npm run ponr -- hash vendor/pan2/system_prompt.md
```

Expected: `cf2b8356c664c62c8727204661617cd66807d9ca57cf2ff9ff7441db338eb894`.

**B2 procedure.**

```text
npm run ponr -- captions build --mode live --run <runId> --batch B2 --llm live --approve-llm
npm run ponr -- captions show --mode live --run <runId> --trial <trialId>
npm run ponr -- captions set-outcome --mode live --run <runId> --trial <trialId> --outcome <RECOVER|TOPPLE|NONE|UNKNOWN>
npm run ponr -- batch freeze --mode live --run <runId> --batch B2 --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B2 --trial-cap 12 --attempt-cap 15 --by "<A>,<B>" --note "target tier" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B2 --dry-run
npm run ponr -- run --mode live --run <runId> --batch B2 --approve-live <authId>
```

**Optional judge** (B, only with budget and spare time). Prompt: "Read CLAUDE.md and the spec's Phase 5 section. Include the judge: carry out the [DEFER] item 6 of the Phase 5 prompt exactly. STOP when its tests pass." Human review remains the label of record either way.

**Checkpoint.**

- [ ] Every completed trial has early-frame measurements, a start-state record and a review.
- [ ] Reviews were entered by alias, without condition or reference.
- [ ] If B2 ran: each Reasoner caption's stated outcome was set by a human before the freeze; LLM spend is inside the dollar cap.

**Fallback.** Review falling behind at 1:00: both owners review; skip the dashboard. Reasoner output fails its schema twice for a trial: leave that trial out of B2; never hand-fix it.

---

## 10. Step 6 — Results and evidence export (B, 1:00-2:15)

**Prompt B4** (B, about 1:00):

```text
Read CLAUDE.md, then the spec sections 4.8, 4.9, 4.12, 6.6, Appendix F and the Phase 6 section. Complete the remaining [CORE] items of Phase 6 not yet built: results hashes and the checkpoint command, the contradictionStretch block, validate-run with every listed check, export with its checksum list and secret scan, pitch-data, and docs/LIMITATIONS.md from Appendix F, with the tests item 8 of the Phase 6 prompt lists. Do not change compare.ts decision logic. No model calls. Run npm run typecheck and npm test, show output, commit locally, and STOP.
```

**Human procedure.**

```text
npm run ponr -- checkpoint record --mode live --run <runId> --label after-B1
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- export --mode live --run <runId>
npm run ponr -- pitch-data --mode live --run <runId>
```

After B2 is evaluated, verify `after-B1`, then record `after-B2`.

**Dashboard.** Only if everything above is done before 1:45: paste the Phase 7 prompt from the spec and stop it at 2:15. Otherwise `report.html` is the demo surface. That is the plan, not a failure.

**Checkpoint.**

- [ ] `validate-run` passes, or each failure is listed in `docs/LIMITATIONS.md`.
- [ ] Checkpoints verify. The export verifies and the secret scan is clean.
- [ ] `report.html` shows planned, attempted, completed, valid, invalid by class, unknown and unattempted with denominators.
- [ ] Both owners read `summary.json` and each writes one sentence in `docs/DECISIONS.md` on what the counts do and do not show.

---

## 11. Step 7 — Optional contradictory-caption trials (A, 1:30-2:15)

Only if Step 6's checkpoint is green and at least 45 minutes remain before 2:30. No code changes.

```text
npm run ponr -- checkpoint record --mode live --run <runId> --label before-B3
npm run ponr -- captions build --mode live --run <runId> --batch B3
npm run ponr -- captions lint --mode live --run <runId>
npm run ponr -- batch freeze --mode live --run <runId> --batch B3 --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B3 --trial-cap 14 --attempt-cap 18 --by "<A>,<B>" --note "contradiction stretch" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B3 --dry-run
npm run ponr -- run --mode live --run <runId> --batch B3 --approve-live <authId>
```

Use trial cap 10 and attempt cap 13 if B2 was not authorized. Then evaluate as in Step 5 and finish with:

```text
npm run ponr -- checkpoint verify --mode live --run <runId> --label before-B3
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- export --mode live --run <runId>
npm run ponr -- pitch-data --mode live --run <runId>
```

**Checkpoint.** `checkpoint verify` passes: per-batch and primary hashes unchanged. The two trials appear only in the "Intentional contradiction" section. Say only: "At these two angles, with this caption wording, the clip followed X."

**Fallback.** Any doubt about time or the primary run: skip this step.

---

## 12. Feature freeze (2:30)

```text
npm run typecheck
npm test
npm run ponr -- validate-run --mode live --run <runId>
git tag freeze
git log --oneline -n 1
```

After this, only defect fixes on the demo path that touch neither decision logic nor evidence, approved by both owners and logged.

---

## 13. Step 8 — Submission (2:30-4:40)

| Time | Owner A | Owner B |
|---|---|---|
| 2:30-3:15 | Record the demo video from `report.html` or the dashboard | Prompt P10; pick the hero clip |
| 3:15-3:50 | Deck, six slides | Claims check; X post draft with clip |
| 3:50-4:15 | Review claims in deck and post | Publish on X tagging `@IFM_AI`, after both approve |
| 4:15-4:40 | Submit the form together | Open every link in a private window; save the confirmation |

**Prompt P10:**

```text
Read CLAUDE.md, then the spec sections 1.2, 1.3, 1.4 and the Phase 10 section. Carry out the Phase 10 prompt in the spec exactly. Change no file outside docs/pitch. Every number comes from docs/pitch/pitch-data.json with its denominator. Do not post, publish, upload or push. Show the claims check table and every gap, then STOP.
```

**Say.** A pilot experiment and developer toolkit. A FlipTest-style boundary probe of FastPAN2 on one box. Counts as "n of N" with the denominator. How many results are `live-manual`, if any. That early-frame jumps were counted as initial-condition failures. That OPEN may be outside the official captioning policy. That GROUNDED shows rendering of a specified outcome, not understanding.

**Do not say.** First, novel, proves, guarantee, certified, or anything about safety. No model-wide accuracy. No number that is not in `pitch-data.json`.

**Checklist.**

- [ ] Demo video link opens in a private window and plays.
- [ ] Deck link opens in a private window.
- [ ] X post is public, tags `@IFM_AI`, clip plays. Clip sharing was permitted.
- [ ] Limitations and the FlipTest credit are in the deck and the video.
- [ ] Form submitted by 4:40. Confirmation saved.
- [ ] Ready for a top-six pitch at 5:45.

---

## 14. Fallback decisions at a glance

| Time | If | Then |
|---|---|---|
| 10:30 | No smoke clip | Path `MANUAL`; A with Reactor staff |
| 11:00 | No FastPAN2 access at all | Escalate to organizers; keep building against mock runs, clearly labeled |
| 12:00 | Slice trial not in the ledger | Drop B2 and B3 |
| 12:30 | Slow queue, low credits, or no LLM budget | Stay at MINIMUM |
| 1:00 | B1 not fully reviewed | Both review; no dashboard |
| 1:30 | Fewer than 8 completed trials | No B3; report what exists with denominators |
| 2:15 | Dashboard not working | `report.html` |
| 2:30 | Always | Freeze |
| 4:15 | Always | Post live |
| 4:40 | Always | Submit |
| Any time | No live clips at all | Submit the harness, the real captures, the oracle and captions, a mock-labeled walkthrough, and the blocker. Say plainly that no live experiment was completed. |

Solo: Steps 1 to 4 with B1 only, CLI review, `report.html`, then Step 8.

---

## 15. Sign-offs (copy into `docs/DECISIONS.md`)

| Item | Time | A | B |
|---|---|---|---|
| Rules recorded | | | |
| Provider notes VERIFIED, path chosen | | | |
| D-SLICE, D-LLM, D-SYNC, D-TOL, D-RAW | | | |
| Protocol frozen (hash) | | | |
| B1A frozen and authorized (hash, authId) | | | |
| Slice trial in ledger | | | |
| B1B frozen and authorized (hash, authId) | | | |
| 12:30 tier decision | | | |
| B2 frozen and authorized, or skipped | | | |
| Checkpoint after primary batches (hashes) | | | |
| B3 frozen and authorized, or skipped | | | |
| `validate-run` and `export` pass | | | |
| Feature freeze tag | | | |
| Post approved and published | | | |
| Form submitted | | | |

*End of playbook.*
