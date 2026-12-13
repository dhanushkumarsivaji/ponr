// Append-only, hash-chained budget authorization log (spec 4.5, Phase 4).
import { existsSync, readFileSync } from 'node:fs';
import { appendJsonl, readJsonl } from './fsio';
import { sha256Canonical } from './hash';
import { authPath, batchShaPath, frozenBatchIds, loadBatch, loadFrozenProtocol } from './layout';
import type { Run } from './runDir';
import { BudgetAuthorization } from './schemas/protocol';
import type { BatchId } from './schemas/common';

export function readAuths(run: Run): BudgetAuthorization[] {
  return readJsonl(authPath(run), BudgetAuthorization);
}

export function verifyChain(auths: BudgetAuthorization[]): string[] {
  const errs: string[] = [];
  let prev: string | null = null;
  auths.forEach((a, i) => {
    if (a.prevRecordSha256 !== prev) errs.push(`authorization ${i} (${a.authId}) breaks the hash chain`);
    prev = sha256Canonical(a);
  });
  return errs;
}

export const latestExperimental = (auths: BudgetAuthorization[]): BudgetAuthorization | undefined =>
  [...auths].reverse().find((a) => a.kind === 'EXPERIMENTAL');

export function authorizedBatchIds(auths: BudgetAuthorization[]): Set<BatchId> {
  return new Set(auths.filter((a) => a.kind === 'EXPERIMENTAL').flatMap((a) => a.addsBatchIds));
}

export function pilotCap(auths: BudgetAuthorization[]): number {
  return auths.filter((a) => a.kind === 'PILOT').reduce((m, a) => Math.max(m, a.cumulativeAttemptCap), 0);
}

export interface AuthorizeArgs {
  kind?: 'EXPERIMENTAL' | 'PILOT';
  addBatches: BatchId[];
  trialCap: number;
  attemptCap: number;
  by: string[];
  note: string;
  confirm: string;
}

export function appendAuthorization(run: Run, a: AuthorizeArgs): BudgetAuthorization {
  if (run.info.mode === 'replay') throw new Error('replay runs cannot be authorized');
  if (a.confirm !== run.info.runId) throw new Error('--confirm must equal the run id');
  const kind = a.kind ?? 'EXPERIMENTAL';
  const names = [...new Set(a.by.map((s) => s.trim()).filter(Boolean))];
  if (kind === 'EXPERIMENTAL' && names.length < 2) throw new Error('an experimental authorization needs two distinct names (both owners)');
  if (kind === 'PILOT' && a.attemptCap > 2) throw new Error('a pilot authorization is capped at 2 attempts');
  if (!Number.isInteger(a.trialCap) || !Number.isInteger(a.attemptCap) || a.trialCap < 0 || a.attemptCap < 0) throw new Error('caps must be non-negative integers');
  const protocol = loadFrozenProtocol(run);
  if (protocol.syntheticExploratory && (kind !== 'EXPERIMENTAL' ||
      a.trialCap > protocol.syntheticExploratory.attemptCap || a.attemptCap > protocol.syntheticExploratory.attemptCap)) {
    throw new Error('synthetic exploratory runs allow only experimental authorization capped at six trials and attempts');
  }
  const prior = readAuths(run);
  const chainErrors = verifyChain(prior);
  if (chainErrors.length > 0) throw new Error(`existing authorization chain is broken: ${chainErrors[0]}`);
  const frozen = new Set(frozenBatchIds(run));
  const batchSha: Record<string, string> = {};
  if (kind === 'EXPERIMENTAL') {
    if (a.addBatches.length === 0) throw new Error('at least one --add-batch is required');
    for (const b of a.addBatches) {
      if (!frozen.has(b)) throw new Error(`batch ${b} is not frozen`);
      if (authorizedBatchIds(prior).has(b)) throw new Error(`batch ${b} is already authorized`);
      if (!existsSync(batchShaPath(run, b))) throw new Error(`batch ${b} hash file missing`);
      batchSha[b] = readFileSync(batchShaPath(run, b), 'utf8').trim();
    }
    const last = latestExperimental(prior);
    if (last && (a.trialCap < last.cumulativeTrialCap || a.attemptCap < last.cumulativeAttemptCap)) throw new Error('caps never decrease');
    const covered = new Set([...authorizedBatchIds(prior), ...a.addBatches]);
    const trialsCovered = [...covered].reduce((n, b) => n + (loadBatch(run, b)?.trials.length ?? 0), 0);
    if (a.trialCap < trialsCovered) throw new Error(`trial cap ${a.trialCap} is below the ${trialsCovered} trials in authorized batches`);
    if (a.attemptCap < a.trialCap) throw new Error('attempt cap must be at least the trial cap');
  }
  const prev = prior.length > 0 ? sha256Canonical(prior[prior.length - 1]) : null;
  const body = { schemaVersion: 1 as const, runId: run.info.runId, kind, at: new Date().toISOString(), by: names, addsBatchIds: kind === 'EXPERIMENTAL' ? a.addBatches : [], batchSha256: batchSha, cumulativeTrialCap: a.trialCap, cumulativeAttemptCap: a.attemptCap, note: a.note, prevRecordSha256: prev };
  const authId = `auth-${prior.length + 1}-${sha256Canonical(body).slice(0, 8)}`;
  const rec = BudgetAuthorization.parse({ ...body, authId });
  appendJsonl(authPath(run), rec);
  return rec;
}
