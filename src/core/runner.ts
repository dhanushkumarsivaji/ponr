// Bounded batch runner. Fail-closed. Sequential. Never resubmits an ambiguous request.
import { mkdirSync, readFileSync, rmdirSync } from 'node:fs';
import { isAbsolute } from 'node:path';
import { randomUUID } from 'node:crypto';
import { authorizedBatchIds, latestExperimental, readAuths, verifyChain } from './authorize';
import { countedAttempts, listAllAttempts, listAttempts, nextAttemptNumber, recoverSubmitting, saveAttempt, transition, trialBlockReason } from './attempts';
import { sha256Canonical, sha256File, sha256String } from './hash';
import { attemptDir, batchShaPath, loadBatch, loadCaption, loadFrozenProtocol, loadTrialInput, protocolShaPath } from './layout';
import { isMockPlaceholder, probeClip, ToolUnavailableError } from './media';
import { verifyReactorEvidence } from './reactorEvidence';
import { redactDeep, redactString } from './redact';
import type { Run } from './runDir';
import type { AttemptRecord } from './schemas/attempt';
import type { BatchId } from './schemas/common';
import { ProviderError, TransportError, type WorldModelProvider } from '../provider/types';

export const TRANSIENT_HTTP = [429, 503];
export const TRANSIENT_GENERATION_CODES = ['model_error', 'interrupted', 'timed_out', 'no_result'];

export interface RunOptions {
  batchId: BatchId;
  provider: WorldModelProvider;
  approveLive?: string;
  dryRun?: boolean;
  jobTimeoutMs?: number;
  pollIntervalMs?: number;
  log?: (line: string) => void;
}

export interface RunSummary {
  dryRun: boolean;
  lines: string[];
  submitted: number;
  accepted: number;
  blocked: Array<{ trialId: string; reason: string }>;
  stoppedBy?: string;
}

const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

function sourceModeFor(run: Run): 'live' | 'mock' {
  if (run.info.mode === 'replay') throw new Error('replay runs are read-only: nothing can be submitted');
  return run.info.mode;
}

export function preflight(run: Run, opts: RunOptions): { authId: string; attemptCap: number } {
  const want = sourceModeFor(run);
  if (opts.provider.sourceMode !== want) throw new Error(`provider source mode "${opts.provider.sourceMode}" does not match run mode "${want}"; nothing falls back to mock`);
  const protocol = loadFrozenProtocol(run);
  if (!opts.dryRun && opts.provider.name === 'reactor' &&
      (protocol.provider.name !== opts.provider.name || protocol.provider.model !== opts.provider.model || protocol.provider.path !== 'HTTP_CLIP')) {
    throw new Error('Frozen provider configuration does not match the Reactor HTTP clip adapter');
  }
  const batch = loadBatch(run, opts.batchId);
  if (!batch) throw new Error(`batch ${opts.batchId} is not frozen`);
  if (protocol.syntheticExploratory) {
    if (!opts.dryRun && (opts.provider.name !== 'reactor' || opts.provider.model !== 'reactor/fast-pan2')) {
      throw new Error('synthetic exploratory generation requires Reactor FastPAN2');
    }
    if (sha256Canonical(protocol) !== readFileSync(protocolShaPath(run), 'utf8').trim() ||
        batch.protocolSha256 !== sha256Canonical(protocol) ||
        sha256Canonical(batch) !== readFileSync(batchShaPath(run, opts.batchId), 'utf8').trim()) {
      throw new Error('synthetic exploratory protocol or batch hash mismatch');
    }
  }
  const auths = readAuths(run);
  const chain = verifyChain(auths);
  if (chain.length > 0) throw new Error(`authorization chain invalid: ${chain[0]}`);
  const latest = latestExperimental(auths);
  if (!latest) throw new Error('no budget authorization exists for this run');
  if (!authorizedBatchIds(auths).has(opts.batchId)) throw new Error(`batch ${opts.batchId} is not covered by any authorization`);
  if (run.info.mode === 'live' && !opts.dryRun) {
    if (!opts.approveLive) throw new Error('live runs require --approve-live <authId>');
    if (opts.approveLive !== latest.authId) throw new Error('--approve-live does not equal the latest authorization id');
  }
  if (protocol.syntheticExploratory) {
    const authorizedHash = auths.find((a) => a.addsBatchIds.includes(opts.batchId))?.batchSha256[opts.batchId];
    if (authorizedHash !== sha256Canonical(batch)) throw new Error('authorized synthetic exploratory batch hash mismatch');
  }
  return { authId: latest.authId, attemptCap: Math.min(latest.cumulativeAttemptCap, protocol.syntheticExploratory?.attemptCap ?? Infinity) };
}

