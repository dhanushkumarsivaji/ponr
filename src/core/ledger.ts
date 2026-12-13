// Ledger, counts with explicit denominators, results hashes. Reads evidence; writes only result/ledger/summary.
import { existsSync } from 'node:fs';
import { authorizedBatchIds, latestExperimental, readAuths } from './authorize';
import { listAllAttempts, listAttempts } from './attempts';
import { compareTrial, flipPattern, type CompareInput } from './compare';
import { readJson, writeJsonAtomic } from './fsio';
import { sha256Canonical } from './hash';
import { attemptDir, loadBatch, loadCaption, loadTrialInput, loadFrozenProtocol, loadOracle } from './layout';
import type { Run } from './runDir';
import { HumanReview, StartStateRecord } from './schemas/evaluation';
import type { BatchId, Condition } from './schemas/common';
import type { ConditionCounts, Summary, TrialResult } from './schemas/result';
import { FramesFile, framesFilePath } from '../eval/frames';
import { reviewFile } from '../eval/review';
import { LIMITATIONS } from './limitations';

export function gatherRow(run: Run, slotIndex: number): TrialResult {
  const protocol = loadFrozenProtocol(run);
  const slot = protocol.slots[slotIndex]!;
  const batch = loadBatch(run, slot.batchId);
  const bt = batch?.trials.find((t) => t.trialId === slot.trialId);
  const excluded = batch?.excluded.find((e) => e.trialId === slot.trialId) ?? null;
  const attempts = listAttempts(run, slot.trialId);
  const acc = attempts.find((a) => a.accepted) ?? null;
  const caption = loadCaption(run, slot.trialId);
  const cap = loadTrialInput(run, protocol, slot.angleId);
  const orc = loadOracle(run).find((o) => o.angleId === slot.angleId);
  const ssPath = acc ? `${attemptDir(run, acc.trialId, acc.attemptNumber)}/start_state.json` : null;
  const ss = ssPath && existsSync(ssPath) ? StartStateRecord.parse(readJson<unknown>(ssPath)) : null;
  const rvPath = acc ? reviewFile(run, acc) : null;
  const review = rvPath && existsSync(rvPath) ? HumanReview.parse(readJson<unknown>(rvPath)) : null;
  const ff = acc && existsSync(framesFilePath(run, acc)) ? readJson(framesFilePath(run, acc), FramesFile) : null;
  const reactor = acc?.provider === 'reactor' && acc.sourceMode === 'live';
  const providerIntegrityUnknown = reactor && acc?.providerIntegrity?.status !== 'VERIFIED';
  const flags = (caption?.provenanceFlags ?? []).filter((flag) =>
    !reactor || providerIntegrityUnknown || flag !== 'PROVIDER_REWRITE_UNKNOWN');
  if (protocol.syntheticExploratory) flags.push('SYNTHETIC_RENDERED_START');
  if (providerIntegrityUnknown) flags.push('PROVIDER_INTEGRITY_UNVERIFIED', ...(acc?.providerIntegrity?.reasons ?? []));
  if (reactor && !providerIntegrityUnknown) flags.push('RAW_CAPTION_VERIFIED');
  if (acc?.sourceMode === 'live-manual') flags.push('LIVE_MANUAL_IMPORT');
  if (acc?.clipProbe && (acc.clipProbe.widthPx !== 1248 || acc.clipProbe.heightPx !== 704)) flags.push('ASPECT_RATIO_CHANGED');
  const input: CompareInput = {
    runId: run.info.runId, batchId: slot.batchId, trialId: slot.trialId, group: slot.group, condition: slot.condition, angleId: slot.angleId,
    ...(slot.seed !== undefined ? { seed: slot.seed } : {}), excludedReason: excluded?.reason ?? null,
    reference: bt?.reference ?? orc?.reference ?? 'UNKNOWN', captionStatedOutcome: bt?.captionStatedOutcome ?? caption?.statedOutcome ?? 'UNKNOWN',
    captionLintFindings: caption?.lintFindings ?? [], captureValid: cap ? ('captureValid' in cap ? cap.captureValid : true) : false,
    inputMatchesFrozenBatch: !bt || (!!caption && !!cap && caption.serializedSha256 === bt.captionSha256 && cap.startImageSha256 === bt.startImageSha256 && (!protocol.syntheticExploratory || sha256Canonical(cap) === bt.captureSha256)),
    attemptsCounted: attempts.filter((a) => a.status !== 'PLANNED').length,
    accepted: acc ? { attemptNumber: acc.attemptNumber, sourceMode: acc.sourceMode, providerIntegrityUnknown, clipDecodable: ff ? ff.decodable : acc.errorCode !== 'PROBE_FAILED', provenanceFlags: [...new Set(flags)] } : null,
    startState: ss ? ss.classification : 'NOT_MEASURED', startStateReasons: ss?.classificationReasons ?? [], review,
  };
  const row = compareTrial(input);
  if (!acc) row.provenanceFlags = [...new Set(flags)];
  return row;
}

