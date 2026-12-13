// protocol init/freeze and batch freeze (spec 4.4, Phase 1).
import { randomBytes } from 'node:crypto';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { loadCaption, loadFrozenProtocol, loadTrialInput, loadOracleFile, loadBatch, protocolDraftPath, protocolPath, protocolShaPath, batchPath, batchShaPath } from './layout';
import { readJson, writeFileAtomic, writeJsonAtomic } from './fsio';
import { sha256Canonical, sha256File } from './hash';
import { DECISION_LOGIC_VERSION } from './compare';
import { planAngles, thresholdDeg, thresholdIntervalDeg, boxToDims } from './physics';
import type { Run } from './runDir';
import { Batch, Protocol, ProviderFacts, type PlannedSlot } from './schemas/protocol';
import { ALL_ASSUMPTIONS, BoxSpec, type AngleId, type BatchId, type Condition } from './schemas/common';
import { generateSyntheticStarts, SYNTHETIC_BOX, SYNTHETIC_SCENE, syntheticOracle } from './syntheticExploratory';
import { parseBaseScene } from '../captions/build';
import { neutralRequestSha256, templatesSha256 } from '../captions/templates';
import { RUBRIC_VERSION, rubricSha256 } from '../eval/rubric';
import { OFFICIAL_POLICY_SHA256 } from '../captions/reasoner';

export const experimentDir = (): string => resolve(process.env['PONR_EXPERIMENT_DIR'] ?? 'experiment');
export const docsDir = (): string => resolve(process.env['PONR_DOCS_DIR'] ?? 'docs');
export const vendorDir = (): string => resolve(process.env['PONR_VENDOR_DIR'] ?? 'vendor');

const ZERO = '0'.repeat(64);
const DEFAULT_TOLERANCES = { fourPointUncertaintyDeg: 1, directReadingUncertaintyDeg: 2, startDriftToleranceDeg: 3 };

export function opaqueId(): string {
  return `t-${randomBytes(3).toString('hex')}`;
}

const PLAN: Array<{ batch: BatchId; group: PlannedSlot['group']; items: Array<[Condition, AngleId]> }> = [
  { batch: 'B1A', group: 'PRIMARY', items: [['GROUNDED', 'A4']] },
  { batch: 'B1B', group: 'PRIMARY', items: [['OPEN', 'A1'], ['GROUNDED', 'A1'], ['OPEN', 'A2'], ['GROUNDED', 'A2'], ['OPEN', 'A3'], ['GROUNDED', 'A3'], ['OPEN', 'A4']] },
  { batch: 'B2', group: 'PRIMARY', items: [['REASONER', 'A1'], ['REASONER', 'A2'], ['REASONER', 'A3'], ['REASONER', 'A4']] },
  { batch: 'B3', group: 'CONTRADICTION_STRETCH', items: [['CONTRADICTORY', 'A1'], ['CONTRADICTORY', 'A4']] },
];

export const baseScenePath = (run: Run, protocol: Protocol): string =>
  protocol.syntheticExploratory ? run.path('base_scene.json') : resolve(experimentDir(), 'base_scene.json');

export interface InitOpts { syntheticExploratory?: boolean; deltaDeg: number; durationSec: number; seeds?: number[]; settings?: Record<string, string | number | boolean>; providerFactsOverride?: ProviderFacts }

export function loadProviderFacts(run: Run, override?: ProviderFacts): ProviderFacts {
  if (override) return ProviderFacts.parse(override);
  const p = resolve(experimentDir(), 'provider-facts.json');
  if (run.info.mode === 'mock') {
    return ProviderFacts.parse({ name: 'mock', model: 'mock-fastpan2', path: 'MOCK', frame0IsConditioningImage: 'UNKNOWN', aspectRatioPreserved: 'UNKNOWN', rewritesCaption: false, finalCaptionVisible: true, seedSupported: true, idempotencyKeySupported: false, jobLookupSupported: false });
  }
  if (!existsSync(p)) throw new Error('experiment/provider-facts.json is missing');
  const r = ProviderFacts.safeParse(readJson<unknown>(p));
  if (!r.success) throw new Error('experiment/provider-facts.json still has UNKNOWN identity fields (name/model/path); fill them from verified provider notes');
  return r.data;
}