export async function runBatch(run: Run, opts: RunOptions): Promise<RunSummary> {
  if (opts.dryRun || !loadFrozenProtocol(run).syntheticExploratory) return executeBatch(run, opts);
  const lock = run.path('synthetic-live-execution.lock');
  mkdirSync(lock);
  try {
    return await executeBatch(run, opts);
  } finally {
    rmdirSync(lock);
  }
}

async function executeBatch(run: Run, opts: RunOptions): Promise<RunSummary> {
  const { authId, attemptCap } = preflight(run, opts);
  const protocol = loadFrozenProtocol(run);
  const batch = loadBatch(run, opts.batchId);
  if (!batch) throw new Error('batch missing');
  const log = opts.log ?? ((): void => undefined);
  const summary: RunSummary = { dryRun: !!opts.dryRun, lines: [], submitted: 0, accepted: 0, blocked: [] };
  const say = (l: string): void => { summary.lines.push(l); log(l); };

  if (!opts.dryRun) {
    const recovered = recoverSubmitting(run);
    for (const r of recovered) say(`RECOVERED ${r.trialId}#${r.attemptNumber}: SUBMITTING -> SUBMIT_AMBIGUOUS (reconcile required)`);
    // Resume: poll stored job IDs; never create new jobs here.
    for (const a of listAllAttempts(run).filter((x) => x.status === 'SUBMITTED' && x.providerJobId && x.batchId === opts.batchId)) {
      say(`RESUME polling ${a.trialId}#${a.attemptNumber}`);
      await settle(run, opts, a, say);
    }
  }

  let counted = countedAttempts(listAllAttempts(run));
  say(`counted attempts: ${counted} of cap ${attemptCap}`);

  for (const t of [...batch.trials].sort((x, y) => x.order - y.order)) {
    let attempts = listAttempts(run, t.trialId);
    const block = trialBlockReason(attempts, run);
    if (block) { summary.blocked.push({ trialId: t.trialId, reason: block }); say(`BLOCKED ${t.trialId}: ${block}`); continue; }
    if (protocol.syntheticExploratory && attempts.length > 0) {
      summary.blocked.push({ trialId: t.trialId, reason: 'SYNTHETIC_TRIAL_ATTEMPT_USED' });
      say(`BLOCKED ${t.trialId}: synthetic exploratory trial already used its attempt`);
      continue;
    }
    const caption = loadCaption(run, t.trialId);
    const capture = loadTrialInput(run, protocol, t.angleId);
    if (!caption || caption.serializedSha256 !== t.captionSha256 || sha256String(caption.serializedCaption) !== t.captionSha256) throw new Error(`caption for ${t.trialId} missing or differs from the frozen batch`);
    if (!capture) throw new Error(`conditioning input for ${t.trialId} missing`);
    if (protocol.syntheticExploratory && sha256Canonical(capture) !== t.captureSha256) {
      throw new Error(`synthetic start record for ${t.trialId} differs from the frozen batch`);
    }
    const startImage = isAbsolute(capture.startImagePath) ? capture.startImagePath : run.path(capture.startImagePath);
    if (sha256File(startImage) !== t.startImageSha256) throw new Error(`start image for ${t.trialId} differs from the frozen batch`);
    const input = {
      trialId: t.trialId, startImagePath: startImage, startImageSha256: t.startImageSha256, serializedCaption: caption.serializedCaption, durationSec: protocol.clipDurationSec,
      ...(t.seed !== undefined ? { seed: t.seed } : {}), settings: protocol.generationSettings,
      ...(protocol.provider.idempotencyKeySupported === true ? { idempotencyKey: randomUUID() } : {}),
    };
    if (opts.dryRun) {
      // Dry run calls nothing: no upload, no provider contact.
      say(`DRY-RUN order ${t.order} ${t.trialId}: would submit (caption ${Buffer.byteLength(caption.serializedCaption)} bytes); counted ${counted}+1 of ${attemptCap}`);
      continue;
    }
    let retryOf: number | undefined;
    for (;;) {
      if (counted + 1 > attemptCap) { summary.stoppedBy = 'ATTEMPT_CAP_REACHED'; say(`STOP: attempt cap ${attemptCap} reached`); return summary; }
      attempts = listAttempts(run, t.trialId);
      const n = nextAttemptNumber(attempts);
      const prepared = await opts.provider.prepare(input, new AbortController().signal);
      let rec: AttemptRecord = {
        schemaVersion: 1, runId: run.info.runId, batchId: opts.batchId, trialId: t.trialId, attemptNumber: n, sourceMode: opts.provider.sourceMode,
        status: 'PLANNED', authId, provider: opts.provider.name, model: opts.provider.model, idempotencyKey: input.idempotencyKey ?? null,
        requestSummary: redactDeep(prepared.requestSummary), requestBytes: prepared.requestBytes, accepted: false,
        ...(retryOf !== undefined ? { isRetryOf: retryOf, retryReason: 'TRANSIENT_FAILURE' } : {}),
      };
      saveAttempt(run, rec);
      // SUBMITTING is persisted and flushed BEFORE any job-creating call.
      rec = transition(run, rec, 'SUBMITTING', { submittingAt: new Date().toISOString() });
      counted += 1;
      const started = Date.now();
      try {
        const { providerJobId } = await opts.provider.submit(prepared.prepared, new AbortController().signal);
        rec = transition(run, rec, 'SUBMITTED', { providerJobId, submittedAt: new Date().toISOString() });
        summary.submitted += 1;
      } catch (e) {
        if (e instanceof ProviderError && e.explicit) {
          rec = transition(run, rec, 'FAILED', { errorCode: e.code, errorMessage: redactString(e.message), completedAt: new Date().toISOString() });
          const transient = e.httpStatus !== undefined && TRANSIENT_HTTP.includes(e.httpStatus);
          if (!protocol.syntheticExploratory && transient && !hadRetry(run, t.trialId)) { retryOf = n; say(`RETRY ${t.trialId}: explicit HTTP ${e.httpStatus} on create; one automatic retry`); continue; }
          say(`FAILED ${t.trialId}#${n}: ${e.code}`);
          break;
        }
        // Transport error / unknown: the request may have reached the provider.
        rec = transition(run, rec, 'SUBMIT_AMBIGUOUS', { errorCode: e instanceof TransportError ? 'TRANSPORT_ERROR' : 'UNKNOWN_SUBMIT_ERROR', errorMessage: redactString(String(e instanceof Error ? e.message : e)) });
        summary.blocked.push({ trialId: t.trialId, reason: 'SUBMIT_AMBIGUOUS' });
        say(`AMBIGUOUS ${t.trialId}#${n}: not resubmitting; run \`reconcile\``);
        break;
      }
      const done = await settle(run, opts, rec, say, started);
      if (done.accepted) { summary.accepted += 1; break; }
      const code = done.errorCode ?? '';
      if (!protocol.syntheticExploratory && done.status === 'FAILED' && TRANSIENT_GENERATION_CODES.includes(code) && !hadRetry(run, t.trialId)) {
        retryOf = done.attemptNumber; say(`RETRY ${t.trialId}: provider failure ${code}; one automatic retry`); continue;
      }
      break;
    }
  }
  return summary;
}

