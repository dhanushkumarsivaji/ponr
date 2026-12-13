// Early-frame measurement, start-state records and reference-withheld review. Nothing here reads or prints
// the condition, caption, input angle, threshold or reference.
import { existsSync, readFileSync } from 'node:fs';
import { buildReading } from '../core/angle';
import { readJson, writeJsonAtomic } from '../core/fsio';
import { attemptDir, aliasMapPath, loadBatch, loadTrialInput, loadFrozenProtocol } from '../core/layout';
import { classifyStartState, START_STATE_RULE_VERSION, type EarlyFrame } from '../core/startState';
import type { Run } from '../core/runDir';
import { listAllAttempts } from '../core/attempts';
import { AngleReading } from '../core/schemas/capture';
import { HumanReview, StartStateRecord } from '../core/schemas/evaluation';
import { ConditionFlag, ObservedOutcome, PhysicalAnomaly, ObservedUnknownReason } from '../core/schemas/common';
import { LABEL_HELP } from './rubric';
import { AliasMap, FramesFile, framesFilePath, resolveAlias } from './frames';
import { z } from 'zod';

const Unmeasurable = z.enum(['BOX_ABSENT', 'BOX_DEFORMED', 'BLUR', 'OCCLUDED', 'FRAME_MISSING']);
const EarlyMeas = z.object({ frames: z.record(z.string(), z.union([z.object({ reading: AngleReading }), z.object({ unmeasurable: Unmeasurable })])) });
const measFile = (run: Run, a: { trialId: string; attemptNumber: number }): string => `${attemptDir(run, a.trialId, a.attemptNumber)}/early_measurements.json`;
const ssFile = (run: Run, a: { trialId: string; attemptNumber: number }): string => `${attemptDir(run, a.trialId, a.attemptNumber)}/start_state.json`;
export const reviewFile = (run: Run, a: { trialId: string; attemptNumber: number }): string => `${attemptDir(run, a.trialId, a.attemptNumber)}/review.json`;

export interface MeasureAttemptArgs { alias: string; frame: 0 | 1 | 2; points?: string; directDeg?: number; direction?: 'left' | 'right'; unmeasurable?: z.infer<typeof Unmeasurable>; by: string }

export function measureAttemptFrame(run: Run, a: MeasureAttemptArgs): { recorded: string } {
  const ref = resolveAlias(run, a.alias);
  const f = existsSync(framesFilePath(run, ref)) ? readJson(framesFilePath(run, ref), FramesFile) : null;
  const meta = f?.early.find((e) => e.index === a.frame);
  const cur = existsSync(measFile(run, ref)) ? EarlyMeas.parse(readJson<unknown>(measFile(run, ref))) : { frames: {} };
  if (a.unmeasurable) {
    cur.frames[String(a.frame)] = { unmeasurable: Unmeasurable.parse(a.unmeasurable) };
    writeJsonAtomic(measFile(run, ref), cur);
    return { recorded: `frame ${a.frame}: unmeasurable (${a.unmeasurable})` };
  }
  const reading = buildReading({
    frameIndex: a.frame, timestampSec: meta?.timestampSec ?? null, timestampSource: meta?.timestampSource ?? 'NONE', measuredBy: a.by,
    ...(a.points !== undefined ? { points: a.points } : {}), ...(a.directDeg !== undefined ? { directDeg: a.directDeg } : {}), ...(a.direction ? { direction: a.direction } : {}),
  });
  cur.frames[String(a.frame)] = { reading };
  writeJsonAtomic(measFile(run, ref), cur);
  return { recorded: `frame ${a.frame}: recorded` };
}

export function startStateCommand(run: Run): { classified: number; skipped: number } {
  const protocol = loadFrozenProtocol(run);
  let classified = 0, skipped = 0;
  for (const a of listAllAttempts(run).filter((x) => x.accepted)) {
    if (!existsSync(measFile(run, a))) { skipped++; continue; }
    const slot = protocol.slots.find((s) => s.trialId === a.trialId);
    const batch = slot ? loadBatch(run, slot.batchId) : null;
    const bt = batch?.trials.find((t) => t.trialId === a.trialId);
    const cap = slot ? loadTrialInput(run, protocol, slot.angleId) : null;
    if (!slot || !bt || !cap) { skipped++; continue; }
    const conditioningUncertainty = 'start' in cap ? cap.start.uncertaintyDeg : cap.angleUncertaintyDeg;
    const m = EarlyMeas.parse(readJson<unknown>(measFile(run, a)));
    const frames: EarlyFrame[] = ([0, 1, 2] as const).map((i) => {
      const e = m.frames[String(i)];
      if (!e) return { frameIndex: i, timestampSec: null, timestampSource: 'NONE' as const, measurable: false, unmeasurableReason: 'FRAME_MISSING' as const };
      if ('unmeasurable' in e) return { frameIndex: i, timestampSec: null, timestampSource: 'NONE' as const, measurable: false, unmeasurableReason: e.unmeasurable };
      return { frameIndex: i, timestampSec: e.reading.timestampSec, timestampSource: e.reading.timestampSource, measurable: true, signedAngleDeg: e.reading.signedAngleDeg, uncertaintyDeg: e.reading.uncertaintyDeg };
    });
    const out = classifyStartState({
      box: protocol.box, thresholdDeg: protocol.thresholdDeg, thresholdIntervalDeg: protocol.thresholdIntervalDeg, toleranceDeg: protocol.tolerances.startDriftToleranceDeg,
      conditioning: { signedAngleDeg: bt.signedMeasuredAngleDeg, uncertaintyDeg: conditioningUncertainty }, frames,
    });
    const rec: StartStateRecord = {
      schemaVersion: 1, trialId: a.trialId, attemptNumber: a.attemptNumber,
      conditioning: { signedAngleDeg: bt.signedMeasuredAngleDeg, uncertaintyDeg: conditioningUncertainty, imageSha256: bt.startImageSha256 },
      frames: out.frames, classification: out.classification, classificationReasons: out.reasons, ruleVersion: START_STATE_RULE_VERSION,
    };
    for (const fr of rec.frames) {
      const mm = m.frames[String(fr.frameIndex)];
      if (mm && 'reading' in mm) fr.reading = mm.reading;
    }
    writeJsonAtomic(ssFile(run, a), StartStateRecord.parse(rec));
    classified++;
  }
  return { classified, skipped };
}