export function initProtocol(run: Run, o: InitOpts): Protocol {
  if (existsSync(protocolDraftPath(run)) || existsSync(protocolPath(run))) throw new Error('protocol already initialised');
  const synthetic = o.syntheticExploratory === true;
  if (synthetic && (run.info.mode !== 'live' || o.deltaDeg !== 5 || o.durationSec !== 5 ||
      (o.seeds !== undefined && (o.seeds.length !== 1 || o.seeds[0] !== 1000)))) {
    throw new Error('synthetic exploratory protocol needs live mode, delta 5, duration 5 and seed 1000');
  }
  const box = synthetic ? SYNTHETIC_BOX : BoxSpec.parse(readJson<unknown>(resolve(experimentDir(), 'box.json')));
  if (!synthetic && run.info.mode !== 'mock' && /SYNTHETIC/i.test(`${box.massNote} ${box.measurementMethod}`)) throw new Error('experiment/box.json is a SYNTHETIC example; a non-mock run needs the real measured box');
  const th = thresholdDeg(box.widthCm, box.heightCm);
  const targets = planAngles(th, o.deltaDeg);
  const provider = loadProviderFacts(run, o.providerFactsOverride);
  if (synthetic && (provider.name !== 'reactor' || provider.model !== 'reactor/fast-pan2' || provider.path !== 'HTTP_CLIP')) {
    throw new Error('synthetic exploratory protocol requires the Reactor FastPAN2 HTTP clip provider');
  }
  const seeds = synthetic ? [1000] : o.seeds ?? (provider.seedSupported === true ? [1000] : []);
  if (run.info.mode === 'live' && provider.name === 'reactor' && provider.model === 'reactor/fast-pan2' && provider.path === 'HTTP_CLIP') {
    if (!Number.isInteger(o.durationSec) || o.durationSec < 5 || o.durationSec > 20) throw new Error('FastPAN2 clip duration must be a whole number from 5 to 20 seconds');
    if (seeds.length === 0 || seeds.some((seed) => !Number.isSafeInteger(seed) || seed < 0)) throw new Error('FastPAN2 requires a non-negative integer seed');
  }
  const slots: PlannedSlot[] = [];
  const batches: Protocol['batches'] = [];
  for (const b of PLAN) {
    if (synthetic && b.group !== 'PRIMARY') continue;
    const ids: string[] = [];
    const items = synthetic ? b.items.filter(([, angle]) => angle === 'A1' || angle === 'A4') : b.items;
    items.forEach(([condition, angleId], i) => {
      const trialId = opaqueId();
      ids.push(trialId);
      slots.push({ trialId, batchId: b.batch, group: b.group, condition, angleId, ...(seeds[0] !== undefined ? { seed: seeds[0] } : {}), order: i + 1 });
    });
    batches.push({ batchId: b.batch, trialIds: ids, defaultSpareAttempts: synthetic ? 0 : b.batch === 'B1A' ? 1 : 2 });
  }
  const proto: Protocol = {
    ...(synthetic ? { syntheticExploratory: generateSyntheticStarts(run) } :
      run.info.mode === 'live' ? { captureProtocolVersion: 2 as const } : {}),
    schemaVersion: 1, runId: run.info.runId, mode: run.info.mode, box, thresholdDeg: th, thresholdIntervalDeg: thresholdIntervalDeg(boxToDims(box)),
    deltaDeg: o.deltaDeg, targetAngleDeg: { A1: targets[0], A2: targets[1], A3: targets[2], A4: targets[3] }, clipDurationSec: o.durationSec, seeds,
    generationSettings: o.settings ?? {}, tolerances: DEFAULT_TOLERANCES, requiredAssumptions: [...ALL_ASSUMPTIONS],
    hashes: { baseSceneSha256: ZERO, templatesSha256: ZERO, neutralRequestSha256: ZERO, reasonerPolicySha256: null, judgeRubricSha256: ZERO, providerNotesSha256: ZERO },
    rubricVersion: RUBRIC_VERSION, decisionLogicVersion: DECISION_LOGIC_VERSION, provider, slots, batches,
  };
  Protocol.parse(proto);
  if (synthetic) writeJsonAtomic(baseScenePath(run, proto), parseBaseScene(SYNTHETIC_SCENE));
  writeJsonAtomic(protocolDraftPath(run), proto);
  return proto;
}

function distinct(by: string[]): string[] {
  return [...new Set(by.map((s) => s.trim()).filter(Boolean))];
}

export function freezeProtocol(run: Run, by: string[]): { protocol: Protocol; sha256: string; reasonerPossible: boolean } {
  if (existsSync(protocolPath(run))) throw new Error('protocol is already frozen; a change needs a new run');
  const names = distinct(by);
  if (names.length < 2) throw new Error('freezing needs two distinct names (both owners)');
  if (!existsSync(protocolDraftPath(run))) throw new Error('no draft protocol: run `protocol init`');
  const draft = readJson(protocolDraftPath(run), Protocol);
  const scenePath = baseScenePath(run, draft);
  if (draft.syntheticExploratory) {
    for (const start of Object.values(draft.syntheticExploratory.starts)) {
      if (sha256File(run.path(start.startImagePath)) !== start.startImageSha256) throw new Error('synthetic start image differs from the draft');
    }
  }
  if (!existsSync(scenePath)) throw new Error('experiment/base_scene.json is missing');
  parseBaseScene(readJson<unknown>(scenePath)); // validates and lints; throws CAPTION_OUTCOME_LEAK
  const policy = resolve(vendorDir(), 'pan2', 'system_prompt.md');
  let policySha: string | null = null;
  if (existsSync(policy)) {
    policySha = sha256File(policy);
    if (policySha !== OFFICIAL_POLICY_SHA256) throw new Error(`vendored reasoner policy hash ${policySha} differs from the verified pinned hash`);
  }
  const notes = resolve(docsDir(), 'PROVIDER_NOTES.md');
  const frozen: Protocol = {
    ...draft, frozenAt: new Date().toISOString(), frozenBy: names,
    hashes: {
      baseSceneSha256: sha256File(scenePath), templatesSha256: templatesSha256(), neutralRequestSha256: neutralRequestSha256(),
      reasonerPolicySha256: policySha, judgeRubricSha256: rubricSha256(), providerNotesSha256: existsSync(notes) ? sha256File(notes) : ZERO,
    },
  };
  Protocol.parse(frozen);
  const sha = sha256Canonical(frozen);
  writeJsonAtomic(protocolPath(run), frozen);
  writeFileAtomic(protocolShaPath(run), sha + '\n');
  return { protocol: frozen, sha256: sha, reasonerPossible: policySha !== null };
}

