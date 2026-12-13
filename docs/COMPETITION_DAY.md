# Competition-day material (DRAFTS — nothing here is published, no result is asserted)

Fill the `{…}` placeholders only from `summary.json` of a **validated live run**. Wording rules: "pilot experiment", "n of N" with the denominator named, no percentages below N = 10, no model-wide claims.

## Demo script (3 minutes)
1. (0:00) Banner shows the run mode. If it says MOCK, say so out loud: synthetic demonstration.
2. (0:20) Physics view: drag the angle across θc = atan(w/h); explain the threshold and the interval.
3. (0:50) Experiment view: frozen protocol, hash-chained authorizations, excluded slots shown as planned but unattempted.
4. (1:20) Comparison lab: condition × angle matrix; explain INVALID (start state not preserved) vs CONTRADICTION.
5. (2:00) Results: `{n of N}` per condition; contradiction stretch as a separate, labelled section.
6. (2:40) Limitations panel: pilot, one box, reference-label withheld review.

## Six-slide pitch outline
1. **Problem**: video models can look right and be physically wrong; how do we test without fooling ourselves?
2. **Idea**: a measured physical boundary (tipping threshold) and a physics oracle.
3. **Method**: four caption conditions, frozen protocol, start-state validity, reference-label withheld review.
4. **Evidence trail**: hash-chained authorizations, no resubmits, ledger, checkpoint, export.
5. **Result**: `{n of N …}` (only if a validated live run exists; otherwise "harness demonstrated with synthetic data").
6. **Limits and next steps**: one box, small N, FastPAN2 as hosted that day; more boxes/angles/seeds.

## Submission description (draft)
PONR is a pilot experiment and developer toolkit that tests whether a world model renders a physically specified outcome for a tipping box. It measures the setup, derives a physics reference with uncertainty, generates clips under four caption conditions, validates the start state, collects reference-label withheld human labels, and produces an auditable ledger and report. {Results sentence from a validated live run, or: "In this submission the pipeline is demonstrated end to end with clearly labelled synthetic data."}

## Social drafts (not posted; need organiser permission, see EVENT_RULES.md)
- "Does a video world model know when a box will tip? PONR measures the tipping point, then checks the clip against physics. Pilot experiment, {N} clips. {Result with n of N}. #{eventtag}"
- "Our harness never resubmits a request that might have reached the provider, and logs every attempt. Evidence trail > leaderboard. #{eventtag}"

## Judge Q&A
- *Is this a benchmark?* No. A pilot experiment; one box, four angles, few clips.
- *Why not trust the model's first frame?* Docs say the image becomes frame 0 but exact equality is not documented, so frames 0–2 are measured; a jump there is an initial-condition failure, not a physics contradiction.
- *Is the review blind?* No: reference-label withheld. Each review records whether the reviewer knew the setup.
- *What if the physics reference is uncertain?* It is UNKNOWN (interval overlap, sign mismatch, or any unsupported assumption).
- *Could you cherry-pick?* Protocol and batches are frozen and hashed; authorizations are hash-chained; a checkpoint protects primary results before the stretch batch; failed attempts stay in the ledger.
- *Did an LLM write the captions?* Only the REASONER condition, with the official policy vendored unchanged; {whether it ran}.
- *What does GROUNDED prove?* Whether the model renders a physically specified outcome, not independent physical understanding.

## Day-of checklist
- [ ] `EVENT_RULES.md` reread; sharing allowed?
- [ ] `PROVIDER_NOTES.md` VERIFIED; key in `.env`; FFmpeg works
- [ ] Charge laptop; recordings backed up locally (originals untouched)
- [ ] Protocol frozen by two people; authorization caps agreed aloud
- [ ] Dashboard starts (`npm run preview`) and mode banner is correct
- [ ] `validate-run` clean, `scan-secrets` clean, export made
- [ ] Slides use only validated numbers with denominators
