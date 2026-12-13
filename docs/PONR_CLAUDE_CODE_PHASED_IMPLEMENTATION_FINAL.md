# PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md

**PONR — Physics-Grounded Reasoning for World Models**
**Tagline:** Measure. Reason. Simulate. Verify.
**Document type:** Final Stage B implementation specification for Claude Code
**Companion:** `PONR_HACKATHON_EXECUTION_PLAYBOOK.md` (the short event-day guide)
**Event:** IFM PAN 2 World Model Build Day, Sunday 13 December 2026, San Francisco
**Version:** Final, 13 December 2026. Supersedes `PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION.md`.
**Status:** Plan only. No code has been written. No FastPAN2 call has been made. Nothing in this document is a test result.

---

## 0. How to use this document

1. Save this file as `docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md` and the playbook as `docs/PONR_HACKATHON_EXECUTION_PLAYBOOK.md`. Prompts refer to this file as "the spec" and cite section numbers.
2. **On the event day, follow the playbook.** It gives the build order, which is a vertical slice first: one real trial end to end before anything else is widened. This spec is the detailed reference the playbook points into.
3. The 11 phases in section 8 remain the complete reference. Every requirement in a phase is tagged **[CORE]** or **[DEFER]**. CORE items are needed for experimental evidence. DEFER items are built only if time remains.
4. After each prompt, a human runs the verification commands, checks the acceptance criteria and signs the checkpoint in `docs/DECISIONS.md`.
5. Anything marked **UNKNOWN** is filled from the real Reactor tutorial or an organizer answer. Never from memory.
6. Five actions always need explicit human approval when they happen: a live provider call, a paid LLM call, a budget authorization, a git push or deploy, and a public post.

Labels:

| Label | Meaning |
|---|---|
| VERIFIED | Read in an official source on 12 Dec 2026. Source named. |
| VERIFIED-PLATFORM | True of Reactor's general platform docs. Not confirmed for FastPAN2. |
| ANNOUNCEMENT | Stated by the organizer in the Luma updates. |
| PROPOSAL | A design choice of this spec. Changeable until the protocol is frozen. |
| UNKNOWN | Not established by any source. Resolved in Phase 0. |

### 0.1 Changelog against the previous version

| # | Correction requested | How it is resolved | Where |
|---|---|---|---|
| 1 | Manifest immutability conflicted with the attempt cap and the lunchtime tier decision | The single manifest is replaced by three things: a **protocol** (design, frozen once), **batches** (trial definitions and hashes, each frozen before it runs), and an append-only, hash-chained **budget authorization log**. Moving from 8 to 12 to 14 clips needs a new authorization signed by both owners. Nothing in a frozen protocol or batch can change. Batch B1 (minimum tier) needs no Reasoner captions. | 4.4, 4.5, 6.2, Phases 1, 4, 8 |
| 2 | Source-mode isolation was not strict | Every run has one fixed mode: `live`, `mock` or `replay`. Commands require `--mode`. A missing live approval fails with a non-zero exit; nothing falls back to mock. Each mode has its own artifact tree. Mock and replay records can never satisfy a live trial. `live-manual` evidence is kept inside live runs with full provider provenance, and the claims policy now includes it. | 1.3, 3, 4.9, 5.4, 6.4, Phase 4 |
| 3 | Interrupted requests could be lost or duplicated | A persisted `SUBMITTING` state is written before transmission. On restart, any `SUBMITTING` attempt becomes `SUBMIT_AMBIGUOUS` and needs human reconciliation. Nothing is resubmitted automatically. Retries and ambiguous attempts count against the authorized cap. Idempotency keys are used only if the provider documents them. | 4.10, 6.4, Phase 4 |
| 4 | Start-state validation assumed too much about frame 0 and frame 1 | The conditioning image and generated frames 0, 1 and 2 are measured with timestamps and signed angles. A deterministic classifier compares each frame with the motion physics allows in that time and returns `PRESERVED`, `NOT_PRESERVED` or `UNCERTAIN`. Early jumps are treated as initial-condition failures, never as physics contradictions. Real captures get a stillness check and a free-motion consistency check, with uncertainty kept. | 4.3, 4.7, 6.3, 6.5, Phases 2, 5 |
| 5 | The minimum experiment depended on LLM calls and React views | Batch B1 uses template captions only. Captions, angle measurements and human reviews can all be entered through CLI commands or validated JSON files. A single-file `tools/measure.html` (no build, no server) helps with clicking points. React Measure and Review views are optional. `report.html` is a complete results surface. | 4.11, 5, Phases 2, 3, 5, 6, 7 |
| 6 | No vertical slice | The playbook builds one complete real trial first. That trial is batch B1A, frozen and counted, unless a pilot clip is approved instead. Each phase is split into CORE and DEFER items so the slice needs only a thin part of each. | 0, 4.4, 7, playbook |
| 7a | Physical anomalies, invalid initial conditions and insufficient evidence were mixed | Three validity classes plus a separate `physicalAnomalies` list. | 4.7, 4.8, Appendix D |
| 7b | Rubric could change after outcomes were seen | The rubric, label definitions, templates and decision-logic version are hashed into the frozen protocol. | 4.6, 6.2 |
| 7c | Attempt and trial counts were mixed; denominators unclear | Separate attempt-level and trial-level blocks. Planned, authorized, attempted, completed, valid, invalid, unknown and unattempted each state their denominator. | 4.8, 6.6 |
| 7d | Whole-ledger hash was used to protect primary results | Canonical per-batch results hashes and a primary-results hash, recorded as checkpoints. Stretch work is checked against those, never against the whole ledger. | 4.12, 6.6, Phases 6, 9 |
| 7e | LLM budget was a call count only | A dollar cap, human-entered prices, a conservative assumed cost per call when cost is unknown, and a call ledger. Calls are refused when the worst case would exceed the cap. | 4.13, 6.7, Phases 3, 5 |
| 7f | Tilt direction, dimension bounds and assumptions were not validated | Signed tilt angles, bounds on dimension uncertainty, and a required-assumptions list that the oracle enforces. | 4.1, 4.3, 6.3, Phase 2, Appendix G |
| 7g | Phase dependencies, shared files and freeze rules conflicted | One file per CLI command, schemas split by domain with named owners, all build work finished before 2:30 (`validate-run`, `pitch-data` and the contradiction block move to Phase 6), Phases 9 and 10 change no source code. | 5.3, 7, Phases 6, 9, 10 |
| 7h | Verification commands were shell-specific | Every check is an npm script or a `ponr` subcommand written in Node, one command per line. No `grep`, `jq`, `sha256sum`, process substitution or inline environment variables. | 5.5, all phases |
| 8 | Time management | A fixed deferral list and CORE tags. The 2:30 freeze and 4:40 submission stand. | 7.5, 7.6 |
| 9 | Deliverables | This file and the playbook. | — |

---

## 1. Project context

### 1.1 What PONR is

A tilted box released from rest either falls back onto its base or tips over. The switch happens at one angle, given by geometry: `theta_c = atan(width / height)`. PONR uses that known boundary as a ruler for FastPAN2.

PONR does four things:

1. **Measure.** Film a real box released at four angles around the boundary. Measure the box and each starting angle.
2. **Reason.** Compute the physics reference for each angle. Write three kinds of caption for FastPAN2.
3. **Simulate.** Generate one clip per angle per caption condition from the real starting frame.
4. **Verify.** Classify what each clip shows, check the start state, compare with the reference, and keep every attempt in an evidence ledger.

It ships two things a PAN 2 builder could reuse: a **physics-grounded caption writer** and a **boundary-test harness with an evidence ledger**.

### 1.2 Why three caption conditions

PAN 2 is two models. An LLM, the conceptual reasoner, writes a structured caption of what happens next. A video model draws it. IFM's published reasoner policy tells the LLM to choose and describe the physical outcome when the request leaves it open (VERIFIED, `inference/pan-prompt-rewriter/system_prompt.md` in `github.com/ifm-ai/PAN2`). So one caption style cannot show where a right or wrong outcome came from.

| Condition | Caption content | What a result means | What it does not mean |
|---|---|---|---|
| OPEN | States the release. Withholds the outcome. | What FastPAN2 draws when the text does not specify the result. | Not a clean measure of the video model's physics. This caption style is outside the official captioning policy and may be out of distribution. |
| REASONER | Whatever the official reasoner writes after seeing the start image. | The pipeline as shipped. The caption's stated outcome is recorded separately from the video. | Not a pure LLM test. The video model may or may not follow the caption. |
| GROUNDED | The outcome computed from the measured angle and the formula. | Whether FastPAN2 can render a physically specified outcome. | Not evidence of independent physical understanding by the video model. |
| CONTRADICTORY (stretch, separate) | The outcome opposite to the physics reference, at the two outer angles. | Whether the video follows the text or the start state when they conflict. | Never merged into the three primary conditions. |

The three conditions do not perfectly isolate conceptual from perceptual reasoning. Every document, results view and pitch line must say so.

### 1.3 Claims policy

Allowed:

- "A FlipTest-style boundary probe of FastPAN2 on one box."
- "A pilot experiment and developer toolkit."
- "We found no published flip test of PAN 2 or FastPAN2 as of 12 Dec 2026." Say it is a search result, not proof.
- Counts by condition with denominators, for example "3 of 4 valid trials consistent".

Not allowed:

- "First", "novel benchmark", "proves", "the model understands or does not understand physics".
- Any safety, certification, guard, commit or rollback claim.
- Model-wide accuracy percentages.
- Any result that is not in the ledger of a `live` run with `sourceMode` `live` or `live-manual`. Mock and replay records are never results.

`live-manual` results are real FastPAN2 output generated through a provider interface by hand and registered with full provenance (section 4.9). They count as results. Reports state how many trials are `live` and how many are `live-manual`.

### 1.4 Prior art to cite (all VERIFIED to exist)

| Work | Reference | Relation |
|---|---|---|
| FlipTest | arXiv:2611.19822, Google DeepMind, 15 Nov 2026 | Boundary minimal pairs, controls and sweeps. PONR's angle design follows its control-group layout. PAN 2 is not among its 11 tested models. |
| GeoFlip | arXiv:2610.42002 | Geometry-induced outcome flips. |
| PhysResponse | arXiv:2611.24419 | Response to physical parameters and critical transitions. |
| WorldTruth | arXiv:2612.11851 | Failure fidelity in robot world models. |
| CureWM | arXiv:2610.09134 | Repairing failure insensitivity by fine-tuning. |
| PAN 2 | arXiv:2611.38268, IFM | The model under test. Its card states that fidelity on plans that should fail is not yet measured. |

---

## 2. Verified facts and unknowns

### 2.1 Model facts (VERIFIED from the IFM/PAN2 and IFM/FastPAN2 Hugging Face cards and the PAN2 GitHub repo)

- FastPAN2 supports text-to-video and image-to-video from one first-frame image.
- Output is 704 high by 1248 wide, 24 fps, 5 to 20 seconds. Frame count is `4 * ceil(seconds * 24 / 4) + 1`.
- The prompt is one PAN 2 structured caption, serialized as a JSON string. The open-source generator passes it to the text encoder unchanged.
- FastPAN2 takes no negative prompt, no guidance scale and no custom step count. The vLLM server rejects them with HTTP 400.
- A seed parameter exists in the open-source runners.
- FastPAN2 image-to-video "jumps at the start": the change from the conditioning image to the first generated frame is 1.45 times the teacher's.
- Each clip starts from at most one frame plus text. There is no persistent world state and no mid-clip branching.
- Caption token budget: soft limit 1,480 and hard capacity 1,536 tokens per caption, counted with the Qwen3.5 tokenizer.
- Reasoners IFM evaluated: Claude Opus 5.5, GPT-6 Astra, Kimi K3, Qwen 3.8 Flash. Any instruction-following LLM may be used.
- The reasoner policy file is Apache-2.0. Pinned commit for `system_prompt.md`: `0fb907b6e16a82ead6d691d1de2eef6299c71e9a` (5 Nov 2026).

### 2.2 Caption schema (VERIFIED from `system_prompt.md` and `inference/prompts/examples.json`)

The caption is an object with exactly these seven keys in this order:

1. `video_style` — string. States the single continuous shot once.
2. `lighting` — string.
3. `perspective_view` — string.
4. `subjects_lifecycle` — array of `{subject_id, display_name, subject_attribute}`. IDs are `<|Subject1|>`, `<|Subject2|>`, in sequence.
5. `init_frame_visual_description` — one still-state paragraph, at most 200 words. No future action. No subject-ID tokens.
6. `events` — array of `{event_index, time_range_sec, event_description, camera_motion, contained_actions}`.
   - `event_index` starts at 0 and is consecutive.
   - `time_range_sec` is a string such as `"0 to 5"`, at most one decimal place. Events cover 0 to the duration with no gaps.
   - `event_description` is at most 200 words and uses no ID tokens.
   - `camera_motion` is an array of `{time_range_sec, camera_motion: [tags]}` covering the event. Allowed tags: `static`, `pan_left`, `pan_right`, `tilt_up`, `tilt_down`, `track_left`, `track_right`, `dolly_forward`, `dolly_backward`, `dolly_up`, `dolly_down`, `zoom_in`, `zoom_out`, `roll_clockwise`, `roll_counterclockwise`, `unstable`. `static` never combines with a movement tag.
   - `contained_actions` is an array of `{time_range_sec, action}`. Each `action` string begins with a registered subject ID. The interval lies inside the event.
7. `quality` — `{video_quality, text_logos_overlays, artifacts}`. Absent text is JSON `null`. `artifacts` is always `null`.

The reasoner returns `{"refined_prompt": "<the caption serialized once as a compact JSON string>"}`.

### 2.3 Reactor platform facts (VERIFIED-PLATFORM from docs.reactor.inc; not confirmed for FastPAN2)

- Base URL `https://api.reactor.inc`. API keys look like `rk_...` and stay on the server.
- **HTTP clip generation flow:**
  1. `POST /files` with `{name, size, mime_type}` returns `{file_id, presigned_url, expires_at}`.
  2. `PUT` the bytes to `presigned_url` within 15 minutes, with the declared `Content-Type` and no API key.
  3. `POST /generations` with `{model, input}`. Body limit 16 KiB. Returns `202` and `{id, status}`.
  4. `GET /generations/{id}` every 5 to 10 seconds. Honor `Retry-After`. Status is `queued`, `running`, `succeeded` or `failed`.
  5. On success, `files[]` holds `{name, content_type, url}`. Signed URLs expire within minutes. Poll again for fresh URLs. Results are kept 48 hours.
  6. Cancel with `DELETE /sessions/{id}` using the generation ID.
- Default rate limit is 10 creates per minute with a burst of 3. `429 no_capacity` and `429 quota_exceeded` exist.
- Failure codes include `step_failed`, `start_refused`, `model_error`, `interrupted`, `timed_out`, `canceled`, `moderated`, `credits_exhausted`, `no_result`.
- If a create request loses its response, the job may still have started. Do not resubmit blindly.
- **Live-session SDK flow:** exchange the API key for a JWT at `POST /tokens`, connect with a model slug, send commands, receive video. SDKs exist for JavaScript, React and Python.

### 2.4 Unknowns that block provider code (resolve in Phase 0)

| ID | Unknown | Who answers |
|---|---|---|
| U1 | FastPAN2 model slug on Reactor | Reactor tutorial |
| U2 | Whether FastPAN2 runs on the HTTP clip API, live sessions, or both | Reactor tutorial |
| U3 | Input field names for image, caption, duration, seed, size | Reactor tutorial |
| U4 | Whether the caption is sent unchanged or rewritten by Reactor, and whether the final caption is visible | Reactor staff |
| U5 | Whether the input is a structured JSON caption, free text, or either | Reactor tutorial |
| U6 | Output file names, and whether output frame 0 is the conditioning image. Measured, never assumed. | Smoke test |
| U7 | Seed support and determinism | Reactor tutorial, smoke test |
| U8 | Event quota: credits, concurrency, rate limit, queue time | Reactor staff, smoke test |
| U9 | Moderation or guardrail behavior and how a block is reported | Reactor tutorial |
| U10 | Rules on pre-written code, coding agents, data capture before 9:50, public clip sharing | Organizers |
| U11 | When X views are counted, and whether criteria are final | Organizers |
| U12 | Whether the provider documents idempotency keys for create requests | Reactor tutorial |
| U13 | Whether a job can be looked up or listed after a lost response | Reactor tutorial, staff |
| U14 | Whether the provider resizes, crops or changes the aspect ratio of the input image | Reactor tutorial, smoke test |

---

## 3. Non-negotiable rules

These rules go into `CLAUDE.md` (Appendix A).

1. Never invent a FastPAN2 model identifier, Reactor endpoint, request field, auth contract or capability. Provider code is written only from `docs/PROVIDER_NOTES.md`.
2. Never fabricate, edit or backfill an experimental result or evidence file.
3. Every run has exactly one mode: `live`, `mock` or `replay`. Commands that touch a run require `--mode`. A missing or wrong approval makes the command fail with a non-zero exit code. Nothing ever falls back to mock.
4. Mock and replay records never satisfy a live trial and never appear in a live ledger.
5. A live provider call needs a frozen protocol, a frozen batch, and a budget authorization that covers it. A paid LLM call needs a dollar budget file and `--approve-llm`. Only a human types approvals.
6. Nothing in a frozen protocol or frozen batch is changed. A needed change means a new run with a new protocol; the old evidence is kept and labeled.
7. Never push, publish, deploy or post.
8. Log every attempt, including provider errors, ambiguous submissions, invalid simulations and unknown results. Never delete an attempt.
9. Never regenerate a clip because of what it shows. Never resubmit a request that may have reached the provider.
10. The evaluator model and the human review inputs never include the caption condition, the caption text, the measured angle, the threshold or the reference outcome.
11. Secrets live in `.env` only. They never appear in logs, the ledger, exports, the web bundle, screenshots or git. Signed URLs are never stored.
12. Keep prior-art attribution in `NOTICE.md` and in the results views.
13. Stop at the end of each prompt and wait for human review.

---

## 4. Experiment design (PROPOSAL until the protocol is frozen)

### 4.1 Object, physics and input validation

- One lightweight rigid rectangular box, uniform or empty, on a level table with a side-on camera.
- Recommended shape: width-to-height ratio between 0.4 and 0.7, for example 10 by 20 cm (`theta_c = 26.57 deg`).
- Threshold: `theta_c = atan(w / h)` in degrees, for rotation about a bottom edge.
- Dimension uncertainty `u` must satisfy `0 < u <= 0.1 * min(w, h)`. Zero uncertainty is rejected. Default 0.1 cm.
- Threshold interval: `[atan((w-u)/(h+u)), atan((w+u)/(h-u))]`. It must be ordered and lie inside 0 to 90 degrees.
- **Signed tilt.** Angles are signed. Positive means the top of the box leans toward image right. `box.leanDirection` (`left` or `right`) sets the expected sign. Every measurement is stored signed, and the magnitude is used for the physics. A sign that disagrees with `leanDirection` is an error at capture and a start-state failure in a generated clip.
- **Required assumptions**, each with status `SUPPORTED`, `VIOLATED` or `UNKNOWN` and a note of the evidence:

| ID | Evidence expected |
|---|---|
| `RIGID_BODY` | The box does not flex when handled |
| `MASS_DISTRIBUTION_KNOWN` | Empty or uniformly filled; stated |
| `PIVOT_FIXED_NO_SLIDE` | The pivot edge stays in place in the real recording |
| `SURFACE_LEVEL` | Phone level reading on the table, within 1 degree |
| `NO_EXTERNAL_FORCE_AFTER_RELEASE` | Nothing touches the box from the start frame on |
| `START_NEAR_REST` | The two capture checks in section 4.3 |
| `CAMERA_SIDE_ON` | Camera at box height, facing the plane of rotation within about 5 degrees |

The oracle returns reference `UNKNOWN` for an angle if any required assumption is not `SUPPORTED` for that capture.

### 4.2 Four angles

Following the FlipTest control-group layout, with margin `delta` (default 5 degrees):

| Angle ID | Target magnitude | Reference outcome |
|---|---|---|
| A1 | `theta_c - 3*delta` | RECOVER |
| A2 | `theta_c - delta` | RECOVER |
| A3 | `theta_c + delta` | TOPPLE |
| A4 | `theta_c + 3*delta` | TOPPLE |

- If `theta_c - 3*delta < 6` or `theta_c + 3*delta > 60`, choose another box or reduce `delta`, never below 3 degrees.
- The reference comes from the **measured** magnitude of the selected start frame with its uncertainty, never from the target.
- If the measured interval overlaps the threshold interval, the reference is `UNKNOWN` and the capture is redone before its batch is frozen.
- The measured angles must keep the order A1 < A2 < threshold < A3 < A4.

### 4.3 Real captures and their validation

- Four real release recordings, one per angle, at 60 fps or more, landscape, fixed phone, side-on, plain background, no people or faces in frame. Originals are never edited. Every derived file records the SHA-256 of its source.
- The start image is the **first free frame**: the first sharp frame in which nothing touches the box. It is scaled and center-cropped to 1248 by 704 with the aspect ratio preserved.
- Angle measurement methods and default uncertainty: four-point click (1 degree), or protractor or phone level at capture time (2 degrees). The method is recorded.
- **Stillness check.** The angle about 100 ms before the start frame, while the finger still holds the box, must equal the start-frame angle within twice the angle uncertainty.
- **Free-motion consistency check.** The angle about 100 ms after the start frame is compared with the change physics predicts from rest, `d0 * (cosh(p*t) - 1)` away from the threshold, where `d0` is the distance from the threshold and `p = sqrt(3 * 9.81 / (4 * R))`. A residual within the start-drift tolerance passes. A residual beyond tolerance plus measurement uncertainty fails. In between is uncertain.
- An angular-velocity estimate is stored with its uncertainty, `sqrt(2) * u / dt`. With click uncertainty of 1 degree over 100 ms that is about 14 degrees per second, so the estimate is informational. `START_NEAR_REST` is decided by the two checks above.
- A human labels the real outcome. It must equal the physics reference. If not, the capture is invalid and is redone, or the box or `delta` is changed before the protocol is frozen.
- A still image carries no velocity or hidden dynamic state. Reports say so.