/** Poll one SUBMITTED attempt to a final state; download immediately on success. */
export async function settle(run: Run, opts: RunOptions, a: AttemptRecord, say: (l: string) => void, startedMs = Date.now()): Promise<AttemptRecord> {
  const timeout = opts.jobTimeoutMs ?? 15 * 60_000;
  const interval = opts.pollIntervalMs ?? 5_000;
  const id = a.providerJobId;
  if (!id) throw new Error('attempt has no provider job id');
  let rec = a;
  for (;;) {
    if (Date.now() - startedMs >= timeout) {
      if (a.provider === 'reactor') throw new Error(`Polling window ended for ${a.trialId}#${a.attemptNumber}. The generation ID is saved. Run the same batch to resume polling.`);
      const c = await opts.provider.cancel(id).catch(() => 'UNKNOWN' as const);
      rec = transition(run, rec, 'TIMED_OUT', { errorCode: 'JOB_TIMEOUT', errorMessage: `cancel result: ${c}; remote job state not confirmed stopped`, completedAt: new Date().toISOString() });
      say(`TIMED_OUT ${rec.trialId}#${rec.attemptNumber} (cancel: ${c})`);
      return rec;
    }
    const p = await opts.provider.poll(id, new AbortController().signal);
    if (p.status === 'succeeded') break;
    if (p.status === 'failed') {
      rec = transition(run, rec, 'FAILED', { errorCode: p.errorCode ?? 'failed', errorMessage: redactString(p.errorMessage ?? ''), completedAt: new Date().toISOString(), latencyMs: Date.now() - startedMs });
      say(`FAILED ${rec.trialId}#${rec.attemptNumber}: ${rec.errorCode}`);
      return rec;
    }
    const delay = Math.max(0, p.retryAfterSec !== undefined ? p.retryAfterSec * 1000 : interval);
    await sleep(Math.min(delay, Math.max(1, timeout - (Date.now() - startedMs))));
  }
  const dir = attemptDir(run, rec.trialId, rec.attemptNumber);
  const dl = await opts.provider.download(id, dir, new AbortController().signal);
  const clipSha = sha256File(dl.clipPath);
  if (run.info.mode !== 'mock' && isMockPlaceholder(dl.clipPath)) throw new Error('mock placeholder clip in a non-mock run');
  const evidence = (probe?: ReturnType<typeof probeClip>): Partial<AttemptRecord> => ({
    ...(dl.providerResultPath ? { providerResultPath: relPath(run, dl.providerResultPath) } : {}),
    ...(dl.lastFramePath ? { lastFramePath: relPath(run, dl.lastFramePath) } : {}),
    ...(a.provider === 'reactor' && a.sourceMode === 'live' ? { providerIntegrity: verifyReactorEvidence(a, dl, probe) } : {}),
  });
  let probe;
  try { probe = probeClip(dl.clipPath); } catch (e) {
    rec = transition(run, rec, 'SUCCEEDED', { ...evidence(), clipPath: relPath(run, dl.clipPath), clipSha256: clipSha, accepted: true, completedAt: new Date().toISOString(), latencyMs: Date.now() - startedMs, errorCode: e instanceof ToolUnavailableError ? 'PROBE_TOOL_UNAVAILABLE' : 'PROBE_FAILED', errorMessage: redactString(String(e instanceof Error ? e.message : e)) });
    say(`SUCCEEDED, clip stored, but NOT probed (${rec.errorCode}) ${rec.trialId}#${rec.attemptNumber}`);
    return rec;
  }
  rec = transition(run, rec, 'SUCCEEDED', {
    clipPath: relPath(run, dl.clipPath), clipSha256: clipSha, clipProbe: probe, accepted: true,
    ...evidence(probe),
    completedAt: new Date().toISOString(), latencyMs: Date.now() - startedMs,
  });
  say(`SUCCEEDED ${rec.trialId}#${rec.attemptNumber}: clip stored${rec.providerIntegrity?.status === 'UNKNOWN' ? '; provider evidence is incomplete or inconsistent' : ''}`);
  return rec;
}

function hadRetry(run: Run, trialId: string): boolean {
  return listAttempts(run, trialId).some((x) => x.isRetryOf !== undefined);
}

function relPath(run: Run, p: string): string {
  return isAbsolute(p) ? p.replace(run.dir, '').replace(/^[\\/]+/, '').replace(/\\/g, '/') : p;
}