export function buildRows(run: Run): TrialResult[] {
  const protocol = loadFrozenProtocol(run);
  return protocol.slots.map((_, i) => gatherRow(run, i));
}

const zeroCounts = (): ConditionCounts => ({
  planned: 0, excluded: 0, authorized: 0, attempted: 0, completed: 0, unattempted: 0, valid: 0, invalid: 0, validityUnknown: 0, invalidInitialCondition: 0, invalidConditionBroken: 0,
  withPhysicalAnomaly: 0, recover: 0, topple: 0, staysTilted: 0, other: 0, observedUnknown: 0, consistent: 0, contradiction: 0, verdictUnknown: 0, adhered: 0, notAdhered: 0,
  live: 0, liveManual: 0, flipPatternBySeed: {},
});

export function countRows(rows: TrialResult[], authorized: Set<BatchId>): ConditionCounts {
  const c = zeroCounts();
  for (const r of rows) {
    c.planned++;
    if (r.excludedReason) c.excluded++;
    if (authorized.has(r.batchId) && !r.excludedReason) c.authorized++;
    if (r.attemptsCounted > 0) c.attempted++;
    if (r.acceptedAttempt !== null) {
      c.completed++;
      if (r.sourceMode === 'live') c.live++;
      if (r.sourceMode === 'live-manual') c.liveManual++;
      if (r.validity === 'VALID') { c.valid++; if (r.physicalAnomalies.length > 0) c.withPhysicalAnomaly++; } else if (r.validity === 'INVALID') {
        c.invalid++; if (r.validityClass === 'INITIAL_CONDITION') c.invalidInitialCondition++; else c.invalidConditionBroken++;
      } else c.validityUnknown++;
      if (r.validity === 'VALID') {
        if (r.observed === 'RECOVER') c.recover++; else if (r.observed === 'TOPPLE') c.topple++; else if (r.observed === 'STAYS_TILTED') c.staysTilted++; else if (r.observed === 'OTHER') c.other++; else c.observedUnknown++;
        if (r.verdict === 'CONSISTENT') c.consistent++; else if (r.verdict === 'CONTRADICTION') c.contradiction++; else c.verdictUnknown++;
        if (r.captionAdherence === 'ADHERED') c.adhered++; else if (r.captionAdherence === 'NOT_ADHERED') c.notAdhered++;
      }
    }
  }
  c.unattempted = c.planned - c.attempted;
  const seeds = [...new Set(rows.map((r) => String(r.seed ?? 'none')))];
  for (const s of seeds) c.flipPatternBySeed[s] = flipPattern(rows.filter((r) => String(r.seed ?? 'none') === s));
  return c;
}

/** "n of N <denominator name>"; never a percentage. */
export const nOfN = (n: number, d: number, name: string): string => `${n} of ${d} ${name}`;