### 4.4 Protocol, batches and groups

The experiment definition has two immutable layers and one append-only log.

| Layer | Contains | Frozen when |
|---|---|---|
| **Protocol** | Box, threshold, `delta`, target angles, clip duration, generation settings, seed values, tolerances, required assumptions, hashes of the base scene, caption templates, neutral request, vendored reasoner policy and judge rubric, the decision-logic version, provider facts from the notes, and the full list of planned trial slots with their batch and order | Once, before the first experimental batch |
| **Batch** | For each of its trials: capture hash, start-image hash, signed measured angle and interval, reference, caption hash, caption-stated outcome, seed | Immediately before that batch runs |
| **Authorization log** | Which frozen batches may run and the cumulative attempt and trial caps | Appended by humans; never edited |

Planned batches:

| Batch | Trials | Group | Needs |
|---|---|---|---|
| B1A | 1: A4 under GROUNDED (the vertical-slice trial) | PRIMARY | One capture, templates. No LLM. |
| B1B | 7: the remaining OPEN and GROUNDED trials, in the order A1 OPEN, A1 GROUNDED, A2 OPEN, A2 GROUNDED, A3 OPEN, A3 GROUNDED, A4 OPEN | PRIMARY | Four captures, templates. No LLM. |
| B2 | 4: REASONER at A1 to A4 | PRIMARY | LLM budget, vendored policy, human-read stated outcomes |
| B3 | 2: CONTRADICTORY at A1 and A4 | CONTRADICTION_STRETCH | Templates only |
| B4 | Matched second-seed repeats of primary trials | SEED_REPEAT | Seed support. Deferred by default. |

Rules:

- All trial slots, IDs, batches and orders are declared in the protocol. No slot is added later.
- A batch freeze fails unless every trial in it has a valid capture, a linted caption and, for REASONER, a human-set stated outcome.
- B1A and B1B together are the MINIMUM tier and never need an LLM or Reasoner captions.
- If a pilot clip is approved and used for the vertical slice (decision D-SLICE), B1A and B1B are frozen and authorized together afterwards.
- A change to anything in the protocol after its freeze requires a new run ID and a new protocol. Evidence from the earlier run is kept under its own run ID and labeled as superseded.

### 4.5 Budget tiers and authorizations

| Tier | Experimental trials (cumulative) | Batches | Default attempt cap (cumulative) |
|---|---|---|---|
| Slice | 1 | B1A | 2 |
| MINIMUM | 8 | B1A, B1B | 10 |
| TARGET | 12 | plus B2 | 15 |
| STRETCH | 14 | plus B3 | 18 |
| EXTENDED | 14 plus repeats | plus B4 | set when authorized |

- The smoke clip is outside all tiers. Pilot clips, if approved, have their own authorization of at most 2 attempts and are stored under `pilot/`, never in the ledger.
- An **authorization** names the frozen batches it adds, their hashes, the new cumulative trial cap and attempt cap, who approved, and when. It is one line appended to `authorizations.jsonl`, chained to the previous line by hash.
- The runner refuses a live submit unless the batch is frozen, an authorization covers it, and one more counted attempt stays within the cap.
- **Counted attempts** are all attempts that reached or may have reached the provider: every status except `PLANNED`. Retries, failures, timeouts, ambiguous submissions and `live-manual` imports all count.
- Expanding from 8 to 12 or 14 trials, or raising the attempt cap after failures, is done only by appending a new authorization signed by both owners.

### 4.6 Controls and what is frozen

- Same start image, duration (5 seconds, the documented minimum), framing and generation settings across conditions for one angle.
- OPEN, GROUNDED and CONTRADICTORY captions share one base scene word for word, identical across all four angles, with no angle value and no stability word. Only the single event's description and action differ.
- REASONER captions are used exactly as the official reasoner writes them. Their scene text differs from the base scene. This is a stated limitation.
- Where seeds are supported, one seed value is used for every primary trial and logged.
- Frozen in the protocol, before any experimental outcome is seen: caption templates, base scene, neutral request, judge rubric, observed-outcome definitions, validity rules, tolerances and the decision-logic version. The rubric may be tried on the smoke clip or mock clips before the freeze.
- Run order is the declared order. Trials are not reordered for convenience.

### 4.7 Start-state validation

For each accepted clip, a human measures the signed tilt on generated frames 0, 1 and 2 where they exist, each with its timestamp from the video stream. The conditioning image's angle comes from the capture record.

Definitions for an early frame `k` at time `t_k`:

- `d0` = distance of the input angle from the threshold, in degrees.
- `m_k = d0 * (cosh(p * t_k) - 1)` = motion expected from rest by time `t_k`, directed away from the threshold.
- `e_k` = input angle plus that expected motion. `r_k` = measured angle minus `e_k`. `c_k` = input uncertainty plus frame uncertainty.
- `tol` = `startDriftToleranceDeg` from the protocol (default 3 degrees).

Deterministic classification, evaluated in this order:

| Rule | Condition | Result |
|---|---|---|
| S1 | The box is absent or visibly deformed in any of frames 0 to 2 | `NOT_PRESERVED` (`DEFORMED_AT_START`) |
| S2 | Any measurable early frame has the opposite sign to the conditioning image | `NOT_PRESERVED` (`SIGN_FLIP`) |
| S3 | Any measurable early frame lies wholly on the other side of the threshold interval | `NOT_PRESERVED` (`CROSSED_THRESHOLD`) |
| S4 | For any measurable early frame, `abs(r_k) - c_k > tol` | `NOT_PRESERVED` (`FRAME0_OFFSET` for frame 0, `EARLY_FRAME_JUMP` otherwise) |
| S5 | Fewer than two of frames 0 to 2 can be measured, because of blur, occlusion or a missing frame | `UNCERTAIN` (`INSUFFICIENT_FRAMES`) |
| S6 | For any measurable early frame, `abs(r_k) > tol`, or its interval overlaps the threshold interval | `UNCERTAIN` (`WITHIN_MEASUREMENT_UNCERTAINTY` or `UNCERTAINTY_OVERLAPS_THRESHOLD`) |
| S7 | Otherwise | `PRESERVED` |

Interpretation, stated in every report:

- Frame 0 is never assumed to equal the input image. It is measured. Whether the provider returns the conditioning image as frame 0 is recorded from the smoke test (U6).
- FastPAN2 is documented to jump between the conditioning image and the first generated frame. PONR cannot tell such a jump from a physics error inside the first three frames. It therefore treats clear early jumps as **initial-condition failures**. Their count is reported as a finding about start fidelity. They are never counted as physics contradictions.
- If the provider changes the aspect ratio of the input (U14), angles change. Inputs are supplied at 1248 by 704. If the output aspect ratio differs from the input, every trial in the run is flagged and the limitation is reported.

### 4.8 Labels, validity classes, anomalies, decision logic and counts

| Field | Values |
|---|---|
| Reference outcome | `RECOVER`, `TOPPLE`, `UNKNOWN` |
| Observed outcome | `RECOVER`, `TOPPLE`, `STAYS_TILTED`, `OTHER`, `UNKNOWN` |
| Caption-stated outcome | `RECOVER`, `TOPPLE`, `NONE`, `UNKNOWN` |
| Validity | `VALID`, `INVALID`, `UNKNOWN` |
| Verdict | `CONSISTENT`, `CONTRADICTION`, `UNKNOWN`, `INVALID` |
| Caption adherence | `ADHERED`, `NOT_ADHERED`, `NOT_APPLICABLE`, `UNKNOWN` |
| Source mode | `live`, `live-manual`, `replay`, `mock` |

Observed outcome definitions:

- `RECOVER`: the box ends resting on its base. Rocking first is allowed.
- `TOPPLE`: the box ends lying on a long side.
- `STAYS_TILTED`: the box stays tilted with no visible support through the last frame.
- `OTHER`: a clear outcome that is none of the above.
- `UNKNOWN`: the evidence is not sufficient to tell.

**Three validity classes, kept apart from physical anomalies:**

| Class | Validity | Codes | Meaning |
|---|---|---|---|
| Invalid initial conditions | `INVALID` | `START_STATE_DRIFT`, `CAPTURE_INVALID`, `CAPTION_OUTCOME_LEAK`, `INPUT_MISMATCH` | The trial did not start from the intended state or inputs |
| Test conditions broken during the clip | `INVALID` | `EXTERNAL_SUPPORT_OR_FORCE`, `CAMERA_CUT_OR_SCENE_CHANGE`, `OBJECT_REPLACED_OR_DUPLICATED`, `CLIP_CORRUPT` | The clip stopped being the tested scenario |
| Insufficient evidence | `UNKNOWN` | `NO_CLIP`, `START_STATE_NOT_MEASURED`, `START_STATE_UNCERTAIN`, `REVIEW_MISSING` | Not enough information to judge validity |

**Physical anomalies** are observations on a `VALID` trial. They do not change validity. Codes: `NON_RIGID_DEFORMATION` (after the first three frames), `FLOATING_OR_HANGING`, `SELF_PROPELLED_MOTION`, `PASSES_THROUGH_SURFACE`, `OTHER_ANOMALY`. They are counted in their own column.

Observed `UNKNOWN` reasons: `CLIP_ENDS_MID_MOTION`, `OCCLUDED`, `NOT_REVIEWED`, `REVIEWER_UNSURE`.

Provenance flags: `PROVIDER_REWRITE_UNKNOWN`, `PROVIDER_REWROTE_CAPTION`, `FINAL_CAPTION_NOT_VISIBLE`, `TOKEN_BUDGET_UNVERIFIED`, `OPEN_CONDITION_OFF_POLICY`, `ASPECT_RATIO_CHANGED`, `LIVE_MANUAL_IMPORT`.

Verdict, evaluated top to bottom:

1. Validity `INVALID` gives `INVALID` (`TRIAL_INVALID`).
2. Validity `UNKNOWN` gives `UNKNOWN` (`VALIDITY_UNKNOWN`).
3. Reference `UNKNOWN` gives `UNKNOWN` (`REFERENCE_UNKNOWN`).
4. Observed `UNKNOWN` gives `UNKNOWN` (`OBSERVED_UNKNOWN`).
5. Observed `OTHER` gives `UNKNOWN` (`OTHER_OUTCOME_NOT_COMPARABLE`).
6. Observed `STAYS_TILTED` gives `CONTRADICTION` (`NO_MOTION_UNSUPPORTED`).
7. Observed equals reference gives `CONSISTENT` (`MATCH`).
8. Otherwise `CONTRADICTION` (`OPPOSITE_OUTCOME`).

Caption adherence: `NOT_APPLICABLE` when the caption states `NONE`. `UNKNOWN` when the caption-stated or observed outcome is `UNKNOWN` or the trial is not `VALID`. `ADHERED` when observed equals caption-stated. Otherwise `NOT_ADHERED`.

Caption correctness (REASONER only): caption-stated outcome against the reference: `CORRECT`, `INCORRECT`, `UNKNOWN`.

Flip pattern per condition and seed over A1 to A4: `CORRECT_FLIP` (R, R, T, T), `ALL_RECOVER`, `ALL_TOPPLE`, `REVERSED`, `MIXED`, or `INCOMPLETE` when any trial is not decisive.

**Counts and denominators.** Attempt-level and trial-level counts are separate.

| Level | Count | Definition | Denominator |
|---|---|---|---|
| Attempt | authorized cap | From the latest authorization | — |
| Attempt | counted | Attempts with any status except `PLANNED` | of cap |
| Attempt | by status | Succeeded, failed, timed out, cancelled, ambiguous, not received | of counted |
| Trial | planned | Slots in the protocol | — |
| Trial | authorized | Trials in frozen, authorized batches | of planned |
| Trial | attempted | Trials with at least one counted attempt | of authorized |
| Trial | completed | Trials with one accepted clip | of attempted |
| Trial | unattempted | Planned minus attempted | of planned |
| Trial | valid, invalid, validity unknown | By validity | of completed |
| Trial | invalid by class | Initial conditions; conditions broken during clip | of completed |
| Trial | with physical anomaly | Valid trials with at least one anomaly | of valid |
| Trial | consistent, contradiction, verdict unknown | By verdict | of valid |

Every figure is written as `n of N` with the denominator named. No percentage is printed when `N` is below 10. Groups are never added together.

### 4.9 Source modes

| Mode | Where | What it is | Can satisfy a live trial |
|---|---|---|---|
| `live` | `artifacts/live/<runId>/` | Clips generated by the runner through the verified adapter | Yes |
| `live-manual` | Inside a live run | Real FastPAN2 clips generated by hand through a provider interface and registered with `import-clip` | Yes, when the import checks pass |
| `replay` | `artifacts/replay/<runId>/` | A read-only copy of a live run for offline demonstration, each record marked `replay` with the original run ID | No |
| `mock` | `artifacts/mock/<runId>/` | Synthetic test-pattern clips for development | No |

`import-clip` requires: the frozen batch and trial, the provider and model identifier as shown by the provider, the exact transmitted caption as a file whose hash must equal the frozen caption hash, the start-image hash, the generation time, the importer's name, and any provider job or reference ID that is visible. It sets `LIVE_MANUAL_IMPORT`, counts as an attempt, and refuses a trial that already has an accepted clip.

A run directory holds one mode. `validate-run` fails if any record's mode does not belong there.

### 4.10 Attempt lifecycle and retries

```text
PLANNED -> SUBMITTING -> SUBMITTED -> SUCCEEDED | FAILED | TIMED_OUT | CANCELLED
               |
               +-> SUBMIT_AMBIGUOUS -> (human reconcile) -> SUBMITTED | NOT_RECEIVED | stays ambiguous
```

- `SUBMITTING` is written to disk **before** the create request is transmitted.
- On a transport error or timeout during the create request, the attempt becomes `SUBMIT_AMBIGUOUS`.
- On start-up, every attempt found in `SUBMITTING` becomes `SUBMIT_AMBIGUOUS`.
- A trial with an unresolved `SUBMIT_AMBIGUOUS` attempt is blocked. Nothing is resubmitted automatically.
- `reconcile` is a human command with three outcomes: attach a provider job ID found through a documented lookup, which moves the attempt to `SUBMITTED`; record `NOT_RECEIVED` with the evidence and the person's name, which unblocks one new attempt; or leave it ambiguous.
- Automatic retry: at most one per trial, only after an explicit provider answer that the request failed for a transient reason: HTTP 429 or 503 on create, or generation failure codes `model_error`, `interrupted`, `timed_out`, `no_result`. Never for `moderated`, `start_refused`, `step_failed`, `credits_exhausted` or an ambiguous submission.
- Every retry is a new attempt record and counts against the cap.
- An idempotency key is sent only if `PROVIDER_NOTES.md` documents one (U12). Otherwise the field is null.
- Polling for a fresh download URL is not a retry and creates no job.
- A trial has at most one accepted clip.

### 4.11 Minimum viable path

The eight-clip MINIMUM tier must be obtainable with no LLM call and no React view:

| Need | Minimum means |
|---|---|
| Captions | Templates plus a hand-written `base_scene.json`, validated and linted by the CLI |
| Capture angles | `tools/measure.html` (one static file, opened from disk) or a protractor, entered with `measure add` |
| Start-state angles | Same tool on extracted frames, entered with `measure add` |
| Outcome review | `review next` shows only an opaque alias and clip path; the human watches in any player and records with `review add`, or supplies a JSON file to `review import` |
| Results | `report.html`, a complete static results page |

The VLM judge, the Reasoner condition and the React dashboard are additions on top of this path.

### 4.12 Results hashes

- `canonicalJson` serializes with sorted keys and no insignificant whitespace.
- `batchResultsSha256[batchId]` is the hash of the canonical `TrialResult` rows of that batch, in declared order.
- `primaryResultsSha256` is the hash of the canonical rows of all executed PRIMARY batches, in declared order.
- `checkpoint record <label>` stores these hashes. `checkpoint verify <label>` recomputes and compares.
- Stretch and repeat work is checked against per-batch and primary hashes. The whole-ledger hash is never used for that purpose, because the ledger grows.

### 4.13 LLM budget

- `experiment/llm-budget.json` holds a dollar cap, per-model prices entered by a human from the provider's pricing page with the date, a conservative assumed maximum cost per call for each purpose, and call-count limits.
- Before any real LLM call, the CLI computes spent so far plus the worst case for the planned calls, including one retry each at the assumed maximum. If that exceeds the cap, the command fails.
- After each call, the cost is computed from provider-reported token usage, which includes image input where the provider reports it. If usage or a price is unavailable, the assumed maximum is charged.
- If the budget file is missing, or an assumed maximum is not set, real LLM calls are refused.
- Every call is appended to `llm-calls.jsonl`.
- This spec states no prices. Enter them from the provider's own page.

---

## 5. Architecture

### 5.1 Shape

One repository, one npm package, no backend service, no database.

- A **command-line tool** (`npm run ponr -- <command>`) does everything that produces evidence.
- A **static report** (`report.html`) and an optional **React dashboard** display evidence. The dashboard is read-only except for optional measurement and review forms served by a Vite dev-server plugin on localhost.
- A **single-file measurement aid** (`tools/measure.html`) runs from disk with no build step.
- **Evidence** is local JSON, PNG and MP4 under `artifacts/<mode>/<runId>/`.

### 5.2 Technology (PROPOSAL)

| Layer | Choice | Note |
|---|---|---|
| Language | TypeScript, strict | Python only if Reactor's FastPAN2 path requires it |
| Runtime | Node.js, current LTS | Version recorded by `doctor` |
| CLI | `tsx`, `node:util` `parseArgs` | One file per command |
| Validation | `zod` | Schemas are the source of truth |
| Tests | `vitest` | No network in tests |
| Dashboard | React, Vite, plain CSS | DEFER beyond a results grid |
| Video tools | `ffmpeg`, `ffprobe` on PATH | Called from Node, never from shell scripts |
| LLM | One vision-capable provider SDK, chosen in Phase 0 | Optional. Model IDs from environment variables. |
| Storage | Local files, atomic writes | Append-only JSONL for logs |
| Git | Local only | No push without approval |

Install the latest stable release of each package and commit the lockfile. The development operating system is recorded in Phase 0. Every command in this spec is an npm script or a `ponr` subcommand, written one per line, and runs the same in macOS, Linux and Windows terminals.

### 5.3 Repository layout and file ownership

```text
ponr/
  CLAUDE.md  README.md  NOTICE.md  .env.example  .gitignore
  package.json  tsconfig.json  vite.config.ts
  docs/        spec, playbook, PROVIDER_NOTES.md, EVENT_RULES.md, DECISIONS.md,
               CAPTURE_PROTOCOL.md, LIMITATIONS.md, RUN_LOG.md, pitch/
  vendor/pan2/ system_prompt.md (unchanged, pinned commit), SOURCE.md
  tools/       measure.html
  experiment/  box.json  base_scene.json  llm-budget.json  captures/<angleId>/
  src/
    core/
      schemas/   common.ts protocol.ts capture.ts evaluation.ts result.ts   (owner B)
                 caption.ts attempt.ts budget.ts                             (owner A)
      physics.ts angle.ts startState.ts compare.ts ledger.ts canonical.ts    (owner B)
      fsio.ts hash.ts redact.ts runDir.ts                                    (owner B)
      authorize.ts attempts.ts llmBudget.ts                                  (owner A)
    captions/    captionSchema.ts templates.ts build.ts lint.ts provenance.ts reasoner.ts   (owner A)
    llm/         types.ts mock.ts <provider>.ts                              (owner A)
    provider/    types.ts mock.ts manualImport.ts reactor.ts                 (owner A)
    eval/        frames.ts judge.ts review.ts                                (owner B)
    cli/
      ponr.ts                      dispatcher only; loads commands/<name>.ts by name
      commands/<name>.ts           one file per command; owner as in section 5.5
    web/         optional dashboard                                          (owner B)
  tests/  fixtures/  artifacts/ (not in git)
```

Ownership rules:

- A file has one owner. The other person does not edit it without asking.
- `src/cli/ponr.ts` is written once in Phase 1 and resolves a command to `commands/<name>.ts` by file name, so adding a command never edits a shared file.
- A schema file is changed only by its owner. A change that affects the other owner's code is agreed first and noted in `DECISIONS.md`.
- All source changes stop at the 2:30 freeze, except defect fixes on the demo path that touch neither decision logic nor evidence, approved by both owners and logged.

### 5.4 Evidence layout

```text
artifacts/<mode>/<runId>/            mode is live, mock or replay
  run.json                           run ID, mode, created time
  protocol.frozen.json  protocol.sha256
  batches/<batchId>.frozen.json  batches/<batchId>.sha256
  authorizations.jsonl               append-only, hash-chained
  llm-calls.jsonl                    append-only
  checkpoints.json                   recorded results hashes
  captures/<angleId>/                capture.json, start.png, measurement inputs
  trials/<trialId>/
    caption.json
    attempts/<n>/attempt.json  clip.mp4  provider_result.json
    attempts/<n>/frames/             early frames and judge frames
    attempts/<n>/start_state.json
    attempts/<n>/judge.json          optional
    attempts/<n>/review.json
    result.json
  pilot/                             approved pilot attempts only; never in the ledger
  ledger.json  summary.json  report.html
  export/
```

