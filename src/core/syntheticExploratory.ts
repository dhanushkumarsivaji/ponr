import { join } from 'node:path';
import { writeFileAtomic } from './fsio';
import { sha256Bytes } from './hash';
import { referenceOutcome, flipPushDegPerSec } from './physics';
import { syntheticBoxPng } from './png';
import type { Run } from './runDir';
import type { OracleEntry } from './schemas/capture';
import type { BoxSpec } from './schemas/common';
import type { Protocol, SyntheticExploratory } from './schemas/protocol';

export const SYNTHETIC_BOX: BoxSpec = {
  widthCm: 14, heightCm: 23.5, dimensionUncertaintyCm: 0.1, leanDirection: 'right',
  massNote: 'SYNTHETIC ideal rigid rectangle with uniform mass distribution by design.',
  measurementMethod: 'SYNTHETIC nominal drawing dimensions. The threshold retains a 0.1 cm conservative dimension band.',
};

export const SYNTHETIC_SCENE = {
  video_style: 'A continuous static side-view shot of a flat-rendered tabletop scene.',
  lighting: 'Even flat lighting.',
  perspective_view: 'Side-on with the full box and horizontal tabletop in view.',
  subjects_lifecycle: [{ subject_id: '<|Subject1|>', display_name: 'Rectangular box', subject_attribute: 'Rigid matte tan rectangle, 14 cm wide and 23.5 cm tall.' }],
  init_frame_visual_description: 'A tan rectangular box leans to the right and touches the brown tabletop at its lower right corner. The background is plain and pale.',
  quality: { video_quality: 'Clear straight edges and fixed framing.', text_logos_overlays: null, artifacts: null },
};

export function generateSyntheticStarts(run: Run): SyntheticExploratory {
  const make = (angleId: 'A1' | 'A4', signedAngleDeg: number) => {
    const startImagePath = join('captures', angleId, 'start.png').replace(/\\/g, '/');
    const png = syntheticBoxPng(1248, 704, signedAngleDeg, 0, SYNTHETIC_BOX.heightCm / SYNTHETIC_BOX.widthCm);
    writeFileAtomic(run.path(startImagePath), png);
    return { startImagePath, startImageSha256: sha256Bytes(png), signedAngleDeg, angleUncertaintyDeg: 0 };
  };
  return {
    provenance: 'SYNTHETIC_RENDERED_START', generator: 'syntheticBoxPng', attemptCap: 6,
    starts: { A1: make('A1', 15.784), A4: make('A4', 45.784) },
  };
}

export function syntheticOracle(protocol: Protocol): OracleEntry[] {
  const design = protocol.syntheticExploratory;
  if (!design) throw new Error('synthetic input is not configured');
  return (['A1', 'A4'] as const).map((angleId) => {
    const start = design.starts[angleId];
    const magnitudeDeg = Math.abs(start.signedAngleDeg);
    const angleIntervalDeg: [number, number] = [magnitudeDeg, magnitudeDeg];
    // These angles are design parameters of an ideal model. There is no filmed release to validate.
    const outcome = referenceOutcome(angleIntervalDeg, protocol.thresholdIntervalDeg, [], []);
    return {
      angleSource: 'SYNTHETIC_CONTROLLED', angleId, signedMeasuredAngleDeg: start.signedAngleDeg,
      magnitudeDeg, angleIntervalDeg, signMatchesLeanDirection: true,
      reference: outcome.reference, referenceReason: outcome.reason,
      flipPushDegPerSec: flipPushDegPerSec(protocol.box, magnitudeDeg),
    };
  });
}