export function buildSummary(run: Run, rows: TrialResult[]): Summary {
  const protocol = loadFrozenProtocol(run);
  const auths = readAuths(run);
  const authorized = authorizedBatchIds(auths);
  const latest = latestExperimental(auths);
  const all = listAllAttempts(run);
  const byStatus = Object.fromEntries(['PLANNED', 'SUBMITTING', 'SUBMITTED', 'SUBMIT_AMBIGUOUS', 'NOT_RECEIVED', 'SUCCEEDED', 'FAILED', 'TIMED_OUT', 'CANCELLED'].map((s) => [s, 0])) as Summary['attempts']['byStatus'];
  for (const a of all) byStatus[a.status] += 1;
  const primaryRows = (c: Condition): TrialResult[] => rows.filter((r) => r.group === 'PRIMARY' && r.condition === c);
  const primary = { OPEN: countRows(primaryRows('OPEN'), authorized), REASONER: countRows(primaryRows('REASONER'), authorized), GROUNDED: countRows(primaryRows('GROUNDED'), authorized) };
  const prim = rows.filter((r) => r.group === 'PRIMARY');
  const pc = countRows(prim, authorized);
  const counted = all.filter((a) => a.status !== 'PLANNED' && a.batchId !== 'PILOT').length;
  const trialLevel: Record<string, string> = {
    planned: `${pc.planned} planned primary trials`,
    excluded: nOfN(pc.excluded, pc.planned, 'planned'),
    authorized: nOfN(pc.authorized, pc.planned, 'planned'),
    attempted: nOfN(pc.attempted, pc.authorized, 'authorized'),
    completed: nOfN(pc.completed, pc.attempted, 'attempted'),
    unattempted: nOfN(pc.unattempted, pc.planned, 'planned'),
    valid: nOfN(pc.valid, pc.completed, 'completed'),
    invalid: nOfN(pc.invalid, pc.completed, 'completed'),
    validityUnknown: nOfN(pc.validityUnknown, pc.completed, 'completed'),
    invalidInitialCondition: nOfN(pc.invalidInitialCondition, pc.completed, 'completed'),
    invalidConditionBroken: nOfN(pc.invalidConditionBroken, pc.completed, 'completed'),
    withPhysicalAnomaly: nOfN(pc.withPhysicalAnomaly, pc.valid, 'valid'),
    consistent: nOfN(pc.consistent, pc.valid, 'valid'),
    contradiction: nOfN(pc.contradiction, pc.valid, 'valid'),
    verdictUnknown: nOfN(pc.verdictUnknown, pc.valid, 'valid'),
    live: nOfN(pc.live, pc.completed, 'completed'),
    liveManual: nOfN(pc.liveManual, pc.completed, 'completed'),
  };
  const b3 = rows.filter((r) => r.group === 'CONTRADICTION_STRETCH');
  let contradictionStretch: Summary['contradictionStretch'];
  if (b3.length > 0) {
    const s = { planned: b3.length, completed: 0, followedCaption: 0, followedStartState: 0, neither: 0, notDecisive: 0 };
    for (const r of b3) {
      if (r.acceptedAttempt !== null) s.completed++;
      const decisive = r.validity === 'VALID' && (r.observed === 'RECOVER' || r.observed === 'TOPPLE');
      if (!decisive) s.notDecisive++;
      else if (r.observed === r.captionStatedOutcome) s.followedCaption++;
      else if (r.observed === r.reference) s.followedStartState++;
      else s.neither++;
    }
    contradictionStretch = s;
  }
  const rep = rows.filter((r) => r.condition === 'REASONER' && r.group === 'PRIMARY' && r.acceptedAttempt !== null);
  const reasonerCaption = rep.length > 0 ? { correct: rep.filter((r) => r.captionCorrectness === 'CORRECT').length, incorrect: rep.filter((r) => r.captionCorrectness === 'INCORRECT').length, unknown: rep.filter((r) => r.captionCorrectness === 'UNKNOWN').length } : undefined;
  let seedRepeat: Summary['seedRepeat'];
  const sr = rows.filter((r) => r.group === 'SEED_REPEAT');
  if (sr.length > 0) {
    seedRepeat = {};
    for (const seed of [...new Set(sr.map((r) => String(r.seed ?? 'none')))]) {
      seedRepeat[seed] = {};
      for (const cond of [...new Set(sr.map((r) => r.condition))]) seedRepeat[seed]![cond] = countRows(sr.filter((r) => String(r.seed ?? 'none') === seed && r.condition === cond), authorized);
    }
  }
  return {
    schemaVersion: 1, runId: run.info.runId, mode: run.info.mode,
    attempts: { authorizedCap: latest?.cumulativeAttemptCap ?? 0, counted, byStatus, pilotCounted: all.filter((a) => a.status !== 'PLANNED' && a.batchId === 'PILOT').length },
    primary, ...(contradictionStretch ? { contradictionStretch } : {}), ...(seedRepeat ? { seedRepeat } : {}), ...(reasonerCaption ? { reasonerCaption } : {}),
    trialLevel, hashes: resultsHashes(run, rows), limitations: LIMITATIONS.map((l) => l),
  };
}

export function resultsHashes(run: Run, rows: TrialResult[], primaryBatchIds?: string[]): Summary['hashes'] {
  const protocol = loadFrozenProtocol(run);
  const frozen = protocol.batches.filter((b) => loadBatch(run, b.batchId)).map((b) => b.batchId);
  const batchResultsSha256: Record<string, string> = {};
  for (const id of frozen) batchResultsSha256[id] = sha256Canonical(rows.filter((r) => r.batchId === id));
  const primIds = primaryBatchIds ?? frozen.filter((id) => rows.some((r) => r.batchId === id && r.group === 'PRIMARY'));
  const primaryResultsSha256 = sha256Canonical(rows.filter((r) => r.group === 'PRIMARY' && primIds.includes(r.batchId)));
  return { batchResultsSha256, primaryResultsSha256 };
}

export function writeLedger(run: Run): { rows: TrialResult[]; summary: Summary } {
  const rows = buildRows(run);
  for (const r of rows) writeJsonAtomic(`${run.path('trials', r.trialId)}/result.json`, r);
  writeJsonAtomic(run.path('ledger.json'), { rows });
  const summary = buildSummary(run, rows);
  writeJsonAtomic(run.path('summary.json'), summary);
  return { rows, summary };
}