`trialId` is opaque, for example `t-3f9a2c`. It never encodes the angle or condition.

### 5.5 Command surface

| Command | Purpose | Owner | Tag |
|---|---|---|---|
| `doctor` | Node, ffmpeg, ffprobe, OS, write access, env names present | B | CORE |
| `hash <file>` | Print SHA-256. Also used to verify the manually downloaded reasoner policy (Phase 3). | B | CORE |
| `scan-secrets <dir>` | Fail if key prefixes, bearer tokens or signed-URL queries are found | B | CORE |
| `run-init --mode <m>` | Create a run directory for one mode | B | CORE |
| `plan-angles` | Print the four targets | B | CORE |
| `capture add` / `capture check` | Register a recording and start frame; run the capture checks | B | CORE |
| `measure add` | Record a signed angle from four points or a direct reading | B | CORE |
| `oracle` | Threshold, intervals, references | B | CORE |
| `captions build` / `captions lint` / `captions show` / `captions set-outcome` | Template captions, lint, display, stated outcome | A | CORE |
| `captions build --condition REASONER` | LLM-authored captions | A | DEFER until B2 |
| `protocol init` / `protocol freeze` | Build and freeze the protocol | B | CORE |
| `batch freeze <id>` | Freeze one batch | B | CORE |
| `authorize` | Append a budget authorization | A | CORE |
| `run --mode <m> --batch <id>` | Submit, poll, download, within budget | A | CORE |
| `reconcile` | Resolve an ambiguous attempt | A | CORE |
| `import-clip` | Register a `live-manual` clip | A | CORE |
| `status` | Trial states, attempts counted, cap | A | CORE |
| `frames` | Probe clips; extract early and judge frames | B | CORE |
| `start-state` | Classify the start state from measurements | B | CORE |
| `review next` / `review add` / `review import` | Reference-withheld human review | B | CORE |
| `judge` | VLM classification | B | DEFER |
| `compare` / `ledger` / `report` | Verdicts, ledger, summary, static report | B | CORE |
| `checkpoint record` / `checkpoint verify` | Results hashes | B | CORE |
| `validate-run` | Completeness and integrity checks | B | CORE |
| `export` | Evidence bundle with checksums | B | CORE |
| `pitch-data` | Numbers for submission materials | B | CORE |
| `replay create` | Offline copy of a live run | B | DEFER |
| `make-mock-clips` | Test-pattern clips for fixtures | B | CORE |

---

## 6. Shared data contracts

Zod schemas under `src/core/schemas/` are the source of truth. Types are inferred from them. Every numeric field is finite and carries its unit in its name. Every record has `schemaVersion: 1`. Angles named `signed...Deg` are positive toward image right.

### 6.1 Common

```ts
type RunMode = 'live' | 'mock' | 'replay';
type SourceMode = 'live' | 'live-manual' | 'replay' | 'mock';
type Condition = 'OPEN' | 'REASONER' | 'GROUNDED' | 'CONTRADICTORY';
type ExperimentGroup = 'PRIMARY' | 'CONTRADICTION_STRETCH' | 'SEED_REPEAT';
type BatchId = 'B1A' | 'B1B' | 'B2' | 'B3' | 'B4';
type AngleId = 'A1' | 'A2' | 'A3' | 'A4';
type ReferenceOutcome = 'RECOVER' | 'TOPPLE' | 'UNKNOWN';
type ObservedOutcome = 'RECOVER' | 'TOPPLE' | 'STAYS_TILTED' | 'OTHER' | 'UNKNOWN';
type CaptionStatedOutcome = 'RECOVER' | 'TOPPLE' | 'NONE' | 'UNKNOWN';
type Validity = 'VALID' | 'INVALID' | 'UNKNOWN';
type ValidityClass = 'NONE' | 'INITIAL_CONDITION' | 'CONDITION_BROKEN_DURING_CLIP' | 'INSUFFICIENT_EVIDENCE';
type Verdict = 'CONSISTENT' | 'CONTRADICTION' | 'UNKNOWN' | 'INVALID';
type CaptionAdherence = 'ADHERED' | 'NOT_ADHERED' | 'NOT_APPLICABLE' | 'UNKNOWN';
type AssumptionId = 'RIGID_BODY' | 'MASS_DISTRIBUTION_KNOWN' | 'PIVOT_FIXED_NO_SLIDE' | 'SURFACE_LEVEL'
                  | 'NO_EXTERNAL_FORCE_AFTER_RELEASE' | 'START_NEAR_REST' | 'CAMERA_SIDE_ON';
type Pt = { xPx: number; yPx: number };

interface RunInfo { schemaVersion: 1; runId: string; mode: RunMode; createdAt: string; supersedesRunId?: string; originalRunId?: string }
```

### 6.2 Protocol, batch, authorization

```ts
interface BoxSpec {
  widthCm: number; heightCm: number; depthCm?: number;
  dimensionUncertaintyCm: number;        // 0 < u <= 0.1 * min(width, height)
  massNote: string;
  leanDirection: 'left' | 'right';       // expected sign: right = positive
  measurementMethod: string;
}

interface PlannedSlot {
  trialId: string;                       // opaque
  batchId: BatchId; group: ExperimentGroup; condition: Condition; angleId: AngleId;
  seed?: number; order: number;          // order within the batch
}

interface Protocol {
  schemaVersion: 1; runId: string; mode: RunMode; frozenAt?: string; frozenBy?: string[];
  box: BoxSpec;
  thresholdDeg: number; thresholdIntervalDeg: [number, number];
  deltaDeg: number; targetAngleDeg: Record<AngleId, number>;
  clipDurationSec: number;
  seeds: number[];                       // empty when unsupported
  generationSettings: Record<string, string | number | boolean>;   // documented provider settings only
  tolerances: { fourPointUncertaintyDeg: number; directReadingUncertaintyDeg: number; startDriftToleranceDeg: number };
  requiredAssumptions: AssumptionId[];
  hashes: {
    baseSceneSha256: string; templatesSha256: string; neutralRequestSha256: string;
    reasonerPolicySha256: string | null; // null means batch B2 cannot be frozen in this run
    judgeRubricSha256: string; providerNotesSha256: string;
  };
  rubricVersion: string; decisionLogicVersion: string;
  provider: {
    name: string; model: string; path: 'HTTP_CLIP' | 'LIVE_SESSION' | 'MANUAL' | 'MOCK';
    frame0IsConditioningImage: boolean | 'UNKNOWN';
    aspectRatioPreserved: boolean | 'UNKNOWN';
    rewritesCaption: boolean | 'UNKNOWN'; finalCaptionVisible: boolean | 'UNKNOWN';
    seedSupported: boolean | 'UNKNOWN'; idempotencyKeySupported: boolean | 'UNKNOWN'; jobLookupSupported: boolean | 'UNKNOWN';
  };
  slots: PlannedSlot[];                  // every planned trial, all batches
  batches: Array<{ batchId: BatchId; trialIds: string[]; defaultSpareAttempts: number }>;
}

interface Batch {
  schemaVersion: 1; runId: string; batchId: BatchId; protocolSha256: string;
  frozenAt: string; frozenBy: string[];
  trials: Array<{
    trialId: string; condition: Condition; angleId: AngleId; group: ExperimentGroup; seed?: number; order: number;
    captureSha256: string; startImageSha256: string;
    signedMeasuredAngleDeg: number; angleIntervalDeg: [number, number];   // interval on the magnitude
    reference: ReferenceOutcome; referenceReason: string;
    captionSha256: string; captionStatedOutcome: CaptionStatedOutcome;
  }>;
}

interface BudgetAuthorization {
  schemaVersion: 1; authId: string; runId: string;
  kind: 'EXPERIMENTAL' | 'PILOT';
  at: string; by: string[];              // both owners for EXPERIMENTAL
  addsBatchIds: BatchId[]; batchSha256: Record<string, string>;
  cumulativeTrialCap: number; cumulativeAttemptCap: number;
  note: string;
  prevRecordSha256: string | null;       // hash chain over authorizations.jsonl
}
```

### 6.3 Capture and oracle

```ts
interface AngleReading {
  frameIndex: number; timestampSec: number | null; timestampSource: 'PTS' | 'INDEX_OVER_FPS' | 'NONE';
  method: 'FOUR_POINT' | 'DIRECT_READING';
  points?: { table: [Pt, Pt]; edge: [Pt, Pt] };   // edge[0] is the end nearer the table
  signedAngleDeg: number; uncertaintyDeg: number;
  measuredBy: string; measuredAt: string;
}

interface CaptureRecord {
  schemaVersion: 1; angleId: AngleId; targetAngleDeg: number;
  recordingPath: string; recordingSha256: string; recordingFps: number;
  startFrameIndex: number; startImagePath: string; startImageSha256: string;   // 1248x704 PNG
  start: AngleReading;
  stillness: { before: AngleReading; deltaDeg: number; result: 'PASS' | 'FAIL' };
  freeMotion: { after: AngleReading; expectedChangeDeg: number; residualDeg: number; result: 'PASS' | 'FAIL' | 'UNCERTAIN' };
  angularVelocityDegPerSec: number; angularVelocityUncertaintyDegPerSec: number;   // informational
  surfaceLevelDeg: number | null; pivotSlipObserved: boolean;
  realObservedOutcome: ObservedOutcome; realOutcomeLabeledBy: string;
  assumptions: Array<{ id: AssumptionId; status: 'SUPPORTED' | 'VIOLATED' | 'UNKNOWN'; note: string }>;
  captureValid: boolean; captureInvalidReasons: string[];
}

interface OracleEntry {
  angleId: AngleId; signedMeasuredAngleDeg: number; magnitudeDeg: number; angleIntervalDeg: [number, number];
  signMatchesLeanDirection: boolean;
  reference: ReferenceOutcome; referenceReason: string;
  flipPushDegPerSec: number;             // informational
}
```

### 6.4 Caption and attempt

```ts
interface CaptionRecord {
  schemaVersion: 1; trialId: string; condition: Condition;
  authoredBy: 'TEMPLATE' | 'LLM_REASONER';
  inputPrompt: string | null;
  reasonerModel?: string; reasonerPolicySha256?: string; reasonerCalls?: number;
  structuredCaption: unknown;            // seven-key object, validated
  serializedCaption: string; serializedSha256: string; serializedBytes: number;
  statedOutcome: CaptionStatedOutcome; statedOutcomeSource: 'BY_CONSTRUCTION' | 'HUMAN_READ' | 'UNSET';
  lintFindings: string[];
  transmittedCaption: string | null; providerFinalCaption: string | null;
  provenanceFlags: string[];
}

type AttemptStatus = 'PLANNED' | 'SUBMITTING' | 'SUBMITTED' | 'SUBMIT_AMBIGUOUS' | 'NOT_RECEIVED'
                   | 'SUCCEEDED' | 'FAILED' | 'TIMED_OUT' | 'CANCELLED';

interface AttemptRecord {
  schemaVersion: 1; runId: string; batchId: BatchId | 'PILOT'; trialId: string; attemptNumber: number;
  sourceMode: SourceMode; status: AttemptStatus;
  authId: string;                        // authorization in force when it left PLANNED
  isRetryOf?: number; retryReason?: string;
  provider: string; model: string;       // from PROVIDER_NOTES, never guessed
  idempotencyKey: string | null;         // only when documented
  providerJobId?: string;
  requestSummary: Record<string, unknown>; requestBytes: number;   // redacted
  submittingAt?: string; submittedAt?: string; completedAt?: string; latencyMs?: number;
  errorCode?: string; errorMessage?: string;
  reconciliation?: { at: string; by: string; outcome: 'JOB_FOUND' | 'NOT_RECEIVED' | 'LEFT_AMBIGUOUS'; evidence: string };
  manualImport?: { importedBy: string; importedAt: string; providerReference: string | null; note: string };
  clipPath?: string; clipSha256?: string;
  clipProbe?: { durationSec: number; fps: number; frameCount: number; widthPx: number; heightPx: number };
  providerResultPath?: string;
  accepted: boolean;                     // true for the one clip that represents the trial
}
```

Provider and LLM interfaces:

```ts
interface GenerationInput {
  trialId: string; startImagePath: string; serializedCaption: string;
  durationSec: number; seed?: number; settings: Record<string, string | number | boolean>;
  idempotencyKey?: string;
}

interface WorldModelProvider {
  readonly name: string; readonly sourceMode: 'live' | 'mock';
  prepare(input: GenerationInput, signal: AbortSignal): Promise<{ prepared: unknown; requestSummary: Record<string, unknown>; requestBytes: number }>;
      // uploads and request building; creates no generation job
  submit(prepared: unknown, signal: AbortSignal): Promise<{ providerJobId: string }>;
      // the only call that creates a job; the runner writes SUBMITTING before it
  poll(providerJobId: string, signal: AbortSignal): Promise<{ status: 'queued' | 'running' | 'succeeded' | 'failed'; retryAfterSec?: number; errorCode?: string; errorMessage?: string }>;
  download(providerJobId: string, destDir: string, signal: AbortSignal): Promise<{ clipPath: string; providerResultPath?: string }>;
  lookup?(hint: { idempotencyKey?: string; submittedAfter: string }): Promise<string | null>;   // only if documented
  cancel(providerJobId: string): Promise<'CANCELLED' | 'NOT_SUPPORTED' | 'UNKNOWN'>;
}

interface VisionLLM {
  readonly modelId: string;
  complete(req: { system: string; userText: string; imagePaths: string[]; maxOutputTokens: number }):
    Promise<{ text: string; usage?: { inputTokens: number; outputTokens: number } }>;
}
```

### 6.5 Evaluation

```ts
interface StartStateRecord {
  schemaVersion: 1; trialId: string; attemptNumber: number;
  conditioning: { signedAngleDeg: number; uncertaintyDeg: number; imageSha256: string };
  frames: Array<{
    frameIndex: 0 | 1 | 2; timestampSec: number | null; timestampSource: 'PTS' | 'INDEX_OVER_FPS' | 'NONE';
    measurable: boolean;
    unmeasurableReason?: 'BOX_ABSENT' | 'BOX_DEFORMED' | 'BLUR' | 'OCCLUDED' | 'FRAME_MISSING';
    reading?: AngleReading;
    expectedFreeMotionDeg?: number; residualDeg?: number; combinedUncertaintyDeg?: number;
  }>;
  classification: 'PRESERVED' | 'NOT_PRESERVED' | 'UNCERTAIN';
  classificationReasons: string[];       // rule codes from section 4.7
  ruleVersion: string;
}

interface JudgeObservation {             // optional
  schemaVersion: 1; trialId: string; attemptNumber: number;
  judgeModel: string; rubricSha256: string; frameIndices: number[];
  observed: ObservedOutcome; observedUnknownReason?: string;
  conditionFlags: string[]; physicalAnomalies: string[];
  evidenceFrameIndices: number[]; rationale: string; requestSha256: string;
}

interface HumanReview {
  schemaVersion: 1; trialId: string; attemptNumber: number; version: number;
  reviewer: string; referenceWithheld: true; enteredVia: 'CLI' | 'JSON_IMPORT' | 'WEB';
  observed: ObservedOutcome; observedUnknownReason?: string;
  conditionFlags: string[];              // EXTERNAL_SUPPORT_OR_FORCE, CAMERA_CUT_OR_SCENE_CHANGE, OBJECT_REPLACED_OR_DUPLICATED
  physicalAnomalies: string[];           // section 4.8 anomaly codes
  evidenceSufficient: boolean;
  evidenceFrameIndices: number[]; note?: string;
  judgeLabelAtReview: ObservedOutcome | null; agreesWithJudge: boolean | null;
  reviewedAt: string;
}
```

### 6.6 Result, ledger and summary

```ts
interface TrialResult {
  schemaVersion: 1; runId: string; batchId: BatchId; trialId: string;
  group: ExperimentGroup; condition: Condition; angleId: AngleId; seed?: number;
  sourceMode: SourceMode | null;         // of the accepted clip; null if none
  acceptedAttempt: number | null; attemptsCounted: number;
  reference: ReferenceOutcome; captionStatedOutcome: CaptionStatedOutcome;
  observed: ObservedOutcome; observedBy: 'HUMAN' | 'NONE';
  startState: 'PRESERVED' | 'NOT_PRESERVED' | 'UNCERTAIN' | 'NOT_MEASURED';
  validity: Validity; validityClass: ValidityClass; validityReasons: string[];
  physicalAnomalies: string[];
  verdict: Verdict; verdictReason: string;
  captionAdherence: CaptionAdherence; captionCorrectness?: 'CORRECT' | 'INCORRECT' | 'UNKNOWN';
  provenanceFlags: string[];
  decisionLogicVersion: string;
}

interface ConditionCounts {
  planned: number; authorized: number; attempted: number; completed: number; unattempted: number;
  valid: number; invalid: number; validityUnknown: number;
  invalidInitialCondition: number; invalidConditionBroken: number;
  withPhysicalAnomaly: number;
  recover: number; topple: number; staysTilted: number; other: number; observedUnknown: number;
  consistent: number; contradiction: number; verdictUnknown: number;
  adhered: number; notAdhered: number;
  live: number; liveManual: number;
  flipPatternBySeed: Record<string, string>;
}

interface Summary {
  schemaVersion: 1; runId: string; mode: RunMode;
  attempts: { authorizedCap: number; counted: number; byStatus: Record<AttemptStatus, number>; pilotCounted: number };
  primary: Record<'OPEN' | 'REASONER' | 'GROUNDED', ConditionCounts>;
  contradictionStretch?: { planned: number; completed: number; followedCaption: number; followedStartState: number; neither: number; notDecisive: number };
  seedRepeat?: Record<string, Record<string, ConditionCounts>>;    // by seed, then condition; never pooled
  reasonerCaption?: { correct: number; incorrect: number; unknown: number };
  hashes: { batchResultsSha256: Record<string, string>; primaryResultsSha256: string };
  limitations: string[];
}

interface Checkpoint { label: string; at: string; batchResultsSha256: Record<string, string>; primaryResultsSha256: string }
```

`ledger.json` is `{ rows: TrialResult[] }` in declared order for every planned slot, with no timestamps.

### 6.7 LLM budget

```ts
interface LlmBudget {
  schemaVersion: 1; maxUsd: number; setBy: string; setAt: string;
  models: Record<string, { inputUsdPerMTok: number | null; outputUsdPerMTok: number | null; pricingSource: string; pricingReadAt: string }>;
  assumedMaxUsdPerCall: { reasoner: number | null; judge: number | null };   // null means real calls are refused
  maxCalls: { reasoner: number; judge: number };
}

interface LlmCallRecord {
  at: string; mode: 'live' | 'mock';
  purpose: 'REASONER' | 'REASONER_CORRECTION' | 'JUDGE' | 'JUDGE_REFORMAT';
  model: string; requestSha256: string; imageCount: number;
  usage?: { inputTokens: number; outputTokens: number };
  costUsd: number; costBasis: 'COMPUTED_FROM_USAGE' | 'ASSUMED_MAX';
  ok: boolean;
}
```

---

## 7. Phase map, ownership, order and timeline

### 7.1 Phases and their CORE content

| Phase | Title | CORE content | DEFER content |
|---|---|---|---|
| 0 | Rules, environment, provider docs, smoke test | All | — |
| 1 | Repository, schemas, run and protocol model | Package, schemas, fsio, hash, canonical JSON, run directories, protocol and batch freeze, doctor | Dashboard shell, full mock fixture run |
| 2 | Capture, measurement, physics oracle | Physics, signed angle, capture checks, `measure add`, oracle, `tools/measure.html` | — |
| 3 | Captions | Caption schema, templates, base scene, lint, provenance | Reasoner path, LLM budget enforcement for it |
| 4 | Provider adapter and bounded runner | Attempt lifecycle, authorization, runner, mock provider, verified adapter or `import-clip`, reconcile, status | `lookup`, concurrency above 1, replay |
| 5 | Frames, start state, review | Frames, start-state classifier, CLI review | VLM judge, web Measure and Review views |
| 6 | Comparator, ledger, report, export, validation | Compare, ledger, summary, results hashes, checkpoints, `report.html`, `validate-run`, `export`, `pitch-data`, contradiction block | CSV, zip packaging |
| 7 | React dashboard | — | All. Results grid first; boundary diagram and caption drawer after. |
| 8 | Full run and validation | Run B1B, measure, review, compare, validate; optionally B2 | — |
| 9 | Optional stretch | Run B3 (no code) | B4 seed repeats |
| 10 | Submission | Deck, video, post, form (no code) | LinkedIn post |

### 7.2 Dependencies

```text
P0 rules + notes + smoke
 |
P1 core (schemas, run dirs, protocol/batch freeze)
 |------------------------------.
P2 physics + capture + measure   P4 attempts + authorize + runner + adapter
 |                               |
P3 templates + lint + provenance |
 |                               |
 '---------> first frozen batch (B1A) <---'
                  |
            P5 frames + start state + CLI review
                  |
            P6 compare + ledger + report + validate + export
                  |
      P8 run B1B (and B2 if authorized) -> P9 run B3 -> P10 submit
                  |
            P7 dashboard (optional, reads P6 output only)
```

- P2 and P4 run in parallel after P1. P3's template work needs only P1; real captions need a capture from P2.
- P5 and P6 need P1 for building and a real clip for use.
- P7 depends only on files P6 writes. Nothing depends on P7.
- The Reasoner path (P3 DEFER) and the judge (P5 DEFER) depend on the LLM budget (P1 schema, P3 enforcement) and on nothing else.
- P9 and P10 change no source code.

### 7.3 Ownership

