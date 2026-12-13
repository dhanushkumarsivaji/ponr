// Manual provider path (live-manual): reserve + authorize BEFORE generation, then import the finished clip.
import { copyFileSync, existsSync } from 'node:fs';
import { basename, join } from 'node:path';
import { authorizedBatchIds, latestExperimental, readAuths, verifyChain } from './authorize';
import { countedAttempts, listAllAttempts, listAttempts, nextAttemptNumber, saveAttempt, transition, trialBlockReason } from './attempts';
import { ensureDir } from './fsio';
import { sha256File, sha256String } from './hash';
import { attemptDir, loadBatch, loadFrozenProtocol } from './layout';
import { isMockPlaceholder, probeClip } from './media';
import { redactString } from './redact';
import type { Run } from './runDir';
import type { AttemptRecord } from './schemas/attempt';
import { readFileSync } from 'node:fs';

function modeSource(run: Run): 'live-manual' | 'mock' {
  if (run.info.mode === 'replay') throw new Error('replay runs are read-only');
  return run.info.mode === 'live' ? 'live-manual' : 'mock';
}

/** Reserve one counted attempt for a manual generation. Needs frozen batch, authorization, cap headroom and (live) approval. */
export function reserveManualAttempt(run: Run, trialId: string, approveLive?: string, providerName = 'manual', model = 'UNKNOWN_UNTIL_IMPORT'): AttemptRecord {
  const protocol = loadFrozenProtocol(run);
  if (protocol.syntheticExploratory) throw new Error('synthetic exploratory trials must use the Reactor FastPAN2 runner');
  const slot = protocol.slots.find((s) => s.trialId === trialId);
  if (!slot) throw new Error(`unknown trial ${trialId}`);
  const bt = loadBatch(run, slot.batchId);
  const ex = bt?.excluded.find((e) => e.trialId === trialId);
  if (ex) throw new Error(`trial ${trialId} is excluded: ${ex.reason}`);
  if (!loadBatch(run, slot.batchId)) throw new Error(`batch ${slot.batchId} is not frozen`);
  const auths = readAuths(run);
  if (verifyChain(auths).length > 0) throw new Error('authorization chain invalid');
  const latest = latestExperimental(auths);
  if (!latest || !authorizedBatchIds(auths).has(slot.batchId)) throw new Error(`batch ${slot.batchId} is not authorized`);
  if (run.info.mode === 'live' && approveLive !== latest.authId) throw new Error('--approve-live must equal the latest authorization id');
  const attempts = listAttempts(run, trialId);
  const block = trialBlockReason(attempts, run);
  if (block) throw new Error(`trial ${trialId} blocked: ${block}`);
  if (countedAttempts(listAllAttempts(run)) + 1 > latest.cumulativeAttemptCap) throw new Error('attempt cap would be exceeded');
  const base: AttemptRecord = {
    schemaVersion: 1, runId: run.info.runId, batchId: slot.batchId, trialId, attemptNumber: nextAttemptNumber(attempts), sourceMode: modeSource(run),
    status: 'PLANNED', authId: latest.authId, provider: providerName, model, idempotencyKey: null, requestSummary: { manual: true }, requestBytes: 0, accepted: false,
  };
  saveAttempt(run, base);
  const submitting = transition(run, base, 'SUBMITTING', { submittingAt: new Date().toISOString() });
  return transition(run, submitting, 'SUBMITTED', { submittedAt: new Date().toISOString(), providerJobId: `manual-${trialId}-${base.attemptNumber}` });
}

export interface ImportArgs {
  trialId: string;
  attemptNumber: number;
  clipFile: string;
  transmittedCaptionFile: string;
  startImageSha256: string;
  providerModelShown: string;
  generatedAt: string;
  importedBy: string;
  providerReference?: string;
  note?: string;
}

