import { sha256String } from '../core/hash';
import type { CaptionRecord } from '../core/schemas/caption';
import type { CaptionStatedOutcome, Condition, ReferenceOutcome } from '../core/schemas/common';
import { BaseSceneSchema, serializeCaption, validateCaption, type BaseScene, type Caption } from './captionSchema';
import { lintBaseScene, lintText } from './lint';
import { OPEN_EVENT, RECOVER_EVENT, TOPPLE_EVENT } from './templates';

export const MAX_CAPTION_BYTES = 12 * 1024;
export const WARN_CAPTION_CHARS = 3500;

export function parseBaseScene(raw: unknown): BaseScene {
  const scene = BaseSceneSchema.parse(raw);
  const hits = lintBaseScene(scene);
  if (hits.length > 0) throw new Error(`CAPTION_OUTCOME_LEAK: base scene lint hits: ${hits.join(', ')}`);
  return scene;
}

function fmtSec(d: number): string {
  return Number.isInteger(d) ? String(d) : d.toFixed(1);
}

export function oppositeOutcome(o: 'RECOVER' | 'TOPPLE'): 'RECOVER' | 'TOPPLE' {
  return o === 'RECOVER' ? 'TOPPLE' : 'RECOVER';
}

export interface BuildArgs {
  scene: BaseScene;
  condition: Exclude<Condition, 'REASONER'>;
  reference: ReferenceOutcome;
  side: 'left' | 'right';
  durationSec: number;
  trialId: string;
  angleId?: string;
}

export function buildTemplateCaption(a: BuildArgs): { caption: Caption; statedOutcome: CaptionStatedOutcome } {
  let tpl: { description: string; action: string };
  let stated: CaptionStatedOutcome;
  if (a.condition === 'OPEN') {
    tpl = OPEN_EVENT; stated = 'NONE';
  } else {
    if (a.reference === 'UNKNOWN') throw new Error('reference is UNKNOWN: no GROUNDED/CONTRADICTORY caption can be produced');
    let outcome: 'RECOVER' | 'TOPPLE' = a.reference;
    if (a.condition === 'CONTRADICTORY') {
      if (a.angleId !== 'A1' && a.angleId !== 'A4') throw new Error('CONTRADICTORY captions are allowed only for A1 and A4');
      outcome = oppositeOutcome(a.reference);
    }
    tpl = outcome === 'RECOVER' ? RECOVER_EVENT : TOPPLE_EVENT;
    stated = outcome;
  }
  const range = `0 to ${fmtSec(a.durationSec)}`;
  const caption: Caption = {
    ...a.scene,
    events: [{
      event_index: 0,
      time_range_sec: range,
      event_description: tpl.description.replace('{side}', a.side),
      camera_motion: [{ time_range_sec: range, camera_motion: ['static'] }],
      contained_actions: [{ time_range_sec: range, action: tpl.action }],
    }],
  };
  const errs = validateCaption(caption, a.durationSec);
  if (errs.length > 0) throw new Error(`built caption invalid: ${errs.join('; ')}`);
  return { caption, statedOutcome: stated };
}

export function makeCaptionRecord(args: {
  trialId: string; condition: Condition; caption: Caption; statedOutcome: CaptionStatedOutcome;
  statedOutcomeSource: CaptionRecord['statedOutcomeSource']; authoredBy: CaptionRecord['authoredBy'];
  inputPrompt?: string | null; extraFlags?: string[]; reasoner?: { model: string; policySha256: string; calls: number };
}): CaptionRecord {
  const serialized = serializeCaption(args.caption);
  const bytes = Buffer.byteLength(serialized, 'utf8');
  if (bytes > MAX_CAPTION_BYTES) throw new Error(`caption is ${bytes} bytes; limit ${MAX_CAPTION_BYTES}`);
  const lint = args.condition === 'OPEN'
    ? args.caption.events.flatMap((e) => [e.event_description, ...e.contained_actions.map((x) => x.action)].flatMap((s) => lintText(s)))
        .concat(lintBaseScene({ ...args.caption, events: undefined }))
    : [];
  const flags = ['TOKEN_BUDGET_UNVERIFIED', 'PROVIDER_REWRITE_UNKNOWN', ...(args.condition === 'OPEN' ? ['OPEN_CONDITION_OFF_POLICY'] : []), ...(args.extraFlags ?? [])];
  if (serialized.length > WARN_CAPTION_CHARS) flags.push('CAPTION_OVER_3500_CHARS');
  return {
    schemaVersion: 1,
    trialId: args.trialId,
    condition: args.condition,
    authoredBy: args.authoredBy,
    inputPrompt: args.inputPrompt ?? null,
    ...(args.reasoner ? { reasonerModel: args.reasoner.model, reasonerPolicySha256: args.reasoner.policySha256, reasonerCalls: args.reasoner.calls } : {}),
    structuredCaption: args.caption,
    serializedCaption: serialized,
    serializedSha256: sha256String(serialized),
    serializedBytes: bytes,
    statedOutcome: args.statedOutcome,
    statedOutcomeSource: args.statedOutcomeSource,
    lintFindings: [...new Set(lint)],
    transmittedCaption: null,
    providerFinalCaption: null,
    provenanceFlags: flags,
  };
}