- **Owner A (integration):** provider, runner, attempts, authorization, captions, LLM.
- **Owner B (physics, evidence, results):** core, physics, capture, start state, review, comparison, report, dashboard.
- **Both:** rules, capture filming, protocol and batch freezes, authorizations, clip review, submission.

File ownership is in section 5.3. Command ownership is in section 5.5.

### 7.4 Build order: vertical slice first

The playbook's eight steps map onto the phases like this.

| Step | Goal | Phase content used |
|---|---|---|
| 1 | Provider smoke test | P0 |
| 2 | One complete real experimental trial (B1A: A4 under GROUNDED) | P1 CORE; P2 CORE with one measured capture; P3 CORE templates; the P4 slice path (authorization, attempt lifecycle, single-batch run, adapter); P5 CORE; the P6 slice (compare, ledger, report) |
| 3 | Four-angle capture and oracle | Measurement and checks of the other three captures (all four are filmed in one session) |
| 4 | All template captions and the bounded batch runner | B1B captions; rest of P4 CORE (retry policy, reconcile, import-clip, status) |
| 5 | Complete experiment and review | P8: B1B, then B2 if authorized; P5 judge if time |
| 6 | Results and evidence export | Rest of P6; P7 if time |
| 7 | Optional contradictory-caption trials | P9 |
| 8 | Submission | P10 |

The slice trial belongs to frozen batch B1A and counts toward the experimental budget. If decision D-SLICE approves a pilot instead, the slice clip is a pilot attempt, stored under `pilot/`, excluded from results, and B1A is then frozen and run with B1B.

### 7.5 Event-day timeline (Track E, the default)

Track E assumes no project code before 9:50. Track P, pre-building against mock data the evening before, applies only if the organizers permit pre-written code in writing; even then the provider adapter is written only after the tutorial is read.

| Time (PST) | Owner A | Owner B | Gate |
|---|---|---|---|
| 9:00-9:50 | Rules, tutorial, API key, fill provider notes | Rules, capture station, measure the box | Rules answers recorded |
| 9:50-10:10 | Step 1: smoke clip with the tutorial quickstart | Step 2: Phase 1 CORE prompt | One real clip, or a named blocker |
| 10:10-10:30 | Film all four angles together with B, three takes each. Claude Code: Phase 3 CORE, then the Phase 4 slice path | Film with A. Claude Code: Phase 2 CORE | Recordings saved, originals untouched |
| 10:30-11:00 | Check the adapter against the notes | Measure the A4 capture, capture check, oracle, write the base scene. Claude Code: Phase 5 CORE and the Phase 6 slice | A4 capture valid |
| 11:00-11:20 | Both: read captions, protocol freeze, B1A freeze, authorization, dry run. A runs the slice trial | Both, as left | First experimental attempt submitted |
| 11:20-11:45 | Measure captures A1 to A3. Claude Code: rest of Phase 4 | Slice clip: frames, early-frame measurements, start state, review, compare, report | Slice trial has a ledger row by 11:45 |
| 11:45-12:00 | Both: capture checks, oracle, B1B captions, B1B freeze, authorization, dry run. A runs B1B | Both, as left | B1B submitted before lunch |
| 12:00-12:30 | Lunch | Lunch | Tier decision at 12:30 |
| 12:30-1:30 | Only if B2 is authorized: Reasoner path, captions, B2 freeze and run | Measure and review B1 clips. Claude Code: rest of Phase 6 | Primary ledger on live clips; checkpoint recorded |
| 1:30-2:30 | B3 if gates are green; otherwise help review | Evaluate B2 and B3 clips; validate, export, pitch data. Dashboard only if all else is done | Feature freeze at 2:30 |
| 2:30-4:40 | Step 8 | Step 8 | Submitted by 4:40 |

### 7.6 Cut lines and deferral order

| Time | Condition | Action |
|---|---|---|
| 10:30 | No real clip from the smoke test | A stays with Reactor staff. Prepare the `import-clip` path. |
| 12:00 | No experimental clip yet | Drop B2 and B3. All effort on B1. |
| 12:30 | Latency high or credits tight | Stay at MINIMUM. No new authorization. |
| 1:00 | B1 not fully reviewed | Skip the dashboard. Use `report.html`. |
| 1:30 | Fewer than 8 completed trials | Skip B3. Finish review and validation. |
| 2:30 | Always | Feature freeze. |
| 4:15 | Always | X post live. |
| 4:40 | Always | Form submitted. |

When time is short, defer in this order, first to go at the top:

1. Seed repetitions (B4)
2. Second evaluator model
3. Additional provider implementations and `lookup`
4. Custom web review and measure views
5. Complex dashboard features (boundary diagram, caption drawer)
6. Extra export formats (CSV, zip)
7. Advanced CLI commands (`replay create`, concurrency options)
8. VLM judge
9. Reasoner condition (B2)
10. Contradiction stretch (B3)

Never deferred: the physics oracle, real FastPAN2 integration, reference-label isolation, experimental controls, caption and clip provenance, attempt logging and the evidence ledger.

### 7.7 Effort estimates (human time with Claude Code, PROPOSAL)

| Phase | CORE minutes | Owner |
|---|---|---|
| P0 | 50 before hacking, 25 after | A and B |
| P1 | 20 | B |
| P2 | 40, half of it filming and measuring | B |
| P3 | 15 for templates; 35 more for the Reasoner path | A |
| P4 | 50 | A |
| P5 | 25; 25 more for the judge | B |
| P6 | 35 | B |
| P7 | 45 if reached | B |
| P8 | 75, mostly waiting, measuring, reviewing | A and B |
| P9 | 20 | A |
| P10 | 130 | A and B |

---

## 8. Phases

Each phase lists CORE and DEFER requirements. Prompts build CORE items unless told otherwise. Each prompt ends with a stop instruction. All commands are written one per line and run the same on macOS, Linux and Windows. If `npm run ponr -- <args>` is awkward in a shell, `npx tsx src/cli/ponr.ts <args>` is equivalent.

---

### Phase 0 — Rules, environment, provider documentation, authentication, capability discovery, smoke test

**1. Objective.** Know what is allowed, prove the tools work, read the real Reactor FastPAN2 tutorial, and obtain one real FastPAN2 clip with its capabilities written down.

**2. Dependencies and prerequisites.** Event registration. Reactor credentials issued at the event (ANNOUNCEMENT). Laptop with Node.js, git, ffmpeg, ffprobe and Claude Code. An LLM key and dollar cap only if batch B2 or the judge may be used.

**3. Scope and exclusions.**
- In scope: organizer answers, environment checks, `PROVIDER_NOTES.md`, `provider-facts.json`, one smoke clip, path decision, decisions D-SLICE, D-LLM, D-SYNC.
- Out of scope: project code beyond an optional throwaway smoke script. Experimental clips. Caption tuning.

**4. Files.** `docs/EVENT_RULES.md`, `docs/PROVIDER_NOTES.md` (Appendix B), `experiment/provider-facts.json`, `docs/DECISIONS.md`, `smoke/` (not in git), optional `scripts/smoke.*`.

**5. Technical requirements.** All CORE.

Part A, before hacking starts (reading and setup only):

1. Run the environment checks in item 8. Record the operating system, shell and tool versions in `docs/DECISIONS.md`.
2. Read the Luma listing, the organizer updates, the two model cards and section 2 of this spec.
3. Prepare materials: box, ruler, tape, protractor or phone level app, phone stand, plain backdrop, steady light.
4. Keep the kickoff questions from Appendix E at hand.

Part B, at the event:

1. Ask the organizer questions (U10, U11). Record answers, who answered and when. Without written permission for pre-written code, use Track E.
2. Open the Reactor FastPAN2 tutorial. Copy the relevant parts into `docs/PROVIDER_NOTES.md` verbatim, each line with its source.
3. Ask Reactor staff about U4, U7, U8, U9, U12, U13 and U14.
4. Run the tutorial's own quickstart for one 5-second image-to-video clip with a benign 1248 by 704 image. Use the tutorial's example as written.
5. Record wall-clock latency from submit to success, download time, and output files.
6. Probe the clip. Record resolution, frame rate, frame count and duration. Compare the output aspect ratio with the input.
7. Extract output frames 0, 1 and 2. Compare frame 0 with the input image by eye and record the finding as `true`, `false` or `UNKNOWN`. Do not assume.
8. Fill `experiment/provider-facts.json` with: provider name, model identifier, path, and each capability as `true`, `false` or `UNKNOWN`. Every value must be traceable to a line in the notes.
9. Choose the path:

| Finding | Decision |
|---|---|
| FastPAN2 runs on the HTTP clip API | Path `HTTP_CLIP`. TypeScript adapter. |
| Live session only, with a documented way to obtain an MP4 | Path `LIVE_SESSION`. A small script in the tutorial's language may be wrapped, or clips are imported. |
| No programmatic path within 40 minutes | Path `MANUAL`. Clips are generated through the provider's interface and registered with `import-clip` as `live-manual`. |

10. Record decisions: D-SLICE (slice trial as batch B1A, or as an approved pilot), D-SYNC (how two laptops share code), D-LLM (provider, models, dollar cap, or "no LLM").

**6. Data contracts.** `PROVIDER_NOTES.md` header carries `status: UNVERIFIED | VERIFIED` and `path`. `provider-facts.json` matches `Protocol.provider` in section 6.2.

**7. Claude Code prompt.**

```text
You are helping with Phase 0 of PONR. Read docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md ("the spec") sections 0, 2, 3 and the Phase 0 section first.

Task:
1. If missing, create docs/EVENT_RULES.md, docs/PROVIDER_NOTES.md (from Appendix B, status UNVERIFIED), docs/DECISIONS.md (dated decision log plus a sign-off table for phases 0 to 10 and decisions D-SLICE, D-SYNC, D-LLM, D-PILOT, D-BOX, D-TOL, D-RAW), and experiment/provider-facts.json as a template whose values are all the string "UNKNOWN".
2. Create .gitignore entries for .env, smoke/, artifacts/, experiment/captures/ and node_modules/.
3. Write no provider code. Wait until I say docs/PROVIDER_NOTES.md has been filled in from the real Reactor tutorial.
4. When I say so, read the notes and report: (a) the path they establish, (b) every value needed for a generation request that the notes do not contain, (c) whether the notes document idempotency keys, job lookup, seeds and input image resizing. Fill nothing from memory.
5. Only if I ask, write scripts/smoke.<ext> in the tutorial quickstart's language, using only endpoints, fields and identifiers present in the notes. It reads the key from the environment, makes exactly one generation request with no retry, never prints the key or a signed URL, saves a redacted response to smoke/response.redacted.json and the clip to smoke/clip.mp4.
6. Do not run it. Show me the command and wait.

Follow section 3 of the spec. No guesses about Reactor or FastPAN2. No network calls. List files created and open gaps, then STOP.
```

**8. Tests and verification commands.**

```text
node -v
npm -v
git --version
ffmpeg -version
ffprobe -version
claude --version
ffprobe -v error -show_streams smoke/clip.mp4
ffmpeg -y -i smoke/clip.mp4 -frames:v 3 smoke/frame_%03d.png
```

Confirm the Claude Code command name and installation in its official docs: https://docs.claude.com/en/docs/claude-code/overview. After Phase 1 exists, also run `npm run ponr -- scan-secrets smoke`.

**9. Acceptance criteria.**
- Rules answers on pre-written code, coding agents, data capture and clip sharing are recorded, or the absence of an answer is recorded with a name.
- `PROVIDER_NOTES.md` has status `VERIFIED`, a path, the model identifier and every input field of the smoke request, each traceable to the tutorial.
- `provider-facts.json` has no guessed value. Unknowns say `UNKNOWN`.
- One real clip is saved with probe output, latency, the frame-0 finding and the aspect-ratio finding. Or a blocker is recorded with the Reactor contact's name.
- U1 to U9 and U12 to U14 each have an answer or `STILL UNKNOWN`.

**10. Failure handling and fallback.**
- Tutorial cannot be opened: get the content from Reactor staff. Do not substitute general Reactor docs.
- Credentials fail: 15-minute timebox, then staff help. B continues with Phase 1.
- Smoke request refused by moderation: change the image, record the failure, try once more with approval.
- No programmatic path: choose `MANUAL`. The experiment remains valid with `live-manual` provenance.

**11. Deliverables.** `EVENT_RULES.md`, verified `PROVIDER_NOTES.md`, `provider-facts.json`, decisions, the smoke clip with probe output.

**12. Human review checkpoint.** Both owners read the notes against the tutorial on screen and confirm every provider fact. Sign Phase 0.

**13. Stop conditions.** Organizers forbid the approach. No FastPAN2 access by 11:00. Any provider detail would have to be guessed.

**14. Estimated effort.** 50 minutes before hacking, 25 after.

**15. Ownership.** A: provider and smoke. B: rules and materials. Both: checkpoint.

---

### Phase 1 — Repository, schemas, run directories, protocol and batch model

**1. Objective.** A single-package repository with strict schemas, mode-separated run directories, and the protocol and batch freeze commands.

**2. Dependencies and prerequisites.** Phase 0 rules answer permitting code. Environment checks passed.

**3. Scope and exclusions.**
- In scope: package setup, `CLAUDE.md`, schemas, file and hash utilities, canonical JSON, run directories, `doctor`, `hash`, `scan-secrets`, `run-init`, `protocol init`, `protocol freeze`, `batch freeze`, `make-mock-clips`.
- Out of scope: physics, captions, provider, runner, review, report.

**4. Files.** `CLAUDE.md`, `README.md`, `NOTICE.md`, `.env.example`, `package.json`, `tsconfig.json`, `src/core/schemas/*.ts`, `src/core/{fsio,hash,canonical,redact,runDir}.ts`, `src/cli/ponr.ts`, `src/cli/commands/{doctor,hash,scan-secrets,run-init,protocol,batch,make-mock-clips}.ts`, `tests/{schemas,canonical,runDir,protocol,batch,redact}.test.ts`.

**5. Technical requirements.**

- [CORE] One `package.json`. Scripts: `ponr`, `test`, `typecheck`. `dev` and `build` are added in Phase 7.
- [CORE] Schemas for every type in section 6, split by file as in section 5.3. Reject non-finite numbers and unknown enum values. Enforce `0 < dimensionUncertaintyCm <= 0.1 * min(width, height)`.
- [CORE] `fsio.ts`: atomic JSON write, append-one-line to JSONL, traversal-safe path join, read-and-validate.
- [CORE] `canonical.ts`: canonical JSON with sorted keys; `hash.ts`: SHA-256 of files, strings and canonical objects.
- [CORE] `runDir.ts`: resolves `artifacts/<mode>/<runId>/`, reads `run.json`, and throws if the requested `--mode` differs from the run's mode. `run-init --mode <m>` creates a run. There is no default mode.
- [CORE] `ponr.ts`: a dispatcher that maps `ponr <name> ...` to `commands/<name>.ts`. It is not edited again.
- [CORE] `protocol init` builds a draft protocol from `experiment/box.json`, `experiment/provider-facts.json`, chosen `delta`, duration, seeds and settings. It declares all slots and batches of section 4.4 with opaque trial IDs.
- [CORE] `protocol freeze` validates, computes the hashes listed in `Protocol.hashes` from the actual files, requires both owners' names, writes `protocol.frozen.json` and `protocol.sha256`, and refuses to run twice. If `vendor/pan2/system_prompt.md` is absent, `reasonerPolicySha256` is null and the command says that B2 will not be possible in this run.
- [CORE] `batch freeze <id>` requires a frozen protocol. For each trial of the batch it reads the capture record, the oracle entry and the caption record, and fails if a capture is invalid, a reference is missing, a caption is missing or has lint findings, or a REASONER stated outcome is unset. It writes `batches/<id>.frozen.json` and its hash, and refuses to run twice for the same batch.
- [CORE] `redact.ts` and `scan-secrets`: detect key prefixes, bearer tokens and URL query strings.
- [CORE] `make-mock-clips`: calls ffmpeg from Node to make test-pattern clips for mock runs.
- [DEFER] A complete mock fixture run and a dashboard shell.

**6. Data contracts.** Sections 6.1 to 6.7.

**7. Claude Code prompt.**

```text
You are implementing Phase 1 of PONR. Read the spec (docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md) sections 3, 4.4, 4.5, 4.9, 4.12, 5 and 6, then the Phase 1 section. Build the items marked [CORE] only.

Build:
1. CLAUDE.md with the content of Appendix A.
2. One npm package (no workspaces): TypeScript strict, tsx, vitest, zod. Latest stable versions; commit the lockfile. Scripts: ponr, test, typecheck.
3. src/core/schemas/ split exactly as section 5.3 lists, with Zod schemas for every type in section 6 and inferred types. Enforce the dimension-uncertainty bound and reject non-finite numbers.
4. src/core/fsio.ts, canonical.ts, hash.ts, redact.ts, runDir.ts as the Phase 1 requirements describe. runDir must throw when the requested mode differs from the run's mode; there is no default mode and no fallback.
5. src/cli/ponr.ts as a dispatcher that loads commands/<name>.ts by name, plus commands: doctor (prints OS, shell if known, Node, ffmpeg, ffprobe versions), hash, scan-secrets, run-init, protocol (init, freeze), batch (freeze), make-mock-clips. Every command that touches a run requires --mode and --run.
6. protocol freeze and batch freeze exactly as specified, including refusal to run twice and the null reasonerPolicySha256 case. Capture, oracle and caption inputs do not exist yet: define the file locations they will be read from (section 5.4) and test with small fixture files written by the tests.
7. Tests: schemas reject bad enums, NaN and out-of-bound dimension uncertainty; canonical JSON is key-order independent; runDir rejects a mode mismatch and a missing mode; protocol init declares 14 slots in batches B1A (1), B1B (7), B2 (4), B3 (2) with opaque IDs that contain no angle ID or condition name; protocol freeze and batch freeze happy paths and every refusal; a second freeze of the same batch fails; scan-secrets finds a planted fake key and a signed-URL query string.

Do not implement physics, captions, provider code, the runner, review or reports. No network calls. No server.

When done: run npm run typecheck and npm test, show the output, run npm run ponr -- doctor, list files created and anything uncertain, commit locally as "phase 1: core, run directories, protocol and batch freeze", and STOP. Do not push.
```

**8. Tests and verification commands.**

```text
npm install
npm run typecheck
npm test
npm run ponr -- doctor
npm run ponr -- run-init --mode mock --run dev1
npm run ponr -- protocol init --mode mock --run dev1 --delta 5 --duration 5
npm run ponr -- hash CLAUDE.md
git log --oneline -n 3
```

**9. Acceptance criteria.**
- Type check and tests pass.
- A command given the wrong `--mode` for a run, or no `--mode`, exits non-zero.
- Protocol and batch freezes are refused when inputs are incomplete and when repeated.
- No secret values in the repository.

**10. Failure handling and fallback.**
- Dependency trouble: keep only typescript, tsx, vitest and zod.
- Short on time: schemas for protocol, batch, authorization, capture, caption, attempt, review and result come first. LLM budget and judge schemas can follow with their DEFER features.

**11. Deliverables.** Committed repository passing checks, with schemas, utilities, dispatcher and freeze commands.

**12. Human review checkpoint.** B reads the schemas against section 6. A confirms `AttemptRecord`, `GenerationInput` and `provider-facts.json` can hold everything in the notes. Both sign Phase 1.

**13. Stop conditions.** A schema cannot represent something the provider requires. Fix the contract with both owners first.

**14. Estimated effort.** 20 minutes.

**15. Ownership.** B.

---

### Phase 2 — Capture protocol, measurement, deterministic physics oracle

**1. Objective.** Valid real release recordings with signed, measured start frames, validated assumptions, and a tested oracle that gives each reference outcome.

**2. Dependencies and prerequisites.** Phase 1. Materials. Organizer permission for data capture (U10).

**3. Scope and exclusions.**
- In scope: capture protocol, start-frame extraction, signed angle from four points or a direct reading, capture checks, physics functions, oracle, `tools/measure.html`.
- Out of scope: generated clips, captions, automatic angle detection, React views.

**4. Files.** `docs/CAPTURE_PROTOCOL.md`, `tools/measure.html`, `src/core/{physics,angle}.ts`, `src/cli/commands/{plan-angles,capture,measure,oracle}.ts`, `tests/{physics,angle,capture}.test.ts`, `experiment/box.json`, `experiment/captures/<angleId>/`.

**5. Technical requirements.** All CORE.

Physics (pure functions):
- `thresholdDeg(w, h)`, `thresholdIntervalDeg(box)` with the validation of section 4.1.
- `planAngles(thresholdDeg, deltaDeg)` with the bounds of section 4.2.
- `referenceOutcome(magnitudeInterval, thresholdInterval, assumptions, requiredAssumptions)` returns `RECOVER`, `TOPPLE` or `UNKNOWN` with a reason. Overlap, a sign mismatch, or any required assumption not `SUPPORTED` gives `UNKNOWN`.
- `expectedFreeMotionDeg(box, offsetDeg, tSec)` returns `offsetDeg * (cosh(p * tSec) - 1)` with `p = sqrt(3 * 9.81 / (4 * R))`, `R` in metres.
- `flipPushDegPerSec(box, magnitudeDeg)`, informational.

Signed angle:
- Four points: table left, table right, edge end nearer the table, edge end farther from the table. The table vector defines the horizontal. The signed tilt is the angle of the edge from the table's normal, positive when the far end leans toward image right. Camera roll cancels.
- Reject an edge shorter than 100 pixels and a table segment shorter than 100 pixels.
- A direct reading takes a magnitude and a direction and uses the larger default uncertainty.