export function importManualClip(run: Run, a: ImportArgs): AttemptRecord {
  const protocol = loadFrozenProtocol(run);
  const slot = protocol.slots.find((s) => s.trialId === a.trialId);
  if (!slot) throw new Error(`unknown trial ${a.trialId}`);
  const batch = loadBatch(run, slot.batchId);
  const frozen = batch?.trials.find((t) => t.trialId === a.trialId);
  if (!frozen) throw new Error('trial is not in a frozen batch');
  const attempts = listAttempts(run, a.trialId);
  if (attempts.some((x) => x.accepted)) throw new Error('trial already has an accepted clip');
  const rec = attempts.find((x) => x.attemptNumber === a.attemptNumber);
  if (!rec) throw new Error('no reserved attempt: reserve the attempt BEFORE generating (import-clip --reserve)');
  if (rec.status !== 'SUBMITTED' || rec.sourceMode === 'live') throw new Error('attempt is not a reserved manual attempt');
  if (sha256String(readFileSync(a.transmittedCaptionFile, 'utf8')) !== frozen.captionSha256) throw new Error('transmitted caption hash differs from the frozen caption hash');
  if (a.startImageSha256 !== frozen.startImageSha256) throw new Error('start image hash differs from the frozen batch');
  if (!existsSync(a.clipFile)) throw new Error('clip file not found');
  if (run.info.mode !== 'mock' && isMockPlaceholder(a.clipFile)) throw new Error('mock placeholder clip in a non-mock run');
  const dir = attemptDir(run, a.trialId, a.attemptNumber);
  ensureDir(dir);
  const dest = join(dir, `clip${basename(a.clipFile).slice(basename(a.clipFile).lastIndexOf('.'))}`);
  copyFileSync(a.clipFile, dest);
  let probe;
  try { probe = probeClip(dest); } catch { probe = undefined; }
  return transition(run, rec, 'SUCCEEDED', {
    model: a.providerModelShown,
    clipPath: `trials/${a.trialId}/attempts/${a.attemptNumber}/${basename(dest)}`, clipSha256: sha256File(dest), ...(probe ? { clipProbe: probe } : {}),
    accepted: true, completedAt: new Date().toISOString(),
    manualImport: { importedBy: a.importedBy, importedAt: new Date().toISOString(), providerReference: a.providerReference ?? null, note: redactString(a.note ?? ''), generatedAt: a.generatedAt, providerModelShown: a.providerModelShown },
    ...(probe ? {} : { errorCode: 'PROBE_FAILED' }),
  });
}

/** Mark a reserved manual attempt as not generated (stays counted). */
export function abandonManualAttempt(run: Run, trialId: string, attemptNumber: number, reason: string): AttemptRecord {
  const rec = listAttempts(run, trialId).find((x) => x.attemptNumber === attemptNumber);
  if (!rec || rec.status !== 'SUBMITTED') throw new Error('no open reserved attempt');
  return transition(run, rec, 'FAILED', { errorCode: 'MANUAL_ABANDONED', errorMessage: redactString(reason), completedAt: new Date().toISOString() });
}

export interface ReconcileArgs { trialId: string; attemptNumber: number; by: string; jobId?: string; notReceived?: boolean; leave?: boolean; evidence: string }

export function reconcileAttempt(run: Run, a: ReconcileArgs): AttemptRecord {
  const rec = listAttempts(run, a.trialId).find((x) => x.attemptNumber === a.attemptNumber);
  if (!rec) throw new Error('attempt not found');
  if (rec.status !== 'SUBMIT_AMBIGUOUS') throw new Error('only SUBMIT_AMBIGUOUS attempts can be reconciled');
  if (!a.by.trim()) throw new Error('--by is required');
  const chosen = [a.jobId !== undefined, !!a.notReceived, !!a.leave].filter(Boolean).length;
  if (chosen !== 1) throw new Error('give exactly one of --job-id, --not-received, --leave');
  const at = new Date().toISOString();
  if (a.jobId !== undefined) {
    return transition(run, rec, 'SUBMITTED', { providerJobId: a.jobId, reconciliation: { at, by: a.by, outcome: 'JOB_FOUND', evidence: redactString(a.evidence) } });
  }
  if (a.notReceived) {
    if (!a.evidence.trim()) throw new Error('--evidence is required for --not-received');
    return transition(run, rec, 'NOT_RECEIVED', { reconciliation: { at, by: a.by, outcome: 'NOT_RECEIVED', evidence: redactString(a.evidence) } });
  }
  const next = { ...rec, reconciliation: { at, by: a.by, outcome: 'LEFT_AMBIGUOUS' as const, evidence: redactString(a.evidence) } };
  saveAttempt(run, next);
  return next;
}