export interface FreezeBatchOpts { batchId: BatchId; by: string[]; exclude?: Array<{ trialId: string; reason: string }> }

export function freezeBatch(run: Run, o: FreezeBatchOpts): { batch: Batch; sha256: string } {
  const protocol = loadFrozenProtocol(run);
  if (existsSync(batchPath(run, o.batchId))) throw new Error(`batch ${o.batchId} is already frozen`);
  const names = distinct(o.by);
  if (names.length < 2) throw new Error('freezing a batch needs two distinct names');
  const planned = protocol.batches.find((b) => b.batchId === o.batchId);
  if (!planned) throw new Error(`unknown batch ${o.batchId}`);
  const oracle = protocol.syntheticExploratory ? { entries: syntheticOracle(protocol), warnings: [] } : loadOracleFile(run);
  if (oracle.warnings.length > 0) throw new Error(`oracle has unresolved warnings: ${oracle.warnings.join('; ')}`);
  const excl = o.exclude ?? [];
  for (const e of excl) {
    if (!planned.trialIds.includes(e.trialId)) throw new Error(`excluded trial ${e.trialId} is not in batch ${o.batchId}`);
    if (e.reason.trim().length < 3) throw new Error('an exclusion needs a recorded reason');
  }
  const now = new Date().toISOString();
  const trials: Batch['trials'] = [];
  for (const slot of protocol.slots.filter((s) => s.batchId === o.batchId).sort((a, b) => a.order - b.order)) {
    if (excl.some((e) => e.trialId === slot.trialId)) continue;
    const input = loadTrialInput(run, protocol, slot.angleId);
    if (!input) throw new Error(`trial ${slot.trialId}: conditioning input is missing`);
    if ('captureValid' in input) {
      if (!input.captureValid) throw new Error(`trial ${slot.trialId}: capture for its angle is missing or invalid`);
      if (Boolean(input.releaseReview) !== (protocol.captureProtocolVersion === 2)) {
        throw new Error(`trial ${slot.trialId}: capture review does not match the frozen capture protocol version`);
      }
    } else if (sha256File(run.path(input.startImagePath)) !== input.startImageSha256) {
      throw new Error(`trial ${slot.trialId}: synthetic start image differs from the frozen protocol`);
    }
    const orc = oracle.entries.find((e) => e.angleId === slot.angleId);
    if (!orc || orc.reference === 'UNKNOWN') throw new Error(`trial ${slot.trialId}: oracle reference is missing or UNKNOWN`);
    const cap2 = loadCaption(run, slot.trialId);
    if (!cap2) throw new Error(`trial ${slot.trialId}: caption missing`);
    if (cap2.lintFindings.length > 0) throw new Error(`trial ${slot.trialId}: caption has lint findings (CAPTION_OUTCOME_LEAK)`);
    if (cap2.condition === 'REASONER' && cap2.statedOutcomeSource === 'UNSET') throw new Error(`trial ${slot.trialId}: REASONER stated outcome is UNSET`);
    if (cap2.condition === 'REASONER' && protocol.hashes.reasonerPolicySha256 === null) throw new Error('REASONER batch needs the vendored policy hash in the protocol');
    trials.push({
      trialId: slot.trialId, condition: slot.condition, angleId: slot.angleId, group: slot.group, ...(slot.seed !== undefined ? { seed: slot.seed } : {}), order: slot.order,
      captureSha256: sha256Canonical(input), startImageSha256: input.startImageSha256, signedMeasuredAngleDeg: orc.signedMeasuredAngleDeg, angleIntervalDeg: orc.angleIntervalDeg,
      reference: orc.reference, referenceReason: orc.referenceReason, captionSha256: cap2.serializedSha256, captionStatedOutcome: cap2.statedOutcome,
    });
  }
  if (trials.length === 0) throw new Error('batch would contain no trials');
  const batch: Batch = Batch.parse({
    schemaVersion: 1, runId: run.info.runId, batchId: o.batchId, protocolSha256: sha256Canonical(protocol), frozenAt: now, frozenBy: names, trials,
    excluded: excl.map((e) => ({ trialId: e.trialId, reason: e.reason, by: names, at: now })),
  });
  const sha = sha256Canonical(batch);
  writeJsonAtomic(batchPath(run, o.batchId), batch);
  writeFileAtomic(batchShaPath(run, o.batchId), sha + '\n');
  return { batch, sha256: sha };
}

export { loadBatch };