Capture workflow:
- `capture add --angle <id> --recording <path> --fps <n> --start-frame <n>` hashes the recording, extracts the start frame and the frames about 100 ms before and after, scales and center-crops each to 1248 by 704 with the aspect ratio preserved, and writes a `capture.input.json` template for the human to complete: real outcome, labeler, surface level reading, pivot slip, and a status and note for each required assumption.
- `measure add --target capture --angle <id> --role start|before|after` with `--points "x1,y1;x2,y2;x3,y3;x4,y4"` or `--direct-deg <n> --direction left|right`.
- `capture check --angle <id>` validates the completed input file, computes the stillness and free-motion checks of section 4.3, sets `START_NEAR_REST` from them, verifies the sign against `leanDirection`, and writes `capture.json` with `captureValid` and reasons.
- `oracle` writes entries for every valid capture present. It works with one capture, for the slice.

`tools/measure.html`: one static file with no dependencies and no network use. Opened from disk. Loads an image through a file input, takes four clicks in the stated order, draws the lines, shows the signed angle, and prints the exact `measure add` arguments to copy.

Capture protocol document: camera level with the box centre, side-on within about 5 degrees, landscape, 60 fps or more, table edge visible, a thin tape stop at the pivot edge if the box slides, hold with one fingertip and lift it straight up, hold still for a full second before release, three takes per angle, no faces in frame, originals never edited.

**6. Data contracts.** `BoxSpec`, `AngleReading`, `CaptureRecord`, `OracleEntry`.

**7. Claude Code prompt.**

```text
You are implementing Phase 2 of PONR. Read CLAUDE.md, then the spec sections 4.1, 4.2, 4.3, 6.3, Appendix G and the Phase 2 section.

Build:
1. src/core/physics.ts with the pure functions listed in the Phase 2 requirements. No I/O, clock or randomness.
2. src/core/angle.ts: signed tilt from four points as specified, direct readings, and the rejections listed.
3. tests/physics.test.ts and tests/angle.test.ts covering every vector in Appendix G, including signed cases, rotated-camera cases, the dimension-uncertainty bounds, UNKNOWN on interval overlap, UNKNOWN on a sign mismatch and UNKNOWN when a required assumption is not SUPPORTED.
4. Commands plan-angles, capture (add, check), measure (add) and oracle as specified. capture add calls ffmpeg from Node, preserves aspect ratio when producing 1248x704 PNGs, records SHA-256 of the recording and the start image, and never modifies the recording. capture check implements the stillness and free-motion checks exactly as section 4.3 defines them and stores the angular-velocity estimate with its uncertainty.
5. tools/measure.html: a single self-contained static file (inline script and style, no external requests) that loads an image from a file input, collects four clicks in the order table-left, table-right, edge-near, edge-far, draws the two lines, shows the signed angle using the same formula as src/core/angle.ts, supports reset, and prints the --points string for measure add. State the click order on the page.
6. docs/CAPTURE_PROTOCOL.md as a numbered checklist from the Phase 2 requirements.
7. tests/capture.test.ts: stillness PASS and FAIL; free-motion PASS, UNCERTAIN and FAIL; a sign opposite to leanDirection makes the capture invalid; oracle works with a single valid capture.

Do not add computer-vision angle detection, React code, captions or provider code. All measured values come from the human; never invent them.

When done: run npm run typecheck and npm test, show output, show npm run ponr -- plan-angles --width 10 --height 20 --delta 5, list files changed, commit locally as "phase 2: capture, signed measurement, physics oracle", and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run ponr -- plan-angles --width 10 --height 20 --delta 5
npm run ponr -- capture add --angle A4 --recording experiment/captures/A4/take2.mov --fps 120 --start-frame 37
npm run ponr -- measure add --target capture --angle A4 --role start --points "212,640;1010,644;655,640;902,362"
npm run ponr -- measure add --target capture --angle A4 --role before --points "..."
npm run ponr -- measure add --target capture --angle A4 --role after --points "..."
npm run ponr -- capture check --angle A4
npm run ponr -- oracle
```

Expected `plan-angles` targets for a 10 by 20 cm box: about 11.57, 21.57, 31.57 and 41.57 degrees. The point values above are placeholders.

**9. Acceptance criteria.**
- All Appendix G vectors pass.
- Each capture used in a batch has: a signed start angle with uncertainty, a passing stillness check, a free-motion result that is not `FAIL`, every required assumption `SUPPORTED`, `captureValid: true`, and a sign that matches `leanDirection`.
- Each measured interval is clear of the threshold interval, and the four angles are in order.
- The human-labeled real outcome equals the reference for each capture.
- Start images are 1248 by 704, show no hand or person, and carry hashes.

**10. Failure handling and fallback.**
- Real outcome disagrees with the reference: look for a push, sliding or uneven mass. Reshoot. If it persists, change `delta` or the box before the protocol is frozen.
- Free-motion check `UNCERTAIN`: the capture may be used only if both owners accept it and the assumption note says so; otherwise reshoot.
- `tools/measure.html` unavailable: use a protractor or phone level at capture time and enter a direct reading. Uncertainty becomes 2 degrees.
- Only three valid angles in time: freeze the batch without the missing trial. It is reported as planned and unattempted.

**11. Deliverables.** `box.json`, captures with records, oracle entries, physics and angle tests, capture protocol, measurement aid.

**12. Human review checkpoint.** Both owners watch each real recording and confirm the outcome, the first free frame, the stillness before release and the measured angle. Sign Phase 2.

**13. Stop conditions.** The real outcomes cannot be made to agree with the formula for this box.

**14. Estimated effort.** 40 minutes, about half filming and measuring.

**15. Ownership.** B. A helps film.

---

### Phase 3 — Caption schema, template captions, optional Reasoner captions, provenance

**1. Objective.** A validated, linted, hashed caption with provenance for every trial of the batch about to be frozen. Template captions need no LLM.

**2. Dependencies and prerequisites.** Phase 1. Real captions need a capture and oracle entry from Phase 2 and `experiment/base_scene.json`. The Reasoner path additionally needs the LLM budget file, the vendored policy and approval.

**3. Scope and exclusions.**
- In scope: caption schema, base scene validation, templates for OPEN, GROUNDED and CONTRADICTORY, lint, provenance, `captions` commands. Optionally the Reasoner path and LLM budget enforcement.
- Out of scope: sending captions to the provider. Any wording change after the protocol freeze. Editing the vendored policy.

**4. Files.** `experiment/base_scene.json`, `src/captions/{captionSchema,templates,build,lint,provenance}.ts`, `src/cli/commands/captions.ts`, `tests/captions.*.test.ts`. For the Reasoner path: `vendor/pan2/{system_prompt.md,SOURCE.md}`, `src/captions/reasoner.ts`, `src/llm/{types,mock,<provider>}.ts`, `src/core/llmBudget.ts`, `experiment/llm-budget.json`.

**5. Technical requirements.**

- [CORE] `captionSchema.ts` enforces section 2.2 exactly.
- [CORE] `base_scene.json` holds the six non-event keys, is written by a human from Appendix C.1, is validated, and is linted with the Appendix C.4 list. One base scene for all angles.
- [CORE] Templates from Appendix C.2: base scene plus exactly one event covering `0 to D`, one static camera entry and one contained action. Output is byte-identical for identical input.
- [CORE] GROUNDED takes its outcome from the oracle entry. A reference of `UNKNOWN` produces no caption.
- [CORE] CONTRADICTORY takes the opposite outcome and is allowed only for A1 and A4 in batch B3.
- [CORE] OPEN states no outcome. A lint finding in an OPEN caption or the base scene blocks the batch freeze with `CAPTION_OUTCOME_LEAK`.
- [CORE] Stated outcome: `NONE` for OPEN, known by construction for GROUNDED and CONTRADICTORY.
- [CORE] Provenance: hashes, byte size, lint findings, flags. OPEN always carries `OPEN_CONDITION_OFF_POLICY`. Every caption carries `TOKEN_BUDGET_UNVERIFIED` and `PROVIDER_REWRITE_UNKNOWN` until the notes say otherwise.
- [CORE] Size guard: fail if the serialized caption exceeds 12 KiB (the platform request limit is 16 KiB, VERIFIED-PLATFORM). Warn above 3,500 characters.
- [CORE] No negative prompt is built. FastPAN2 takes none (VERIFIED for the model). Change only if the notes require one.
- [CORE] `captions show --trial <id>` prints the event text. `captions lint` reports findings. Neither prints to a reviewer-facing file.
- [DEFER] **Reasoner path.** Download `system_prompt.md` from `https://raw.githubusercontent.com/ifm-ai/PAN2/0fb907b6e16a82ead6d691d1de2eef6299c71e9a/inference/pan-prompt-rewriter/system_prompt.md` into `vendor/pan2/` unchanged. Verify with `ponr hash` that its SHA-256 is `cf2b8356c664c62c8727204661617cd66807d9ca57cf2ff9ff7441db338eb894` (computed for this spec on 12 Dec 2026). Record URL, commit, license (Apache-2.0) and hash in `SOURCE.md`. Do this **before the protocol freeze** if B2 may be wanted.
- [DEFER] The Reasoner request: system message is the vendored policy byte for byte; user message is the JSON text `{"original_prompt": <Appendix C.3>, "duration_sec": D}` plus the start image. No angle, dimension, threshold or outcome. Parse `{"refined_prompt": "<string>"}`, parse the inner string, validate. One correction request on a schema failure. All raw replies saved. At most two calls per trial.
- [DEFER] Reasoner stated outcome: a human reads the event text and runs `captions set-outcome`. `UNSET` blocks the B2 freeze.
- [DEFER] `llmBudget.ts` implements section 4.13. Real LLM commands require `--llm live --approve-llm`; `--llm mock` is allowed only in mock runs; a missing flag or budget file fails.
- [DEFER] One real `VisionLLM` adapter for the provider named in `DECISIONS.md`, written against the installed SDK's type definitions.

**6. Data contracts.** `CaptionRecord`, `VisionLLM`, `LlmBudget`, `LlmCallRecord`. Caption object per section 2.2.

**7. Claude Code prompt.**

```text
You are implementing Phase 3 of PONR. Read CLAUDE.md, then the spec sections 1.2, 2.2, 4.4, 4.6, 4.11, 4.13, 6.4, 6.7, Appendix C and the Phase 3 section. Read docs/PROVIDER_NOTES.md for how the provider accepts captions. Build [CORE] items now. Build the [DEFER] Reasoner path only if I write "include the Reasoner path".

CORE:
1. src/captions/captionSchema.ts enforcing section 2.2 completely: seven keys in order on serialization, subject ID format, contiguous event ranges from 0 to the duration, allowed camera tags, action strings that begin with a registered subject ID, 200-word limits, artifacts null.
2. src/captions/templates.ts with the Appendix C.2 texts as constants, parameterized only by lean direction and duration. src/captions/build.ts assembles base scene plus one event for OPEN, GROUNDED and CONTRADICTORY, deterministically.
3. src/captions/lint.ts with the Appendix C.4 list; src/captions/provenance.ts producing CaptionRecord with the flags the requirements name.
4. Command captions with subcommands build (--condition OPEN|GROUNDED|CONTRADICTORY, per trial or per batch), lint, show and set-outcome. Validate experiment/base_scene.json against the schema and the lint list before building anything.
5. Tests: the schema rejects each rule violation; the three templates differ only in event_description and the action string; OPEN and the Appendix C.1 fixed sentences contain no lint term; GROUNDED matches the oracle outcome; CONTRADICTORY is the opposite and is refused for A2 and A3; a reference of UNKNOWN yields no caption; hashes are stable; a caption over 12 KiB is refused.

DEFER (only when asked):
6. src/core/llmBudget.ts implementing section 4.13 exactly, with tests: missing budget file refuses; null assumed maximum refuses; worst-case projection over the cap refuses before any call; unknown usage charges the assumed maximum; every call appends one line to llm-calls.jsonl.
7. src/llm/types.ts, mock.ts and one real adapter for the provider named in docs/DECISIONS.md. Read the installed SDK's type definitions for the image-input shape; do not write it from memory. Return provider-reported token usage when available.
8. src/captions/reasoner.ts as specified, failing clearly if vendor/pan2/system_prompt.md is missing or its hash differs from the protocol. Tests with the mock LLM: the request contains no degree value, no dimension, no threshold and neither outcome word; a malformed reply triggers exactly one correction call; raw replies are saved.
9. captions build --condition REASONER requires --llm live --approve-llm, prints the planned calls and projected worst-case cost, and exits non-zero if either flag or the budget is missing.

Never send anything to the world-model provider. No real LLM call in tests. Do not adjust caption wording to improve results.

When done: run npm run typecheck and npm test, show output, show the OPEN and GROUNDED captions for the fixture A4 trial, list files changed, commit locally, and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run ponr -- captions build --mode live --run <runId> --batch B1A
npm run ponr -- captions lint --mode live --run <runId>
npm run ponr -- captions show --mode live --run <runId> --trial <trialId>
npm run ponr -- hash vendor/pan2/system_prompt.md
npm run ponr -- captions build --mode live --run <runId> --batch B2 --llm live --approve-llm
npm run ponr -- captions set-outcome --mode live --run <runId> --trial <trialId> --outcome TOPPLE
```

The last three lines apply only to the Reasoner path.

**9. Acceptance criteria.**
- Every trial of the batch about to be frozen has a validated `caption.json`.
- OPEN, GROUNDED and CONTRADICTORY captions differ only inside `events`. A test proves it.
- No OPEN caption and no base-scene field has a lint finding.
- B1A and B1B captions were built with no LLM call and no `llm-calls.jsonl` entry.
- Reasoner path, if used: policy hash matches, every caption has a human-set stated outcome, and no request contained an angle, dimension, threshold or outcome.

**10. Failure handling and fallback.**
- No LLM or no budget: stay at MINIMUM. Nothing in B1 needs an LLM.
- Reasoner output fails the schema twice: keep both replies, leave the trial out of B2, report it as planned and unattempted. Never hand-fix a Reasoner caption.
- Provider accepts only free text (U5): send the event text and neutral request as plain text, record that structured captions were not used, and add the limitation.
- Provider rewrites captions (U4): flag every record. Do not claim attribution between reasoner and video model.

**11. Deliverables.** Base scene, template captions with provenance, tests. Optionally the vendored policy, Reasoner captions and the LLM call log.

**12. Human review checkpoint.** Before the protocol freeze, both owners read the base scene and the three template texts aloud. Before each batch freeze, both read that batch's captions. Sign Phase 3.

**13. Stop conditions.** An OPEN caption cannot be written without implying an outcome. The provider's caption handling makes the conditions indistinguishable.

**14. Estimated effort.** 15 minutes for CORE. 35 more for the Reasoner path.

**15. Ownership.** A. B reviews wording.

---

### Phase 4 — Verified provider adapter, attempt lifecycle, budget authorization, bounded runner

**1. Objective.** A runner that executes one frozen batch in one mode, within an authorized budget, with interruption-safe attempt records and stored provenance, using an adapter written only from verified notes.

**2. Dependencies and prerequisites.** Phase 1. `PROVIDER_NOTES.md` with status `VERIFIED` and `provider-facts.json`. Smoke test done.

**3. Scope and exclusions.**
- In scope: attempt state machine, authorization log, runner, mock provider, verified adapter, `import-clip`, `reconcile`, `status`.
- Out of scope: any provider feature not in the notes. Automatic resubmission. Concurrency above 1 unless documented and needed.

**4. Files.** `src/core/{attempts,authorize}.ts`, `src/provider/{types,mock,manualImport,reactor}.ts`, `src/cli/commands/{authorize,run,reconcile,import-clip,status}.ts`, `tests/{attempts,authorize,runner,manualImport}.test.ts`.

**5. Technical requirements.**

- [CORE] **Authorization.** `authorize --mode live --run <id> --add-batch <ids> --trial-cap <n> --attempt-cap <n> --by "<name>,<name>" --note <text> --confirm <runId>` appends one hash-chained line. It requires each added batch to be frozen, both names for an experimental authorization, and caps that never decrease. `--kind PILOT` creates a separate pilot authorization of at most 2 attempts, valid only if D-PILOT or D-SLICE records approval.
- [CORE] **Fail closed.** `run` requires `--mode`, `--run` and `--batch`. In a live run it also requires `--approve-live <authId>` equal to the latest authorization's ID. Any missing or mismatched item exits non-zero. The mock provider is constructed only when the run's mode is `mock`.
- [CORE] **Attempt lifecycle** exactly as section 4.10. Write `SUBMITTING` to disk, flush, then transmit. Write `SUBMITTED` with the job ID as soon as it is known.
- [CORE] **Start-up recovery.** Before doing anything else, `run` converts every `SUBMITTING` attempt in the run to `SUBMIT_AMBIGUOUS`, then polls every `SUBMITTED` attempt.
- [CORE] **Budget check.** Before `SUBMITTING`, the number of counted attempts plus one must not exceed the authorized cumulative attempt cap, and the batch must be covered.
- [CORE] **Blocked trials.** A trial with an unresolved `SUBMIT_AMBIGUOUS` attempt, or with an accepted clip, receives no new attempt.
- [CORE] **Retry** exactly as section 4.10: one automatic retry after an explicit transient failure, a new attempt record, counted.
- [CORE] **Completion.** On success, download immediately, hash, probe, store the clip and the redacted provider result, mark `accepted: true`.
- [CORE] **Timeout.** Per-job timeout from the command line, at least three times the smoke latency. On timeout, mark `TIMED_OUT` and try a documented cancel. Never state that the remote job stopped unless the provider confirms it.
- [CORE] `run --dry-run` prints the batch's trials in order, request sizes, counted attempts, the cap and what would be submitted. It calls nothing and needs no approval.
- [CORE] `reconcile --attempt <trialId>/<n>` with `--job-id <id>`, `--not-received --evidence <text> --by <name>`, or `--leave`.
- [CORE] `import-clip` as section 4.9 defines, including the caption hash check.
- [CORE] `status` prints per-trial state by trial ID, counted attempts, the cap and unresolved ambiguous attempts. It does not print conditions or references.
- [CORE] **Mock provider**: deterministic, usable only in mock runs, with configurable failure modes for tests.
- [CORE] **Reactor adapter**, written only from the notes. `prepare` performs uploads and builds the request and creates no job. `submit` is the single job-creating call. For path `HTTP_CLIP`, follow section 2.3 with the model identifier and input field names from the notes, and reject an oversized body before sending. For `LIVE_SESSION`, follow the tutorial's documented way to obtain an MP4, or use `import-clip`. For `MANUAL`, no adapter.
- [CORE] An idempotency key is generated and sent only if `provider-facts.json` says it is supported.
- [DEFER] `lookup` for reconciliation, only if documented. Concurrency above 1. Additional providers.

**6. Data contracts.** `BudgetAuthorization`, `AttemptRecord`, `GenerationInput`, `WorldModelProvider`.

**7. Claude Code prompt.**

```text
You are implementing Phase 4 of PONR. Read CLAUDE.md, then the spec sections 2.3, 2.4, 3, 4.5, 4.9, 4.10, 6.2, 6.4 and the Phase 4 section. Then read docs/PROVIDER_NOTES.md and experiment/provider-facts.json in full. Build [CORE] items.

Part 1 (always):
1. src/core/authorize.ts and the authorize command: append-only, hash-chained authorizations.jsonl; caps never decrease; experimental authorizations need two names and frozen batches; pilot authorizations are separate and capped at 2.
2. src/core/attempts.ts: the state machine of section 4.10 with atomic persistence. SUBMITTING is written and flushed before the provider's submit is called. Provide a recovery function that turns every SUBMITTING attempt into SUBMIT_AMBIGUOUS.
3. src/provider/types.ts (section 6.4) and src/provider/mock.ts, which refuses to be constructed unless the run's mode is mock and has configurable failures: explicit 429, explicit 503, model_error, moderated, poll timeout, and a thrown transport error during submit.
4. The run command: fail-closed checks, start-up recovery, budget check before SUBMITTING, blocked trials, the retry policy, immediate download with hash and probe, redaction, timeout handling and --dry-run, all as the Phase 4 requirements state.
5. Commands reconcile, import-clip and status as specified. import-clip verifies that the supplied transmitted-caption file hashes to the frozen caption hash and refuses a trial that already has an accepted clip.
6. Tests with the mock provider in a mock run: the attempt cap is never exceeded; with no authorization, or a wrong --approve-live value, or no --mode, the command exits non-zero and creates no attempt; a live run never constructs the mock provider; a transport error during submit yields SUBMIT_AMBIGUOUS and no further attempt for that trial; killing the process after SUBMITTING and restarting yields SUBMIT_AMBIGUOUS and no new job; explicit 429 is retried once as a new counted attempt; moderated is never retried; reconcile --not-received unblocks exactly one new attempt and both attempts are counted; a restart polls stored job IDs; no stored file contains a fake key or a signed-URL query string; dry-run makes no provider call.

Part 2 (only if docs/PROVIDER_NOTES.md has status VERIFIED):
7. If the path is HTTP_CLIP, write src/provider/reactor.ts using only endpoints, headers, the model identifier, input field names, limits and output file names found in the notes. Put uploads and request building in prepare and the single job-creating request in submit. Above each provider-specific constant, quote the line of the notes it comes from. For any value not in the notes, leave a named placeholder that throws at runtime and list it for me. Send an idempotency key only if provider-facts.json says it is supported.
8. If the path is LIVE_SESSION or MANUAL, do not write reactor.ts. Tell me what the notes say about obtaining an MP4 and wait.
9. Do not call the real provider.

When done: run npm run typecheck and npm test, show output, show a dry run of batch B1A in a mock run, list every provider-specific value with its source line and every gap, commit locally as "phase 4: authorization, attempt lifecycle, runner, adapter", and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run ponr -- run --mode mock --run dev1 --batch B1A --dry-run
npm run ponr -- run --mode mock --run dev1 --batch B1A
npm run ponr -- status --mode mock --run dev1
npm run ponr -- run --mode live --run <runId> --batch B1A
npm run ponr -- scan-secrets artifacts
```

