// Attempt lifecycle (spec 4.10). Every transition is persisted atomically.
import { existsSync, readdirSync } from 'node:fs';
import { appendJsonl, readJson, readJsonl, writeJsonAtomic } from './fsio';
import { attemptDir, trialDir } from './layout';
import type { Run } from './runDir';
import { AttemptRecord, type AttemptStatus } from './schemas/attempt';

const attemptFile = (run: Run, trialId: string, n: number): string => `${attemptDir(run, trialId, n)}/attempt.json`;

const ALLOWED: Record<AttemptStatus, AttemptStatus[]> = {
  PLANNED: ['SUBMITTING'],
  SUBMITTING: ['SUBMITTED', 'SUBMIT_AMBIGUOUS', 'FAILED'],
  SUBMITTED: ['SUCCEEDED', 'FAILED', 'TIMED_OUT', 'CANCELLED'],
  SUBMIT_AMBIGUOUS: ['SUBMITTED', 'NOT_RECEIVED'],
  NOT_RECEIVED: [],
  SUCCEEDED: [],
  FAILED: [],
  TIMED_OUT: [],
  CANCELLED: [],
};

export function canTransition(from: AttemptStatus, to: AttemptStatus): boolean {
  return from === to ? false : ALLOWED[from].includes(to);
}

export function listAttempts(run: Run, trialId: string): AttemptRecord[] {
  const dir = `${trialDir(run, trialId)}/attempts`;
  if (!existsSync(dir)) return [];
  return readdirSync(dir)
    .filter((d) => /^\d+$/.test(d))
    .map(Number)
    .sort((a, b) => a - b)
    .map((n) => readJson(attemptFile(run, trialId, n), AttemptRecord));
}

export function listAllAttempts(run: Run): AttemptRecord[] {
  const dir = run.path('trials');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).flatMap((t) => listAttempts(run, t));
}

export const isCounted = (a: AttemptRecord): boolean => a.status !== 'PLANNED';
export const countedAttempts = (all: AttemptRecord[], includePilot = false): number =>
  all.filter((a) => isCounted(a) && (includePilot || a.batchId !== 'PILOT')).length;

export function saveAttempt(run: Run, a: AttemptRecord): void {
  writeJsonAtomic(attemptFile(run, a.trialId, a.attemptNumber), AttemptRecord.parse(a));
}

/** Persist a status change; rejects illegal transitions. */
export function transition(run: Run, a: AttemptRecord, to: AttemptStatus, patch: Partial<AttemptRecord> = {}): AttemptRecord {
  if (!canTransition(a.status, to)) throw new Error(`illegal attempt transition ${a.status} -> ${to}`);
  const next = AttemptRecord.parse({ ...a, ...patch, status: to });
  saveAttempt(run, next);
  return next;
}

/** Start-up recovery: every SUBMITTING attempt becomes SUBMIT_AMBIGUOUS. Never resubmits. */
export function recoverSubmitting(run: Run): AttemptRecord[] {
  const out: AttemptRecord[] = [];
  for (const a of listAllAttempts(run)) {
    if (a.status === 'SUBMITTING') {
      out.push(transition(run, a, 'SUBMIT_AMBIGUOUS', { errorCode: 'INTERRUPTED_BEFORE_JOB_ID_SAVED', errorMessage: 'process stopped while SUBMITTING; reconciliation required' }));
    }
  }
  return out;
}

const approvalsFile = (run: Run, trialId: string): string => `${trialDir(run, trialId)}/new-attempt-approvals.jsonl`;

export interface NewAttemptApproval { at: string; by: string; reason: string; afterAttempt: number }

/** Explicit, logged human approval for one new attempt after attempt N ended without a clip. */
export function approveNewAttempt(run: Run, trialId: string, by: string, reason: string): NewAttemptApproval {
  const attempts = listAttempts(run, trialId);
  const last = attempts[attempts.length - 1];
  if (!last) throw new Error('trial has no attempts');
  if (!by.trim() || reason.trim().length < 5) throw new Error('--by and a --reason (5+ chars) are required');
  if (!(['FAILED', 'TIMED_OUT', 'CANCELLED'] as AttemptStatus[]).includes(last.status)) throw new Error(`latest attempt is ${last.status}; approval applies only after FAILED, TIMED_OUT or CANCELLED`);
  const rec = { at: new Date().toISOString(), by, reason, afterAttempt: last.attemptNumber };
  appendJsonl(approvalsFile(run, trialId), rec);
  return rec;
}

function hasApproval(run: Run, trialId: string, afterAttempt: number): boolean {
  return readJsonl<NewAttemptApproval>(approvalsFile(run, trialId)).some((x) => x.afterAttempt === afterAttempt);
}

/**
 * A new attempt is allowed only for: a trial with no attempts, a latest attempt reconciled to NOT_RECEIVED, or a
 * latest FAILED/TIMED_OUT/CANCELLED attempt with a logged human approval. The single in-invocation transient
 * retry is handled by the runner loop, not by this gate.
 */
export function trialBlockReason(attempts: AttemptRecord[], run?: Run): string | null {
  if (attempts.some((a) => a.status === 'SUBMIT_AMBIGUOUS')) return 'UNRESOLVED_SUBMIT_AMBIGUOUS';
  if (attempts.some((a) => a.accepted)) return 'ALREADY_HAS_ACCEPTED_CLIP';
  if (attempts.some((a) => a.status === 'SUBMITTING' || a.status === 'SUBMITTED')) return 'ATTEMPT_IN_FLIGHT';
  const last = attempts[attempts.length - 1];
  if (last && (last.status === 'FAILED' || last.status === 'TIMED_OUT' || last.status === 'CANCELLED')) {
    if (!run || !hasApproval(run, last.trialId, last.attemptNumber)) return 'PRIOR_ATTEMPT_ENDED_NEEDS_HUMAN_APPROVAL';
  }
  return null;
}

export function nextAttemptNumber(attempts: AttemptRecord[]): number {
  return attempts.reduce((m, a) => Math.max(m, a.attemptNumber), 0) + 1;
}
