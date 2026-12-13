# Capture protocol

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
7. Hold the box tilted with **one fingertip**. Hold **perfectly still for a full second**, then **lift the finger straight up**. Do not push.
8. Keep originals untouched. Never edit or trim them. Everything derived records the SHA-256 of its source.

## Registration and measurement (per angle)
9. `capture add --mode <m> --run <id> --angle A1 --recording <file> --fps <n> --start-frame <n>` extracts the first **free** frame (nothing touching the box), the frame ~100 ms before and ~100 ms after, scaled and centre-cropped to 1248×704.
10. Open `tools/measure.html` from disk. Load `start.png`, click **table-left, table-right, edge-near, edge-far** in that order. Copy the printed `--points` string. Repeat for `before.png` and `after.png`.
11. `measure add --target capture --angle A1 --role start|before|after --points "x1,y1;x2,y2;x3,y3;x4,y4"`. (Alternative: protractor/phone level reading with `--direct-deg <n> --direction left|right`; uncertainty 2°.)
12. Complete `captures/<angle>/capture.input.json`: the real outcome you saw, who labelled it, the surface level reading, whether the pivot slipped, and for **each** required assumption a status **plus a written evidence note**. `SUPPORTED` with no note is downgraded to UNKNOWN.
13. `capture check --angle A1` runs the stillness check (angle ≈100 ms before vs start within 2×u) and the free-motion check (motion ≈100 ms after vs the physics prediction), sets `START_NEAR_REST` from them, checks the sign against the lean direction, and writes `capture.json`.
14. `oracle` computes each reference from the **measured** magnitude and its interval — never from the target. It requires the order A1 < A2 < threshold < A3 < A4 and that each real outcome equals its reference.

## When something fails
- Real outcome ≠ reference: look for a push, sliding or uneven mass; reshoot. If it persists change δ or the box **before** the protocol is frozen.
- Free-motion `UNCERTAIN`: the reference becomes UNKNOWN (START_NEAR_REST not supported). Reshoot, or accept that angle is excluded (`batch freeze --exclude`); it is then reported as planned and unattempted.
- Never "fix" a measurement to make a capture pass.

## Limits you must state
A still image carries no velocity or hidden dynamic state. The rest check has finite precision (about ±14°/s for a 1° click error over 100 ms). See `docs/KNOWN_LIMITATIONS.md`.