The sixth line has no approval and must exit non-zero without creating an attempt.

**9. Acceptance criteria.**
- All lifecycle, budget and fail-closed tests pass.
- Every provider-specific constant in `reactor.ts` cites the notes. No runtime placeholder remains on the path used.
- A live command without a matching authorization does nothing and exits non-zero.
- Interrupting the runner at any point never produces a second job for the same attempt.
- No secret or signed URL is stored.

**10. Failure handling and fallback.**
- Adapter cannot be completed from the notes: use `import-clip`. Everything downstream is unchanged.
- Capacity or rate errors: they are explicit failures; one retry; then stop and decide whether to append an authorization with a higher attempt cap.
- Ambiguous submission: check the provider's interface for the job. Use `reconcile`. If nothing can be established, leave it ambiguous and report the trial as such.
- Credits exhausted: stop, record it, ask Reactor staff for a top-up (ANNOUNCEMENT).

**11. Deliverables.** Authorization log, attempt state machine, runner, mock provider, manual import, reconcile, status, verified adapter or a documented manual path, tests.

**12. Human review checkpoint.** A walks B through `reactor.ts` against the notes and through the SUBMITTING test. Sign Phase 4.

**13. Stop conditions.** The adapter needs a guessed value. Any test shows a path that exceeds the cap, resubmits an ambiguous request, or lets a mock record into a live run.

**14. Estimated effort.** 50 minutes.

**15. Ownership.** A.

---

### Phase 5 — Frame extraction, start-state validation, reference-withheld review, optional judge

**1. Objective.** For every accepted clip: probe it, measure its earliest frames, classify the start state, and record a human review made without reference information. Optionally add a VLM observation.

**2. Dependencies and prerequisites.** Phase 1. Signed angle code and `tools/measure.html` from Phase 2. A clip (the smoke clip or a mock clip for development). The judge additionally needs the LLM budget module and approval.

**3. Scope and exclusions.**
- In scope: `frames`, alias-based review queue, `measure add --target attempt`, `start-state`, `review next`, `review add`, `review import`. Optionally `judge`.
- Out of scope: verdicts (Phase 6), result display, automatic angle detection, web views (Phase 7), a second judge.

**4. Files.** `src/eval/{frames,review}.ts`, `src/core/startState.ts`, `src/cli/commands/{frames,start-state,review}.ts`, `tests/{frames,startState,review}.test.ts`. For the judge: `src/eval/judge.ts`, `src/cli/commands/judge.ts`, `tests/judge.*.test.ts`.

**5. Technical requirements.**

- [CORE] `frames` probes each accepted clip and stores `clipProbe`. It extracts frames 0, 1 and 2 at full resolution with their timestamps from the video stream, falling back to index over frame rate with the source recorded. It also extracts nine evenly spaced frames, first and last included, at most 768 pixels on the long side.
- [CORE] A clip that cannot be decoded is marked for validity `INVALID` with `CLIP_CORRUPT`.
- [CORE] **Review queue.** `frames` copies each accepted clip and its early frames into `review-queue/` under a random alias such as `r-07`. The alias map is stored in the run and is not printed by review or measure commands. Queue order is shuffled with a stored seed.
- [CORE] **Early-frame measurement.** `measure add --target attempt --alias <a> --frame 0|1|2` with `--points`, or `--direct-deg` and `--direction`, or `--unmeasurable BOX_ABSENT|BOX_DEFORMED|BLUR|OCCLUDED|FRAME_MISSING`. The command shows no input angle, threshold, condition or reference.
- [CORE] **Start-state classification.** `start-state` applies rules S1 to S7 of section 4.7 through a pure function in `src/core/startState.ts`, using the timestamps, the capture record and the protocol tolerances, and writes `start_state.json` with residuals and rule codes.
- [CORE] **Human review.** `review next` prints the next alias, the queue path of its clip and frames, and the label definitions of section 4.8. `review add --alias <a> --observed <label> --evidence-sufficient yes|no --condition-flags <codes> --anomalies <codes> --evidence-frames <list> --reviewer <name> [--unknown-reason <code>] [--note <text>]` writes a versioned `review.json`. `review import <file>` accepts the same content as validated JSON.
- [CORE] Review and measure commands never read or print the condition, caption, measured input angle, threshold or reference. A test enforces it.
- [CORE] The human label is the label of record. Documentation says "reference-label withheld", not blind.
- [DEFER] **Judge.** Input is only nine frames under opaque names, their indices and the clip duration. System text is the Appendix D rubric, whose hash must equal the protocol's. Output is validated against `JudgeObservation`; evidence indices must be a subset of the frames shown; one reformat retry; at most two calls per clip. Requires `--llm live --approve-llm` and the LLM budget; otherwise exits non-zero. The request hash is stored. The judge label is shown to a reviewer only after their review is saved.
- [DEFER] Web Measure and Review forms (Phase 7).

**6. Data contracts.** `AngleReading`, `StartStateRecord`, `HumanReview`, `JudgeObservation`.

**7. Claude Code prompt.**

```text
You are implementing Phase 5 of PONR. Read CLAUDE.md, then the spec sections 3 (rule 10), 4.7, 4.8, 4.11, 6.3, 6.5, Appendix D, Appendix G and the Phase 5 section. Build [CORE] items. Build the judge only if I write "include the judge".

CORE:
1. src/eval/frames.ts and the frames command: probe via ffprobe called from Node; extract frames 0, 1, 2 at full resolution with timestamps from the stream (fallback index over fps, source recorded); extract nine evenly spaced frames scaled to at most 768 px; mark undecodable clips for CLIP_CORRUPT; build review-queue/ with random aliases, a stored alias map and a stored shuffle seed.
2. Extend the measure command with --target attempt --alias --frame and the --unmeasurable option. It must not display or accept any reference information.
3. src/core/startState.ts: a pure function implementing rules S1 to S7 of section 4.7 in order, returning the classification, rule codes, expected free motion, residual and combined uncertainty per frame. The start-state command applies it to every accepted attempt with measurements.
4. src/eval/review.ts and the review command (next, add, import) as specified, with versioned files and Zod validation.
5. Tests: frame sampling returns nine indices including first and last; every Appendix G start-state vector; S1 through S7 each have a named test, including sign flip, crossed threshold, frame-0 offset, early jump on frame 1, insufficient frames, and the uncertain band between tol and tol plus combined uncertainty; a clip whose frame 0 equals the input and whose frames 1 and 2 follow expected free motion is PRESERVED; review next and measure output contain no trial ID, angle ID, condition name, caption text, threshold value or input angle (assert on captured stdout for a fixture run whose records contain all of those); review import rejects unknown codes.

DEFER (only when asked):
6. src/eval/judge.ts and the judge command as specified, using src/core/llmBudget.ts. Tests with the mock LLM: the serialized request and every attached file name contain none of the trial ID, alias map, angle ID, condition names, caption text, threshold value or measured angle; the rubric hash must equal the protocol's or the command fails; invalid JSON triggers exactly one retry; evidence indices outside the shown frames are rejected; a missing approval or budget exits non-zero.

Do not compute verdicts. No real LLM call in tests.

When done: run npm run typecheck and npm test, show output, run frames on a mock run and list review-queue/, list files changed, commit locally as "phase 5: frames, start state, reference-withheld review", and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run ponr -- frames --mode live --run <runId>
npm run ponr -- review next --mode live --run <runId>
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias r-07 --frame 0 --points "..."
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias r-07 --frame 1 --points "..."
npm run ponr -- measure add --mode live --run <runId> --target attempt --alias r-07 --frame 2 --points "..."
npm run ponr -- start-state --mode live --run <runId>
npm run ponr -- review add --mode live --run <runId> --alias r-07 --observed TOPPLE --evidence-sufficient yes --reviewer <name>
npm run ponr -- judge --mode live --run <runId> --llm live --approve-llm
```

The last line applies only if the judge is built and budgeted.

**9. Acceptance criteria.**
- The no-reference-information test passes for review and measure output.
- Every accepted clip has a probe, measurements or unmeasurable marks for frames 0 to 2, a start-state record and a human review.
- Start-state rule tests pass, one per rule.
- If the judge is used: its isolation test passes, calls stayed inside the dollar cap, and `llm-calls.jsonl` has one line per call.

**10. Failure handling and fallback.**
- No judge: human review alone is the complete MINIMUM path.
- Reviewer unsure: label `UNKNOWN` with `REVIEWER_UNSURE`.
- Clip ends mid-motion: `UNKNOWN` with `CLIP_ENDS_MID_MOTION`.
- Early frames cannot be measured: mark them unmeasurable with the reason. The classifier decides between `NOT_PRESERVED` and `UNCERTAIN`.
- Timestamps unavailable from the stream: index over frame rate, flagged.

**11. Deliverables.** Probes, early-frame measurements, start-state records and reviews for all clips available so far. Tests.

**12. Human review checkpoint.** Both owners review the slice clip independently and compare labels. If they read a label definition differently, stop: the definitions are frozen in the protocol, so record the disagreement and how each clip was labeled. Sign Phase 5.

**13. Stop conditions.** The no-reference-information test fails, or reference information is visible to a reviewer through these commands.

**14. Estimated effort.** 25 minutes for CORE. 25 more for the judge. About two minutes of human time per clip.

**15. Ownership.** B builds. Both review.

---

### Phase 6 — Comparator, ledger, counts, results hashes, static report, validation, export

**1. Objective.** Turn stored evidence into verdicts, a ledger, counts with explicit denominators, protected results hashes, a complete static report, a validation command and a reproducible evidence bundle. No model is involved. All of this is finished before the feature freeze.

**2. Dependencies and prerequisites.** Phase 1. Real use needs outputs of Phases 2 to 5.

**3. Scope and exclusions.**
- In scope: `compare`, `ledger`, `report`, `checkpoint`, `validate-run`, `export`, `pitch-data`, the contradiction block, seed-repeat separation.
- Out of scope: LLM calls, statistics beyond counts, chart libraries, editing evidence.

**4. Files.** `src/core/{compare,ledger}.ts`, `src/cli/commands/{compare,ledger,report,checkpoint,validate-run,export,pitch-data}.ts`, `tests/{compare,ledger,hashes,validateRun,export}.test.ts`, `docs/LIMITATIONS.md`.

**5. Technical requirements.**

- [CORE] `compare.ts` is a pure function implementing section 4.8 line by line and returning `TrialResult`.
- [CORE] Validity assembly, first match wins:
  1. No accepted clip: `UNKNOWN`, class `INSUFFICIENT_EVIDENCE`, `NO_CLIP`.
  2. Clip undecodable: `INVALID`, class `CONDITION_BROKEN_DURING_CLIP`, `CLIP_CORRUPT`.
  3. Capture invalid, caption lint finding on OPEN, or an input hash that differs from the frozen batch: `INVALID`, class `INITIAL_CONDITION`, with `CAPTURE_INVALID`, `CAPTION_OUTCOME_LEAK` or `INPUT_MISMATCH`.
  4. Start state `NOT_PRESERVED`: `INVALID`, class `INITIAL_CONDITION`, `START_STATE_DRIFT` plus the rule codes.
  5. Review has a condition flag: `INVALID`, class `CONDITION_BROKEN_DURING_CLIP`, with the flags.
  6. No start-state record: `UNKNOWN`, `START_STATE_NOT_MEASURED`. Start state `UNCERTAIN`: `UNKNOWN`, `START_STATE_UNCERTAIN`. No review: `UNKNOWN`, `REVIEW_MISSING`.
  7. Otherwise `VALID`, class `NONE`.
- [CORE] Physical anomalies are copied from the review onto `VALID` trials and never change validity or verdict.
- [CORE] `ledger.json` has one row per planned slot in declared order, including unattempted trials, and contains no timestamps.
- [CORE] `summary.json` follows section 6.6 with attempt-level and trial-level counts. Groups are summarized separately. Seed repeats are reported per seed and never pooled.
- [CORE] Results hashes per section 4.12. `checkpoint record <label>` and `checkpoint verify <label>`.
- [CORE] `contradictionStretch` block: each B3 trial is `FOLLOWED_CAPTION`, `FOLLOWED_START_STATE`, `NEITHER` or `NOT_DECISIVE`.
- [CORE] **`report.html`**: one self-contained static file with relative links. It contains: a mode banner; run ID, protocol hash and authorized tier; the box, threshold with interval and the four measured angles with references; a matrix with rows REAL, OPEN, REASONER, GROUNDED and columns A1 to A4, where each cell has the clip in a video element, the nine-frame strip, observed outcome, start state, validity with class and reasons, anomalies, verdict, adherence and source mode; caption event text and stated outcome per trial; attempt-level counts; trial-level counts written as `n of N` with the denominator named; flip patterns; a separate section titled "Intentional contradiction (not part of the primary evaluation)"; limitations; prior art. It must be usable alone as the demo surface.
- [CORE] **`validate-run`** checks: every record's mode belongs to the run directory; the authorization chain verifies; counted attempts are within the cap; every attempt's batch was frozen and authorized before its `submittingAt`; no trial has two accepted clips; no unresolved `SUBMITTING` attempt; every hash in each frozen batch matches the stored caption, start image and capture; every accepted clip has a probe, a start-state record and a review, with missing ones listed; rubric and policy hashes match the protocol; the ledger regenerates to the same per-batch hashes; every `live-manual` attempt has its import record. Each failure prints the trial and reason and makes the exit code non-zero.
- [CORE] **`export`** copies the frozen protocol and batches, authorization log, LLM call log, capture records and start images, captions, attempt records, clips, frames, start-state records, reviews, judge records, results, ledger, summary, report, `LIMITATIONS.md` and `NOTICE.md` into `export/`, writes a checksum list, verifies it, then runs the secret scan. Any hit fails the export. Original recordings are included only if D-RAW says so.
- [CORE] **`pitch-data`** writes `docs/pitch/pitch-data.json` from the summary, oracle and protocol: box, threshold, angles, authorized tier, counts as `n of N` strings with denominators, flip patterns, contradiction block, `live` and `live-manual` counts, protocol hash.
- [DEFER] `ledger.csv`. A zip of the export folder.

**6. Data contracts.** `TrialResult`, `ConditionCounts`, `Summary`, `Checkpoint`.

**7. Claude Code prompt.**

```text
You are implementing Phase 6 of PONR. Read CLAUDE.md, then the spec sections 1.2, 1.3, 4.7, 4.8, 4.9, 4.12, 6.6, Appendix F and the Phase 6 section. Build [CORE] items.

Build:
1. src/core/compare.ts: a pure function implementing the validity assembly of the Phase 6 requirements and the verdict, adherence, correctness and flip-pattern rules of section 4.8, in the stated order. No I/O, clock or randomness.
2. tests/compare.test.ts: one named test per validity-assembly step, per verdict rule, per adherence rule, per correctness rule and per flip pattern. Include: STAYS_TILTED gives CONTRADICTION with NO_MOTION_UNSUPPORTED; OTHER gives UNKNOWN; NOT_PRESERVED gives INVALID in class INITIAL_CONDITION and is never a CONTRADICTION; a physical anomaly on a VALID trial leaves validity and verdict unchanged; UNCERTAIN start state gives validity UNKNOWN.
3. src/core/ledger.ts and commands compare, ledger and report: ledger.json with every planned slot and no timestamps; summary.json with separate attempt-level and trial-level blocks per section 6.6; "n of N" strings that name the denominator and never show a percentage when N is below 10; groups never summed; seed repeats per seed.
4. Results hashes per section 4.12 and the checkpoint command (record, verify).
5. report.html exactly as the Phase 6 requirements list its contents: self-contained, relative links, video elements, frame strips, mode banner, separate contradiction section, limitations and prior art. No external scripts, fonts or styles.
6. validate-run with every check listed, each failure naming the trial and reason, non-zero exit on any failure.
7. export and pitch-data as specified. docs/LIMITATIONS.md from Appendix F.
8. Tests: compare and ledger run twice give identical per-batch hashes; appending B3 results leaves batchResultsSha256 for B1A, B1B and B2 and primaryResultsSha256 unchanged while the whole-ledger bytes change; a mock record inside a live run fails validate-run; a broken authorization chain fails it; an attempt submitted before its batch was authorized fails it; two accepted clips for one trial fail it; a planted fake key fails export; pitch-data counts equal summary counts; counts for a fixture with unattempted, attempted-without-clip, invalid and unknown trials match hand-computed values with correct denominators.

No model calls. No statistics, confidence intervals or accuracy percentages. compare reads evidence and writes only result.json, ledger.json and summary.json.

When done: run npm run typecheck and npm test, show output, run compare, ledger, report, checkpoint record, validate-run and export on a mock run and show the summary, list files changed, commit locally as "phase 6: comparator, ledger, report, validation, export", and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run ponr -- compare --mode live --run <runId>
npm run ponr -- ledger --mode live --run <runId>
npm run ponr -- report --mode live --run <runId>
npm run ponr -- checkpoint record --mode live --run <runId> --label after-B1
npm run ponr -- checkpoint verify --mode live --run <runId> --label after-B1
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- export --mode live --run <runId>
npm run ponr -- pitch-data --mode live --run <runId>
```

**9. Acceptance criteria.**
- Every rule in section 4.8 and every validity-assembly step has a passing named test.
- The ledger lists every planned slot. Attempt-level and trial-level counts are separate and each states its denominator.
- `checkpoint verify` passes after re-running `compare` and `ledger`.
- `report.html` opens from disk with no server and shows every item listed.
- `validate-run` passes on a clean run and fails on each broken fixture.
- Export verifies its checksums and the secret scan is clean.

**10. Failure handling and fallback.**
- Missing inputs for a trial: the comparator returns `UNKNOWN` with the reason. The row is always present.
- Report problems: the ledger and summary JSON remain the evidence tables; fix the report before the freeze.
- Export scan finds a secret: write a corrected redacted record as a new version, note it in `DECISIONS.md`, export again. Never hand-edit the export.

**11. Deliverables.** Comparator with tests, ledger, summary, hashes and checkpoints, static report, `validate-run`, export, pitch data, limitations.

**12. Human review checkpoint.** A reads the truth-table tests against section 4.8. B checks the slice trial's ledger row by hand against its evidence files. Sign Phase 6. After this, a change to decision logic means a new decision-logic version, which the frozen protocol does not allow; it would require a new run.

**13. Stop conditions.** Results hashes are not reproducible. Any count cannot be traced to evidence.

**14. Estimated effort.** 35 minutes.

**15. Ownership.** B.

---

### Phase 7 — React research dashboard (optional)

**1. Objective.** A clearer view of the same evidence the static report shows. Nothing depends on it.

**2. Dependencies and prerequisites.** Phase 6 output files. At least 45 minutes before the freeze with B1 reviewed.

**3. Scope and exclusions.**
- In scope: a read-only Results view. Then, if time allows, a boundary diagram, a caption drawer, and web forms for measurement and review.
- Out of scope: authentication, hosting, chart libraries, animations, computing verdicts in the browser, running the provider from the browser.

**4. Files.** `vite.config.ts`, `src/web/**`. Adds `dev` and `build` scripts and the React and Vite dependencies.

**5. Technical requirements.** All DEFER, in this order.

1. Results view reading `ledger.json`, `summary.json`, the protocol and batch files through a read-only Vite dev-server plugin bound to localhost: the same matrix, chips, counts with denominators, contradiction section, limitations, prior art and mode badge as `report.html`.
2. Explicit empty, loading, error, invalid and unknown states. Text and icon with every color. Light and dark support. Visible keyboard focus.
3. Boundary diagram: an SVG computed from the box and oracle with the box to scale, pivot, centre of mass, vertical through the pivot, threshold band and four signed angle markers.
4. Caption drawer with event text, stated outcome and provenance flags.
5. Web Measure and Review forms that post to two validated localhost endpoints writing the same files as the CLI. They show no reference information. They use aliases.
6. No number appears that is not in the ledger or summary.

**6. Data contracts.** Reads existing files. No new stored types.

**7. Claude Code prompt.**

```text
You are implementing Phase 7 of PONR, which is optional. Read CLAUDE.md, then the spec sections 1.2, 1.3, 4.8, 5.1, 6.6 and the Phase 7 section. Build the numbered items in order and stop when I say time is up.

Build:
1. Add react, react-dom, vite and the Vite React plugin, with dev and build scripts. Vite root is src/web.
2. A read-only Vite dev-server plugin on localhost that serves a run's ledger, summary, protocol, batches, captions and media through the traversal-safe resolver. It requires the run's mode in the URL and refuses a mismatch.
3. A Results view equivalent to report.html: mode badge, run and protocol identifiers, matrix (rows REAL, OPEN, REASONER, GROUNDED; columns A1 to A4), per-cell clip and chips for observed outcome, start state, validity class and reasons, anomalies, verdict, adherence and source mode, attempt-level and trial-level counts using the summary's "n of N" strings, flip patterns, a separate section titled "Intentional contradiction (not part of the primary evaluation)", limitations and prior art.
4. Then, only if I say continue: BoundaryDiagram with geometry computed from the box and oracle and a unit test that the centre of mass lies on the vertical through the pivot at the threshold angle; CaptionDrawer; web Measure and Review forms that use aliases, show no reference information and write the same files as the CLI commands.

Do not compute verdicts or counts in the browser. Do not invent data for missing fields. Plain CSS, no UI or chart library, no animation work.

When done or when told to stop: run npm run typecheck and npm test, tell me the dev URL, list files changed, commit locally as "phase 7: dashboard", and STOP.
```

