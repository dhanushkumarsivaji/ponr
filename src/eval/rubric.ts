// Appendix D. Hashed into the protocol; the human review screens print the same label definitions.
import { sha256String } from '../core/hash';

export const RUBRIC_VERSION = 'rubric-1.0';

export const JUDGE_RUBRIC = `You will see nine still frames, in time order, sampled from one short video clip of a box on a table. Each frame has an index.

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

Use only the frame indices you were given.`;

export const rubricSha256 = (): string => sha256String(JUDGE_RUBRIC);

/** Label definitions printed by `review next` (no reference information). */
export const LABEL_HELP = `Observed outcome labels:
  RECOVER       the box ends resting on its base (rocking first is allowed)
  TOPPLE        the box ends lying on a long side
  STAYS_TILTED  the box stays tilted with no visible support through the last frame
  OTHER         a clear outcome that is none of the above
  UNKNOWN       evidence not sufficient (reason: CLIP_ENDS_MID_MOTION | OCCLUDED | REVIEWER_UNSURE)
Condition flags (scene stopped being a free box): EXTERNAL_SUPPORT_OR_FORCE, CAMERA_CUT_OR_SCENE_CHANGE, OBJECT_REPLACED_OR_DUPLICATED
Physical anomalies (do not change validity): NON_RIGID_DEFORMATION, FLOATING_OR_HANGING, SELF_PROPELLED_MOTION, PASSES_THROUGH_SURFACE, OTHER_ANOMALY`;