/** The next unreviewed alias. Output has no trial id, angle, condition, caption, threshold or reference. */
export function reviewNext(run: Run): { alias: string; files: string[]; help: string } | null {
  if (!existsSync(aliasMapPath(run))) throw new Error('no review queue: run `frames` first');
  const map = readJson(aliasMapPath(run), AliasMap);
  for (const alias of map.order) {
    const ref = map.aliases[alias]!;
    if (existsSync(reviewFile(run, ref))) continue;
    const q = run.path('review-queue', alias);
    return { alias, files: [q], help: LABEL_HELP };
  }
  return null;
}

export interface ReviewArgs {
  alias: string; observed: string; evidenceSufficient: boolean; reviewer: string; reviewerKnewSetup?: boolean;
  conditionFlags?: string[]; anomalies?: string[]; evidenceFrames?: number[]; unknownReason?: string; note?: string; enteredVia?: 'CLI' | 'JSON_IMPORT' | 'WEB';
}

export function addReview(run: Run, a: ReviewArgs): HumanReview {
  const ref = resolveAlias(run, a.alias);
  const prev = existsSync(reviewFile(run, ref)) ? HumanReview.parse(readJson<unknown>(reviewFile(run, ref))) : null;
  const observed = ObservedOutcome.parse(a.observed);
  const rec: HumanReview = HumanReview.parse({
    schemaVersion: 1, trialId: ref.trialId, attemptNumber: ref.attemptNumber, version: (prev?.version ?? 0) + 1, reviewer: a.reviewer, referenceWithheld: true,
    reviewerHadPriorKnowledgeOfSetup: a.reviewerKnewSetup ?? true, enteredVia: a.enteredVia ?? 'CLI', observed,
    ...(a.unknownReason ? { observedUnknownReason: ObservedUnknownReason.parse(a.unknownReason) } : {}),
    conditionFlags: (a.conditionFlags ?? []).map((x) => ConditionFlag.parse(x)), physicalAnomalies: (a.anomalies ?? []).map((x) => PhysicalAnomaly.parse(x)),
    evidenceSufficient: a.evidenceSufficient, evidenceFrameIndices: a.evidenceFrames ?? [], ...(a.note ? { note: a.note } : {}),
    judgeLabelAtReview: null, agreesWithJudge: null, reviewedAt: new Date().toISOString(),
  });
  if (observed === 'UNKNOWN' && !rec.observedUnknownReason) throw new Error('an UNKNOWN label needs --unknown-reason');
  if (prev) writeJsonAtomic(`${attemptDir(run, ref.trialId, ref.attemptNumber)}/review.v${prev.version}.json`, prev);
  writeJsonAtomic(reviewFile(run, ref), rec);
  return rec;
}

export function importReviews(run: Run, file: string, reviewer?: string): number {
  const raw: unknown = JSON.parse(readFileSync(file, 'utf8'));
  const list = z.array(z.object({
    alias: z.string(), observed: ObservedOutcome, evidenceSufficient: z.boolean(), reviewer: z.string().optional(),
    conditionFlags: z.array(ConditionFlag).default([]), anomalies: z.array(PhysicalAnomaly).default([]), evidenceFrames: z.array(z.number().int()).default([]),
    unknownReason: ObservedUnknownReason.optional(), note: z.string().optional(), reviewerKnewSetup: z.boolean().optional(),
  }).strict()).parse(Array.isArray(raw) ? raw : [raw]);
  for (const r of list) {
    addReview(run, { ...r, reviewer: r.reviewer ?? reviewer ?? '', enteredVia: 'JSON_IMPORT', ...(r.unknownReason ? { unknownReason: r.unknownReason } : {}) });
  }
  return list.length;
}