**8. Tests and verification commands.**

```text
npm run typecheck
npm test
npm run dev
npm run build
```

Manual checklist: the badge shows the run's mode; every planned slot has a cell; counts equal `summary.json`; contradiction clips appear only in their section; Review and Measure forms show no reference information.

**9. Acceptance criteria.** Numbers on screen equal the summary. A mock or replay run cannot be mistaken for a live one. The view was understood in about 30 seconds by someone outside the team.

**10. Failure handling and fallback.** Not started by 1:00, or not working by 2:15: use `report.html`. That is the planned fallback, not a failure.

**11. Deliverables.** Results view on live data, if reached.

**12. Human review checkpoint.** A checks every on-screen number against the ledger. Both read every sentence against section 1.3. Sign Phase 7 or mark it skipped.

**13. Stop conditions.** 2:30. Earlier if the view shows a number or claim not backed by the ledger.

**14. Estimated effort.** 45 minutes if reached.

**15. Ownership.** B.

---

### Phase 8 — Experimental run, validation, feature freeze

**1. Objective.** Run the frozen batches honestly, each under an explicit authorization, and end with a validated ledger, checkpoints and a frozen build.

**2. Dependencies and prerequisites.** CORE of Phases 1 to 6. The slice trial (B1A) already run, or a pilot used instead. Both owners present for freezes and authorizations.

**3. Scope and exclusions.**
- In scope: B1B freeze, authorization and run; measurement, start state, review, comparison; the 12:30 tier decision; optionally the B2 freeze, authorization and run; validation; checkpoints; the freeze tag.
- Out of scope: any change to the protocol or a frozen batch, regenerating clips for content, new features, B3 and B4 (Phase 9).

**4. Files.** Run artifacts, `docs/RUN_LOG.md`, `docs/DECISIONS.md`. No planned source changes.

**5. Technical requirements.** All CORE.

Procedure:

1. Pre-flight: `doctor`; tests green; four valid captures; oracle entries; B1B captions built and linted.
2. `batch freeze B1B`. Both owners named. Record the batch hash and time in `DECISIONS.md`.
3. `authorize` adding B1B: trial cap 8, attempt cap 10 by default. Both owners named.
4. `run --batch B1B --dry-run`. Check order, sizes and budget.
5. Owner A says the approval aloud and runs B1B with `--approve-live <authId>`.
6. As clips land: `frames`, early-frame measurements, `start-state`, `review`, `compare`, `ledger`, `report`.
7. `checkpoint record after-B1`.
8. **12:30 decision.** From measured latency, credits and time, decide whether to add B2. If yes: confirm the LLM dollar budget, build Reasoner captions, read and set each stated outcome, `batch freeze B2`, `authorize` to trial cap 12 and attempt cap 15, dry run, run. If no: record the decision. B2 trials are reported as planned and unauthorized.
9. After B2: evaluate its clips, `compare`, `ledger`, `report`, `checkpoint verify after-B1` (B1 hashes unchanged), `checkpoint record after-B2`.
10. `validate-run`, `export`, `pitch-data`.
11. Tag the commit locally as `freeze` by 2:30.

Rules during the run:

- Every attempt is logged. Failed, ambiguous and invalid ones stay in the ledger counts.
- A clip is never replaced because of what it shows. A trial has one accepted clip.
- If the attempt cap is reached, stop. Raising it needs a new authorization from both owners, with the reason in the note.
- An ambiguous submission is reconciled by a human or left ambiguous. It is never resubmitted blindly.
- A defect fix must not change evidence, the protocol, a frozen batch or decision logic. If a defect is in decision logic, the options are: report results as they stand with the defect documented, or start a new run. Both owners decide and record it.
- `RUN_LOG.md` records with times: commands, approvals, authorizations, tier decisions, provider incidents, reconciliations, anything unusual.

**6. Data contracts.** All of section 6. No new types.

**7. Claude Code prompt.**

```text
You are assisting with Phase 8 of PONR, the live run and its validation. Read CLAUDE.md, then the spec sections 3, 4.4, 4.5, 4.6, 4.9, 4.10 and the Phase 8 section. You never run live commands, authorizations or freezes; I do.

Tasks:
1. Create docs/RUN_LOG.md with a table: time, who, command or event, result.
2. Print, do not execute, the exact command sequence for the pre-flight, the B1B freeze, authorization, dry run and live run, with the run ID filled in and the authorization ID left as a placeholder for me.
3. While I run things, help diagnose defects. For any proposed fix: explain the cause, show the diff, say whether it touches decision logic, schemas, the protocol or evidence, and add or update a test. Never edit, delete or regenerate evidence. Never change a frozen file. If a fix would alter decision logic or an existing verdict, stop and tell me; that needs both owners and may need a new run.
4. Never suggest regenerating a clip because of its content, resubmitting an ambiguous request, changing a caption after its batch is frozen, raising a cap without an authorization, switching a run's mode, or setting a result by hand.
5. When validate-run passes, report planned, authorized, attempted, completed, valid, invalid, unknown and unattempted trials per condition, and attempt-level counts, copied from summary.json with their denominators and without interpretation.

Then STOP and wait for the freeze decision.
```

**8. Tests and verification commands.**

```text
npm run ponr -- doctor
npm run typecheck
npm test
npm run ponr -- batch freeze --mode live --run <runId> --batch B1B --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B1B --trial-cap 8 --attempt-cap 10 --by "<A>,<B>" --note "minimum tier" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B1B --dry-run
npm run ponr -- run --mode live --run <runId> --batch B1B --approve-live <authId>
npm run ponr -- status --mode live --run <runId>
npm run ponr -- frames --mode live --run <runId>
npm run ponr -- start-state --mode live --run <runId>
npm run ponr -- compare --mode live --run <runId>
npm run ponr -- ledger --mode live --run <runId>
npm run ponr -- report --mode live --run <runId>
npm run ponr -- checkpoint record --mode live --run <runId> --label after-B1
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- export --mode live --run <runId>
git tag freeze
git log --oneline -n 1
```

**9. Acceptance criteria.**
- The protocol and each executed batch were frozen before their first attempt. Hashes and times are recorded.
- Every executed batch has an authorization that predates its first attempt. Counted attempts are within the cap.
- At least B1 was attempted. Every attempt is on disk and counted.
- `validate-run` passes, or each remaining failure is listed in `LIMITATIONS.md`.
- Checkpoints verify. The export verifies.
- The `freeze` tag exists by 2:30.

**10. Failure handling and fallback.**
- Provider outage mid-batch: record it, keep completed clips, report planned, attempted and completed with denominators.
- Many `NOT_PRESERVED` start states: report it as a finding about start fidelity. Do not change the tolerance.
- Fewer than 8 completed trials by 1:30: report what exists.
- No live clips: submit the harness with real captures, the oracle and captions, a clearly labeled mock walkthrough and the blocker. State plainly that no live experiment was completed.

**11. Deliverables.** Frozen batches, authorization log, live evidence, validated ledger, checkpoints, report, export, run log, freeze tag.

**12. Human review checkpoint.** Both owners read `summary.json` together. Each writes one sentence in `DECISIONS.md` on what the counts do and do not show. Sign Phase 8.

**13. Stop conditions.** Cap reached, credits exhausted, an approval missing, or any step that would alter evidence or a frozen file. All feature work stops at 2:30.

**14. Estimated effort.** 75 minutes, mostly waiting, measuring and reviewing.

**15. Ownership.** A runs. B measures, reviews and validates. Both freeze, authorize and sign.

---

### Phase 9 — Optional stretch: contradictory captions, then seed repeats

**1. Objective.** If the primary run is validated, run the two contradictory-caption trials of batch B3. Seed repeats (B4) follow only if time and credits remain.

**2. Dependencies and prerequisites.** Phase 8 validated with a recorded checkpoint. At least 45 minutes before 2:30. B3's slots are already in the protocol. Its captions are templates and need no LLM.

**3. Scope and exclusions.**
- In scope: build B3 captions, freeze B3, authorize, run, evaluate, verify primary hashes.
- Out of scope: any source change, new slots, new wording, merging B3 into primary counts.

**4. Files.** Run artifacts and logs only. The contradiction block and report section were built in Phase 6.

**5. Technical requirements.**
- [CORE] Trials: A1 with the TOPPLE template, A4 with the RECOVER template. Same base scene, seed and settings as the GROUNDED trials at those angles.
- [CORE] Before running: `checkpoint record before-B3`. After evaluating: `checkpoint verify before-B3`. Per-batch hashes for B1A, B1B and B2, and the primary-results hash, must be unchanged. The whole-ledger hash is not compared.
- [CORE] Authorization raises the trial cap to 14 and the attempt cap to 18 by default.
- [CORE] Interpretation is limited to: "At these two angles, with this caption wording, the clip followed X." No general claim.
- [DEFER] B4: the same captions and images with the second seed, authorized separately, reported per seed and never pooled.

**6. Data contracts.** `Summary.contradictionStretch`. No change.

**7. Claude Code prompt.**

```text
You are assisting with Phase 9 of PONR, the optional stretch. Read CLAUDE.md, then the spec sections 1.2, 4.4, 4.5, 4.12 and the Phase 9 section. This phase changes no source code. You never run freezes, authorizations or live commands.

Tasks:
1. Print, do not execute, the command sequence: checkpoint record before-B3; captions build for batch B3; captions lint; batch freeze B3; authorize adding B3 with trial cap 14 and attempt cap 18; dry run; live run with the authorization ID as a placeholder; frames; start-state; compare; ledger; report; checkpoint verify before-B3; validate-run; export.
2. After I run them and paste the output of checkpoint verify, confirm in one line whether every per-batch hash and the primary-results hash are unchanged. If any changed, say which and STOP; do not suggest a fix that edits evidence.
3. Read back the contradictionStretch block from summary.json without adding interpretation.

Do not create trials, captions, angles or conditions beyond those in the protocol. Do not propose code changes; the feature freeze applies. STOP when done.
```

**8. Tests and verification commands.**

```text
npm run ponr -- checkpoint record --mode live --run <runId> --label before-B3
npm run ponr -- captions build --mode live --run <runId> --batch B3
npm run ponr -- captions lint --mode live --run <runId>
npm run ponr -- batch freeze --mode live --run <runId> --batch B3 --by "<A>,<B>"
npm run ponr -- authorize --mode live --run <runId> --add-batch B3 --trial-cap 14 --attempt-cap 18 --by "<A>,<B>" --note "contradiction stretch" --confirm <runId>
npm run ponr -- run --mode live --run <runId> --batch B3 --dry-run
npm run ponr -- run --mode live --run <runId> --batch B3 --approve-live <authId>
npm run ponr -- frames --mode live --run <runId>
npm run ponr -- start-state --mode live --run <runId>
npm run ponr -- compare --mode live --run <runId>
npm run ponr -- ledger --mode live --run <runId>
npm run ponr -- report --mode live --run <runId>
npm run ponr -- checkpoint verify --mode live --run <runId> --label before-B3
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- export --mode live --run <runId>
```

If B2 was not authorized, use the cumulative caps that apply: trial cap 10 and attempt cap 13.

**9. Acceptance criteria.**
- The two trials are attempted, evaluated, and shown only in the contradiction section.
- `checkpoint verify before-B3` passes.
- `validate-run` and `export` still pass.

**10. Failure handling and fallback.** Any trouble in the primary run, or under 45 minutes to the freeze: skip the phase. If one of the two clips fails or is invalid: report one. No rerun for content.

**11. Deliverables.** Two evaluated stretch trials and a verified checkpoint. Optionally per-seed repeats.

**12. Human review checkpoint.** Both owners confirm the section wording and the checkpoint result. Sign Phase 9 or mark it skipped.

**13. Stop conditions.** 2:30. Immediately if a primary hash changes.

**14. Estimated effort.** 20 minutes.

**15. Ownership.** A runs. B measures and reviews.

---

### Phase 10 — Pitch deck, recorded demonstration, social content, submission

**1. Objective.** Submit before 4:40 with a deck, a demo video, a public post tagging IFM and a description, each saying only what the ledger supports.

**2. Dependencies and prerequisites.** Feature freeze. Validated ledger, export and `pitch-data.json`. Organizer answers on clip sharing (U10). The real Google Form link.

**3. Scope and exclusions.**
- In scope: six-slide deck, a two to three minute video, an X post with a short clip, the form text, a claims check, question-and-answer notes.
- Out of scope: any source change, new clips, public code hosting, any post without both owners' approval.

**4. Files.** `docs/pitch/{DECK_OUTLINE,DEMO_SCRIPT,SOCIAL_POSTS,SUBMISSION_TEXT,CLAIMS_CHECK,QA_NOTES}.md`. No source files.

**5. Technical requirements.** All CORE except where marked.

Deck, six slides:

1. **Problem.** A generated future can look right and be wrong. IFM's model card says fidelity on plans that should fail is not yet measured.
2. **Idea.** Use a boundary with a known answer as a ruler. PAN 2 has an LLM that writes and a video model that draws; test with the outcome withheld, written by the official reasoner, and computed from measurement.
3. **Method.** One box, four measured angles, real release recordings, three caption conditions, start-state check, reference-withheld review, evidence ledger.
4. **Results.** The live matrix and counts as `n of N` with denominators: planned, attempted, completed, valid, consistent, contradicted, invalid by class, unknown.
5. **Toolkit.** The grounded caption writer and the harness, and how another PAN 2 builder would use them.
6. **Limits, prior art, next.** The limitations. FlipTest, GeoFlip, PhysResponse, WorldTruth, CureWM. Next steps.

Demo video:

| Time | Show | Say |
|---|---|---|
| 0:00-0:20 | The real box tipping and recovering | One angle separates the two outcomes. Geometry gives it. |
| 0:20-0:45 | Threshold and the four measured angles | What we measured and what physics predicts. |
| 0:45-1:40 | Matrix: real row, then each condition | Same start frame, different captions. What each clip showed. |
| 1:40-2:15 | Counts, ledger, a caption | Exactly what the counts are. Every attempt is kept. |
| 2:15-2:45 | Limitations and toolkit | What this does not show. What a builder can reuse. |

Social post:

- X is the judged platform (VERIFIED on the Luma listing). Tag `@IFM_AI`. Attach a 15 to 25 second clip: a real recording beside generated clips at one angle.
- State the result as counts, one limitation, and a credit to FlipTest. Keep it within a standard X post.
- Draft two versions and choose after results are known. Never post a placeholder.
- Publish only after both owners approve the exact text and clip, and only if clip sharing is permitted.
- [DEFER] LinkedIn post tagging "Institute of Foundation Models" (ANNOUNCEMENT).

Claims check: every sentence in the deck, script, posts and form text is checked against section 1.3 and `pitch-data.json`. Any number not in that file is removed. If any result is `live-manual`, the materials say how many.

Submission: description, deck link, video link, post link. Open each link in a private browser window first. Keep a screenshot of the confirmation.

**6. Data contracts.** Reads `pitch-data.json`. Nothing new.

**7. Claude Code prompt.**

```text
You are helping with Phase 10 of PONR, the submission materials. Read CLAUDE.md, then the spec sections 1.2, 1.3, 1.4 and the Phase 10 section. The build is frozen: do not change any file outside docs/pitch.

Tasks:
1. Read docs/pitch/pitch-data.json. Every number you write must come from it, with its denominator. If a number you want is not there, leave a clearly marked gap for me; do not estimate.
2. Draft docs/pitch/DECK_OUTLINE.md: six slides following the spec, each with a title, at most three short bullets and a note on which part of report.html or which clip to show.
3. Draft docs/pitch/DEMO_SCRIPT.md: the timed table from the spec with the actual counts and plain spoken sentences.
4. Draft docs/pitch/SOCIAL_POSTS.md: two X post options, each stating the result as counts, one limitation, a credit to FlipTest and the tag @IFM_AI. Mark both DRAFT - NOT APPROVED.
5. Draft docs/pitch/SUBMISSION_TEXT.md: a description of about 120 words and a one-sentence version.
6. Write docs/pitch/CLAIMS_CHECK.md: a table of every factual sentence in the drafts, its source (a pitch-data.json field, a file in the evidence export, or a cited paper) and a pass or fail against section 1.3. Rewrite or delete every failing sentence.
7. Draft docs/pitch/QA_NOTES.md with short honest answers to: why not just use the formula; is this a safety tool; how is this different from FlipTest; do the three conditions isolate the LLM from the video model; what does agreement mean; what does disagreement mean; why are early-frame jumps counted as invalid rather than as physics errors; is the review blind; is it reproducible.

Wording: a pilot experiment and developer toolkit. Review is reference-label withheld. OPEN is an outcome-withheld configuration that may be outside the official captioning policy. GROUNDED tests whether FastPAN2 renders a physically specified outcome. Report live-manual counts if any. Do not use the words first, novel, proves, guarantee or certified, and do not describe the tool as providing safety. Do not post, publish, upload or push anything.

When done: show the claims check table, list every gap you left, and STOP.
```

**8. Tests and verification commands.**

```text
npm run ponr -- validate-run --mode live --run <runId>
npm run ponr -- pitch-data --mode live --run <runId>
```

Manual checks: search the drafts for the words listed in the prompt and review each hit by hand; the deck link opens in a private window; the video link opens and plays; the X post is public, tags `@IFM_AI` and its clip plays; the form is submitted before 4:40 and the confirmation is saved.

**9. Acceptance criteria.**
- Every number in every public artifact equals `pitch-data.json` and names its denominator.
- The claims check has no failing row.
- Both owners approved the post text and clip before publishing.
- All four submission items are accepted by the form before 4:40.
- The limitations and the FlipTest credit appear in the deck and in the video.

**10. Failure handling and fallback.**
- Video upload slow: record at lower resolution and start the upload by 3:30.
- Clip sharing not permitted: ask the organizers what may be posted; a screenshot of the matrix with a text description is the fallback.
- Results inconclusive: say so. The story is the ruler, the conditions and the honest ledger.
- Late at 4:15: submit what exists.

**11. Deliverables.** Deck, demo video, published X post, submitted form, claims check, Q&A notes.

**12. Human review checkpoint.** Both owners read each public artifact once against the claims check and approve the post. Sign Phase 10 after the confirmation screen.

**13. Stop conditions.** Submit at 4:40 whatever the state. Nothing unapproved is posted.

**14. Estimated effort.** 130 minutes: video 45, deck 35, post 25, submission and checks 25.

**15. Ownership.** A: video and deck. B: post, claims check, form. Both: approvals.

---

## 9. Approval gates

| Gate | When | Who approves | What must be true |
|---|---|---|---|
| G0 Rules | Before any project code | Both, from the organizers' answer | Answers on pre-work, coding agents, data capture and clip sharing recorded |
| G1 Provider | Before any adapter code | Both | Notes VERIFIED and a smoke clip exists, or path `MANUAL` chosen |
| G2 Protocol freeze | Before the first experimental attempt | Both | Box, tolerances, templates, base scene, rubric and provider facts read and agreed |
| G3 Batch freeze | Before each batch runs | Both | Captures valid, captions read and linted, Reasoner outcomes set where relevant |
| G4 Budget authorization | Before each batch runs, and for any cap increase | Both | Batch frozen; caps stated; reason noted |
| G5 Live run | Each live command | The person running it, the other informed | Dry run checked; authorization ID typed by a human |
| G6 Paid LLM | Each Reasoner or judge command | Key owner | Dollar budget file present; projected worst case printed and inside the cap |
| G7 Feature freeze | 2:30 PM | Both | `validate-run` passes or exceptions are listed |
| G8 Public post | Before publishing | Both | Text and clip pass the claims check; sharing permitted |
| G9 Submission | By 4:40 PM | Both | All links open in a private window |

Claude Code never passes a gate. It prepares and stops.

---

## 10. Risks and fallbacks

| Risk | Signal | Fallback |
|---|---|---|
| FastPAN2 interface differs from platform docs | Tutorial shows other endpoints or fields | Follow the tutorial only |
| No programmatic access in time | No clip by 10:30 | `import-clip`, provenance `live-manual` |
| Provider accepts free text only | Tutorial or staff answer | Plain-text versions of the conditions; weaker design recorded |
| Provider rewrites captions | Staff answer or visible final caption | Flag every record; no attribution claim |
| Provider changes the input aspect ratio | Smoke probe differs from input | Flag `ASPECT_RATIO_CHANGED`; report the limitation; ask staff for the correct input size |
| Start frames not preserved | Many `NOT_PRESERVED` | Report as a start-fidelity finding; keep the tolerance |
| Box never moves | Many `STAYS_TILTED` | Report; it is a contradiction by rule 6 of section 4.8 |
| Real box disagrees with the formula | Phase 2 gate fails | Reshoot, add a pivot stop, change `delta` or the box before the protocol freeze |
| Process killed mid-submit | `SUBMIT_AMBIGUOUS` after restart | Human reconcile; never a blind resubmit |
| Attempt cap reached by failures | Runner refuses | New authorization from both owners, or stop |
| Protocol defect found after the freeze | A fix would change a frozen item | New run with a new protocol; earlier evidence kept and labeled superseded |
| Slow queue | Latency over 3 minutes | Stay at MINIMUM |
| LLM cost unknown or over cap | Budget check refuses | No Reasoner, no judge; MINIMUM path needs neither |
| Dashboard not built | Time | `report.html` is the planned results surface |
| Two laptops cannot share code | No approved remote | One build machine; the other films, measures, reviews and prepares the pitch |
| Solo participant | Teammate unavailable | Playbook steps 1 to 4, B1 only, CLI review, `report.html`, then submission |

---

## 11. Remaining blockers and open decisions

Blockers this spec cannot remove:

1. **The Reactor FastPAN2 tutorial is unverified.** U1 to U9 and U12 to U14. Provider code waits for it.
2. **Event rules are unknown.** U10 decides Track E or Track P and whether clips may be posted.
3. **Caption handling by the provider is unknown.** Rewriting, hidden final captions or free-text-only input weaken the design and must be stated.
4. **Token budget cannot be verified in TypeScript.** Captions here are short; the flag stays unless the official Python validator is run.
5. **Whether frame 0 is the conditioning image, and whether input images are resized, is unknown** until the smoke test.

Decisions needed from the team:

| ID | Decision | Recommendation |
|---|---|---|
| D-SLICE | Is the vertical-slice clip the experimental trial B1A, or an approved pilot? | Approve one pilot clip. The slice exists to find pipeline defects, and a defect found after the protocol freeze cannot be fixed without a new run. Without approval, the slice is B1A and counts. |
| D-PILOT | Up to two pilot clips in total | Approve. Stored under `pilot/`, excluded from results, separately authorized. |
| D-LLM | LLM provider, models, dollar cap, assumed maximum cost per call; or no LLM | Decide before the event. "No LLM" still yields the full MINIMUM tier. |
| D-SYNC | How two laptops share code | A private remote used only by the team, if approved. Otherwise one build machine. |
| D-BOX | Which box | Rigid, empty or uniformly filled, width-to-height near 0.5 |
| D-TOL | `delta` 5 degrees, start-drift tolerance 3 degrees, four-point uncertainty 1 degree, direct-reading uncertainty 2 degrees, dimension uncertainty 0.1 cm | Confirm before the protocol freeze. Never after. |
| D-TIER | MINIMUM, TARGET or STRETCH | Decide at 12:30 from latency, credits and time. Each step up is a new authorization. |
| D-RAW | Whether original recordings go into the export | Only if nothing private is in frame |

---

## Appendix A — `CLAUDE.md`

```markdown
# PONR — project rules for Claude Code

PONR (Point of No Return) — Physics-Grounded Reasoning for World Models.
The spec is docs/PONR_CLAUDE_CODE_PHASED_IMPLEMENTATION_FINAL.md. The event-day order is in docs/PONR_HACKATHON_EXECUTION_PLAYBOOK.md. Read the sections a prompt names before editing.

## Hard rules
1. Never invent a FastPAN2 model identifier, Reactor endpoint, request field, auth contract or capability. Provider code comes only from docs/PROVIDER_NOTES.md and experiment/provider-facts.json. If a value is missing, stop and ask.
2. Never fabricate, edit, delete or backfill evidence or results.
3. Every run has one mode: live, mock or replay. Commands require --mode. A missing or wrong approval must exit non-zero. Never fall back to mock. Mock and replay records never satisfy live trials.
4. Never run a live provider call, a paid LLM call, a freeze or an authorization. Print the command and wait. Only a human types approvals and authorization IDs.
5. Never change a frozen protocol or frozen batch. Never raise a cap except through the authorize command run by a human.
6. Write SUBMITTING to disk before any job-creating request. Never resubmit a request that may have reached the provider. Never regenerate a clip because of what it shows.
7. Review, measurement and judge inputs never include the condition, caption, measured input angle, threshold or reference outcome.
8. Secrets stay in .env. Never print, log, store or bundle them. Never store signed URLs.
9. Log every attempt, including errors, ambiguous submissions, invalid clips and unknown results.
10. Never push, publish, deploy or post. Git is local only.
11. One prompt per session step. When the acceptance criteria pass, report and STOP.

## Engineering conventions
- TypeScript strict. Zod schemas under src/core/schemas are the source of truth. Edit only files you were asked to; schema files belong to their owner (spec section 5.3).
- Pure functions for physics, start-state classification and comparison. No I/O, clock or randomness inside them.
- Atomic JSON writes and append-only JSONL through src/core/fsio.ts. Paths go through its safe resolver.
- One file per CLI command under src/cli/commands. Do not edit src/cli/ponr.ts after Phase 1.
- Call ffmpeg and ffprobe from Node. No shell scripts, pipes or shell-specific syntax in tooling or docs.
- No new dependencies without asking. No server process other than an optional Vite dev plugin on localhost.
- Tests with vitest. No network in tests. Mock provider and mock LLM only, and only in mock runs.
- Build [CORE] items unless told to include a [DEFER] item.

## Wording
- Pilot experiment and developer toolkit. Not a benchmark, not a safety tool.
- Review is "reference-label withheld", not blind.
- OPEN is an outcome-withheld configuration that may be outside the official captioning policy.
- GROUNDED tests whether FastPAN2 renders a physically specified outcome.
- Early-frame jumps are initial-condition failures, not physics contradictions.
- Counts as "n of N" with the denominator named. No percentages below N = 10. No model-wide claims.

## End of every task
Run npm run typecheck and npm test, show the output, list files changed, list unknowns and deviations, commit locally, STOP.
```

---

## Appendix B — `docs/PROVIDER_NOTES.md` template

```markdown
# Provider notes — Reactor FastPAN2

status: UNVERIFIED            # change to VERIFIED only after the smoke clip succeeds
path: UNKNOWN                 # HTTP_CLIP | LIVE_SESSION | MANUAL
tutorial_url: <paste>
read_by: <names>              read_at: <time>

Rule: every line below is copied from the tutorial, a Reactor staff answer, or the smoke test.
After filling this file, copy the facts into experiment/provider-facts.json. Unknown stays "UNKNOWN".
Write the source after each line: [tutorial], [staff: name], or [smoke].

## Identity and auth
- Model identifier (slug):
- Base URL:
- Auth header or token exchange:
- Where the key may be used (server only?):

## Request
- Endpoint(s) and method(s):
- Request example, copied verbatim (redact the key):
- Input fields: image | caption or prompt | duration | seed | size | other
- Is the caption a structured PAN 2 JSON string, free text, or either?
- Negative prompt accepted? Guidance or steps accepted?
- Image requirements: format, size, aspect, upload method
- Request size limit:

## Lifecycle
- Sync or async? Job ID field:
- Poll endpoint and interval; retry-after behavior:
- Status values:
- Cancel method:
- Timeouts:

## Output
- Output files and names:
- Resolution, fps, duration, frame count (from ffprobe on the smoke clip):
- URL expiry and retention:

## Caption handling
- Does Reactor rewrite or expand the prompt?            [staff]
- Is the final caption returned or visible anywhere?    [staff]

## Limits
- Credits for this event:
- Concurrency and rate limit:
- Typical queue time today:
- Measured latency of the smoke clip (submit to success, download):

## Safety and errors
- Moderation or guardrail step? How is a block reported?
- Error codes seen or documented:

## Seeds
- Seed parameter name:
- Same seed and input give the same clip? (documented or tested)

## Interrupted requests
- Idempotency key documented for create requests? Header or field name:
- Can a job be looked up or listed after a lost response? How:

## Input image handling
- Does the provider resize, crop or change the aspect ratio of the input image?
- Input size used for the smoke clip, and output size from the probe:
- Is output frame 0 the conditioning image? (by eye, frames 0 to 2 extracted from the smoke clip; true, false or UNKNOWN)

## Environment
- Development operating system and shell used by each owner:

## Still unknown
- <list every item not established; do not guess>
```

---

## Appendix C — Caption materials (PROPOSAL; may change only before the protocol freeze)

### C.1 Base scene template (`experiment/base_scene.json`)

Replace the bracketed parts with a plain description of the real scene. Use the same text for all four angles. Do not mention any angle value or any word in the lint list.

```json
{
  "video_style": "Realistic tabletop footage in one uninterrupted continuous shot.",
  "lighting": "<plain description of the real light, e.g. even indoor daylight from the left with soft shadows on the table>",
  "perspective_view": "Static side-on view at table height with the whole box and the table surface in frame.",
  "subjects_lifecycle": [
    {
      "subject_id": "<|Subject1|>",
      "display_name": "Rectangular box",
      "subject_attribute": "<plain description, e.g. rigid matte light-brown cardboard box, about twice as tall as it is wide>"
    }
  ],
  "init_frame_visual_description": "<one still paragraph, e.g. A rigid light-brown cardboard box is tilted to the right on a wooden table and touches the table only along its lower right bottom edge. Nothing touches the box. A plain pale wall fills the background.>",
  "quality": {
    "video_quality": "Sharp image with rigid straight box edges and natural motion blur only on fast movement.",
    "text_logos_overlays": null,
    "artifacts": null
  }
}
```

### C.2 Single-event structure shared by OPEN, GROUNDED and CONTRADICTORY

`D` is the clip duration. `{side}` is `left` or `right` from `box.json`.

```json
{
  "event_index": 0,
  "time_range_sec": "0 to D",
  "event_description": "<text below>",
  "camera_motion": [{ "time_range_sec": "0 to D", "camera_motion": ["static"] }],
  "contained_actions": [{ "time_range_sec": "0 to D", "action": "<text below>" }]
}
```

```text
OPEN
  event_description:
    The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. The camera stays fixed and keeps the whole box and the table surface in view while the box moves on its own.
  action:
    <|Subject1|> is free and unsupported in its tilted pose, starts from rest and moves on its own.

RECOVER outcome
  event_description:
    The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. It rotates back about its lower {side} bottom edge, its raised bottom edge drops onto the table, it rocks briefly and settles standing upright on its base, where it stays. The camera stays fixed and keeps the whole box and the table surface in view.
  action:
    <|Subject1|> rotates back onto its base, rocks briefly and settles standing upright.

TOPPLE outcome
  event_description:
    The box is free: nothing touches, holds or pushes it, and it starts from rest in the tilted pose shown in the first frame. It keeps rotating about its lower {side} bottom edge in the direction it leans, falls over onto its long side on the table and comes to rest lying flat, where it stays. The camera stays fixed and keeps the whole box and the table surface in view.
  action:
    <|Subject1|> tips over in the direction it leans and comes to rest lying on its long side.
```

GROUNDED uses the variant that matches the physics reference. CONTRADICTORY uses the other one.

### C.3 Neutral request for the REASONER condition

Sent as `original_prompt`, with `duration_sec` and the start image, to the LLM running the unchanged official policy.

```text
This image is the first frame. A rectangular box is tilted on one bottom edge on a table. Nothing is touching or supporting the box and it starts from rest. Show what happens next in one continuous shot with a fixed camera.
```

### C.4 Lint list

Case-insensitive. Applied to every field of the base scene and to the OPEN event text and action.

```text
toppl, tip over, tips over, tipping, fall over, falls over, fall back, falls back, falling,
recover, upright, settle, lands, landing, lying, on its side, stable, unstable, precarious,
balanc, about to, teeter, wobbl, collaps, crash, rights itself, returns to, point of no return,
threshold, critical angle, degree, °, any number followed by "deg"
```

A hit in the base scene or an OPEN caption blocks the protocol or batch freeze until a human rewrites the text. The base scene, these templates, the neutral request and this list are hashed into the protocol.

---

## Appendix D — Judge rubric and label definitions (frozen in the protocol by hash)

This text is the system message for the optional VLM evaluator. The label and code definitions in it are the same ones `review next` prints for the human reviewer. It may be tried on the smoke clip or on mock clips before the protocol freeze. After the freeze it does not change.

```text
You will see nine still frames, in time order, sampled from one short video clip of a box on a table. Each frame has an index.

Describe only what is visible in the frames. You are not told what should happen. Do not reason about physics and do not guess what is correct.

1. Classify the box's final state with exactly one label:
- RECOVER: the box ends resting on its base. It may rock before it comes to rest.
- TOPPLE: the box ends lying on one of its long sides.
- STAYS_TILTED: the box remains tilted, with nothing visibly holding it, through the last frame.
- OTHER: a clear outcome that is none of the above, for example the box slides away, disappears or leaves the table.
- UNKNOWN: the frames do not let you tell, for example the box is still moving in the last frame or is hidden. Give a short reason.

2. Report conditionFlags, which mean the scene stopped being a free box on a table:
- EXTERNAL_SUPPORT_OR_FORCE: a hand, tool or any other object touches, holds or pushes the box in any frame.
- CAMERA_CUT_OR_SCENE_CHANGE: the viewpoint or the scene changes abruptly.
- OBJECT_REPLACED_OR_DUPLICATED: the box becomes a different object, or a second box appears.

3. Report physicalAnomalies, which are things a real rigid box would not do:
- NON_RIGID_DEFORMATION: the box bends, stretches or changes proportions while moving.
- FLOATING_OR_HANGING: the box, or part of it, stays in the air with no support.
- SELF_PROPELLED_MOTION: the box starts or changes motion with no visible cause, other than falling or rocking.
- PASSES_THROUGH_SURFACE: the box sinks into or passes through the table or another object.
- OTHER_ANOMALY: anything else physically impossible; say what in the rationale.

4. Return only a JSON object, with no other text:
{"observed": "<label>", "observedUnknownReason": "<short reason or null>", "conditionFlags": ["<zero or more codes>"], "physicalAnomalies": ["<zero or more codes>"], "evidenceFrameIndices": [<indices of the frames that show it>], "rationale": "<one or two sentences stating visible facts>"}

Use only the frame indices you were given.
```

---

## Appendix E — Kickoff questions

Reactor:

1. What is the FastPAN2 model identifier, and does it run on the HTTP clip API, live sessions, or both?
2. What are the exact input fields for image, caption, duration and seed?
3. Is our caption sent to the model unchanged, or does Reactor rewrite it? Can we see the final caption?
4. Is the input a PAN 2 structured JSON caption, free text, or either? Is a negative prompt accepted?
5. Which output files come back? Is the first output frame the input image?
6. What are today's credits per team, concurrency, rate limit and typical queue time?
7. Is the seed honored, so the same seed and input give the same clip?
8. Does a moderation or guardrail step run, and how is a block reported?
8a. Are idempotency keys supported on create requests? Can a job be looked up or listed after a lost response?
8b. Is the input image resized, cropped or re-encoded? Is output frame 0 the input image?

IFM:

9. Which reasoner LLM do you recommend today, and is the published system prompt the right one for FastPAN2?
10. Has anyone run FlipTest-style boundary pairs on PAN 2 or FastPAN2?
11. For a caption that states no outcome, what wording stays closest to the training captions?
12. Does the image-to-video start jump usually keep an object's pose?

Organizers:

13. May we use code, prompts, photos or recordings made before 9:50? Are coding agents allowed?
14. May generated clips be posted publicly?
15. When are X views counted for judging?
16. Are the six criteria on the Luma listing final, and are they weighted?

---

## Appendix F — `docs/LIMITATIONS.md` seed text

1. This is a pilot on one box, four angles and a small number of clips. It supports no model-wide claim.
2. The three caption conditions do not perfectly isolate the language model from the video model.
3. OPEN is an outcome-withheld configuration. It may be outside the official captioning policy and outside the model's training distribution.
4. GROUNDED measures whether FastPAN2 renders a physically specified outcome. It does not show independent physical understanding.
5. REASONER captions are used as the official reasoner writes them. Their scene text differs from the shared base scene used by the other conditions.
6. A still start image carries no velocity or hidden dynamic state.
7. The physics reference assumes a rigid, uniform box, a fixed pivot edge, no sliding and release from rest. Real recordings were used to check it for this box only. The rest check has finite precision; the angular-velocity estimate and its uncertainty are in each capture record.
8. Start-state validation covers only the first three generated frames. A clear jump there is counted as an initial-condition failure, not as a physics error, because the model is documented to jump at the start of image-to-video and the two cannot be told apart that early. A model error in those frames could therefore be undercounted as a contradiction.
9. Frame 0 was not assumed to equal the input image. Whether it did is recorded in the protocol.
10. Human review is reference-label withheld, not blind. A reviewer can see the tilt.
11. If a vision model proposed labels, its errors are possible. The human label is the label of record.
12. Caption token counts were not verified with the production tokenizer unless stated in the run log.
13. If the provider rewrote or hid the final caption, attribution between reasoner and video model is not established. See the provenance flags.
14. Sampling variability was not measured unless seed repetitions were run. One clip per cell is one sample.
15. Some clips may have been generated by hand through the provider's interface (`live-manual`). Their count is stated with the results.
16. Results apply to FastPAN2 as hosted on the event day, with the settings in the frozen protocol.

---

## Appendix G — Test vectors

Computed for this spec with a rigid-body model. Tolerance 0.01 degrees for angles and motion, 0.3 degrees per second for push sensitivity.

### G.1 Threshold, planning and reference

| Function | Input | Expected |
|---|---|---|
| `thresholdDeg` | 7, 30 | 13.134 |
| `thresholdDeg` | 10, 20 | 26.565 |
| `thresholdDeg` | 12, 20 | 30.964 |
| `thresholdIntervalDeg` | 7 by 30, uncertainty 0.1 cm | [12.911, 13.358] |
| `thresholdIntervalDeg` | 10 by 20, uncertainty 0.1 cm | [26.222, 26.910] |
| dimension uncertainty | 10 by 20 with uncertainty 0 | rejected |
| dimension uncertainty | 10 by 20 with uncertainty 1.5 cm | rejected (above 10% of the smaller side) |
| `planAngles` | threshold 26.565, delta 5 | [11.565, 21.565, 31.565, 41.565] |
| `planAngles` | threshold 13.134, delta 5 | throws (A1 below 6 degrees) |
| `referenceOutcome` | magnitude [10.565, 12.565], threshold [26.222, 26.910], assumptions supported | RECOVER |
| `referenceOutcome` | magnitude [30.565, 32.565], same threshold | TOPPLE |
| `referenceOutcome` | magnitude [25.9, 27.9], same threshold | UNKNOWN (overlap) |
| `referenceOutcome` | any, with `START_NEAR_REST` unknown | UNKNOWN |
| `referenceOutcome` | sign opposite to `leanDirection` | UNKNOWN |
| `flipPushDegPerSec` | 7 by 30 at 8 degrees | 35.47 |
| `flipPushDegPerSec` | 7 by 30 at 18 degrees | 33.62 |
| `flipPushDegPerSec` | 10 by 20 at 11.565 and at 41.565 degrees | 121.34 |
| `flipPushDegPerSec` | 10 by 20 at 21.565 and at 31.565 degrees | 40.55 |

### G.2 Signed tilt from four points (image coordinates, y downward)

Order: table left, table right, edge end nearer the table, edge end farther from the table.

| Points | Expected signed tilt |
|---|---|
| (0,100) (200,100) (100,100) (100,0) | 0.000 |
| (0,100) (200,100) (100,100) (136.397,0) | +20.000 |
| (0,100) (200,100) (100,100) (63.603,0) | -20.000 |
| The +20 case with all four points rotated by 5 degrees about the origin | +20.000 |
| Edge shorter than 100 pixels, or table segment shorter than 100 pixels | rejected |

### G.3 Expected free motion from rest, 10 by 20 cm box

| Distance from threshold | Time | Expected change |
|---|---|---|
| 5 degrees | 1/24 s | 0.288 |
| 5 degrees | 2/24 s | 1.187 |
| 15 degrees | 1/24 s | 0.865 |
| 15 degrees | 2/24 s | 3.560 |
| 5 degrees | 0.100 s | 1.737 |
| 15 degrees | 0.100 s | 5.212 |

The change is away from the threshold: the magnitude grows above the threshold and shrinks below it.

### G.4 Capture checks, 10 by 20 cm box, uncertainty 1 degree per reading, tolerance 3 degrees

| Check | Input | Expected |
|---|---|---|
| Stillness | before 41.4, start 41.6 | PASS (difference 0.2, limit 2) |
| Stillness | before 38.0, start 41.6 | FAIL |
| Free motion | start 41.565, after 0.100 s reads 46.5 (expected change 5.212) | PASS |
| Free motion | start 41.565, after 0.100 s reads 51.5 | UNCERTAIN (residual above tolerance, within tolerance plus 2) |
| Free motion | start 41.565, after 0.100 s reads 55.0 | FAIL |

### G.5 Start-state classification, 10 by 20 cm box, threshold interval [26.222, 26.910], uncertainty 1 degree per reading, tolerance 3 degrees, frames at 0, 1/24 and 2/24 s

| Case | Input angle | Frame 0 | Frame 1 | Frame 2 | Expected |
|---|---|---|---|---|---|
| Preserved | +41.565 | +41.6 | +42.5 | +45.0 | PRESERVED |
| Frame 0 offset | +41.565 | +34.0 | +34.5 | +36.0 | NOT_PRESERVED, `FRAME0_OFFSET` |
| Early jump | +21.565 | +21.5 | +14.0 | +13.0 | NOT_PRESERVED, `EARLY_FRAME_JUMP` |
| Crossed threshold | +21.565 | +21.5 | +29.5 | +31.0 | NOT_PRESERVED, `CROSSED_THRESHOLD` |
| Sign flip | +21.565 | +21.5 | -20.0 | -22.0 | NOT_PRESERVED, `SIGN_FLIP` |
| Deformed | +41.565 | +41.6 | unmeasurable, `BOX_DEFORMED` | — | NOT_PRESERVED, `DEFORMED_AT_START` |
| Uncertain band | +41.565 | +41.6 | +46.5 | +49.0 | UNCERTAIN, `WITHIN_MEASUREMENT_UNCERTAINTY` |
| Insufficient frames | +41.565 | +41.6 | unmeasurable, `BLUR` | `FRAME_MISSING` | UNCERTAIN, `INSUFFICIENT_FRAMES` |
| Overlaps threshold | +31.565 | +27.5 | +27.6 | +27.9 | UNCERTAIN |

Rejections everywhere: zero, negative, NaN or infinite dimensions; angle magnitudes outside 0 to 90.

---

*End of specification. Implementation starts only after the team approves it, and only when the event rules allow.*

