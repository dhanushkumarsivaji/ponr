# Capture protocol

Physical capture protocol version 2 applies to A1–A4 and all caption conditions. See the [previous protocol](CAPTURE_PROTOCOL_V1.md) and the amendment record below.

Goal: four real release recordings of one rigid box (A1..A4), each with a measured, signed start angle, so the oracle can
give a reference outcome. **All measured values come from you. Nothing in this repository supplies them.** The 10 cm × 20 cm
box (threshold ≈ 26.565°) is only an example.

## Setup
1. Choose a rigid rectangular box with width/height near 0.5 (0.4–0.7). Empty or uniformly filled. Note which.
2. Measure width and height to the millimetre. Record the uncertainty `u` (0 < u ≤ 10% of the smaller side; default 0.1 cm). Write `experiment/box.json`:
   `{"widthCm":…,"heightCm":…,"dimensionUncertaintyCm":…,"massNote":"…","leanDirection":"left|right","measurementMethod":"…"}`.
   The words SYNTHETIC in `massNote`/`measurementMethod` make non-mock runs refuse the file.
3. Level the table (phone level app; record the reading, must be within 1°).
4. Phone on a stand at **box centre height, facing the plane of rotation within about 5°**, landscape, **60 fps or more**, table edge visible, plain background, steady light, **no people or faces** in frame.
5. If the box slides, add a thin tape stop at the pivot edge.

## Filming (three takes per angle)
6. Targets with δ = 5°: A1 = θc − 15°, A2 = θc − 5°, A3 = θc + 5°, A4 = θc + 15° (`npm run ponr -- plan-angles --width <w> --height <h> --delta 5`). Reduce δ (≥ 3°) or change the box if A1 < 6° or A4 > 60°.
7. Hold the box tilted with **one or more fingertips**. Hold **perfectly still for a full second**, then lift all supporting fingertips straight up and clear of the box. The release must introduce no push, out-of-plane twist, excessive initial angular velocity, or pivot displacement.
8. Keep originals untouched. Never edit or trim them. Everything derived records the SHA-256 of its source.

## Registration and measurement (per angle)
9. `capture add --mode <m> --run <id> --angle A1 --recording <file> --fps <n> --start-frame <n>` extracts the first **free** frame (nothing touching the box), the frame ~100 ms before and ~100 ms after, scaled and centre-cropped to 1248×704.
10. Open `tools/measure.html` from disk. Load `start.png`, click **table-left, table-right, edge-near, edge-far** in that order. Copy the printed `--points` string. Repeat for `before.png` and `after.png`.
11. `measure add --target capture --angle A1 --role start|before|after --points "x1,y1;x2,y2;x3,y3;x4,y4"`. (Alternative: protractor/phone level reading with `--direct-deg <n> --direction left|right`; uncertainty 2°.)
12. Complete `captures/<angle>/capture.input.json`: the real outcome you saw, who labelled it, the surface level reading, whether the pivot slipped, and for **each** required assumption a status **plus a written evidence note**. `SUPPORTED` with no note is downgraded to UNKNOWN.
    For version 2, complete `releaseReview` with `support` (`SINGLE_FINGERTIP` or `MULTIPLE_FINGERTIPS`), `contactCleared`, `noPushOrTwist`, and a written evidence note. The release frame is the earliest frame with every contact clear. Record the last contact or ambiguous frame and the first clear frame, along with what the footage and operator can establish about the withdrawal. Use UNKNOWN where the view or observation cannot resolve it.
    For `PIVOT_FIXED_NO_SLIDE`, compare the same material corner across the before, start, and early-motion frames against fixed table landmarks. Record the observed displacement in image pixels and the uncertainty from repeat placement, blur, and perspective. Record motion or ambiguity separately from the operator's impression. A shift resolved beyond placement uncertainty or visible out-of-plane rotation prevents a supported fixed-pivot finding. Unresolved contact or projection leaves the assumption UNKNOWN.
13. `capture check --angle A1` runs the stillness check (angle ≈100 ms before vs start within 2×u) and the free-motion check (motion ≈100 ms after vs the physics prediction), sets `START_NEAR_REST` from them, checks the sign against the lean direction, and writes `capture.json`.
14. `oracle` computes each reference from the **measured** magnitude and its interval — never from the target. It requires the order A1 < A2 < threshold < A3 < A4 and that each real outcome equals its reference.

## When something fails
- Real outcome ≠ reference: look for a push, sliding or uneven mass; reshoot. If it persists change δ or the box **before** the protocol is frozen.
- Free-motion `UNCERTAIN`: the reference becomes UNKNOWN (START_NEAR_REST not supported). Reshoot, or accept that angle is excluded (`batch freeze --exclude`); it is then reported as planned and unattempted.
- Never "fix" a measurement to make a capture pass.

## Limits you must state
A still image carries no velocity or hidden dynamic state. The rest check has finite precision (about ±14°/s for a 1° click error over 100 ms). See `docs/KNOWN_LIMITATIONS.md`.

## Version 2 amendment record

- Recorded at 2026-12-13 19:51:30 UTC. Team Member 2 reported agreement from both team members.
- The previous rule required one supporting fingertip and a clean, straight withdrawal. The revised rule permits one or more fingertips and requires complete, clean withdrawal under step 7.
- The rigid-body model depends on the box geometry, mass distribution, pivot, and initial motion. Fingertip count during the stationary hold does not enter the model. A multi-fingertip hold can stabilize the box, but the contact and motion evidence still determines eligibility.
- The amendment followed inspection of physical recordings and preceded primary AI generation, per the operator's account. The FastPAN2 verification smoke test had already occurred. The historical observations and rejection decisions stay with their original protocol version.
- New live protocols record `captureProtocolVersion: 2` in the draft and frozen protocol. Version 2 requires a supported release review and fixed-pivot evidence before an angle can support a trial. It retains the existing stillness, free-motion, uncertainty, sign, and physics calculations. A free-motion result of UNCERTAIN remains ineligible. Existing protocols without the version field use version 1. A change to an already frozen protocol requires a new run and a new freeze, preserving the old run and identifying it as superseded.
