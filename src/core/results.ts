// Checkpoints, validate-run, export, pitch-data.
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { authorizedBatchIds, readAuths, latestExperimental, verifyChain } from './authorize';
import { listAllAttempts, listAttempts } from './attempts';
import { buildRows, resultsHashes, writeLedger } from './ledger';
import { readJson, writeFileAtomic, writeJsonAtomic } from './fsio';
import { sha256Bytes, sha256Canonical, sha256File } from './hash';
import { attemptDir, checkpointsPath, loadBatch, loadCaption, loadCapture, loadTrialInput, loadFrozenProtocol, loadOracle, protocolShaPath } from './layout';
import { LIMITATIONS } from './limitations';
import type { Run } from './runDir';
import { Checkpoint } from './schemas/result';
import { scanDirForSecrets } from './scan';
import { rubricSha256 } from '../eval/rubric';
import { docsDir, vendorDir } from './protocolOps';
import { reviewFile } from '../eval/review';
import { z } from 'zod';

const Checkpoints = z.array(Checkpoint);

export function recordCheckpoint(run: Run, label: string): Checkpoint {
  const rows = buildRows(run);
  const h = resultsHashes(run, rows);
  const existing = existsSync(checkpointsPath(run)) ? Checkpoints.parse(readJson<unknown>(checkpointsPath(run))) : [];
  if (existing.some((c) => c.label === label)) throw new Error(`checkpoint "${label}" already exists`);
  const primaryBatchIds: string[] = [...new Set(rows.filter((r) => r.group === 'PRIMARY' && loadBatch(run, r.batchId)).map((r) => r.batchId as string))];
  // Only PRIMARY batches are protected: a stretch batch's own hash legitimately changes when it runs.
  const protectedHashes = Object.fromEntries(Object.entries(h.batchResultsSha256).filter(([b]) => primaryBatchIds.includes(b)));
  const cp: Checkpoint = { label, at: new Date().toISOString(), primaryBatchIds, batchResultsSha256: protectedHashes, primaryResultsSha256: h.primaryResultsSha256 };
  writeJsonAtomic(checkpointsPath(run), [...existing, cp]);
  return cp;
}

export function verifyCheckpoint(run: Run, label: string): { ok: boolean; problems: string[] } {
  const cps = existsSync(checkpointsPath(run)) ? Checkpoints.parse(readJson<unknown>(checkpointsPath(run))) : [];
  const cp = cps.find((c) => c.label === label);
  if (!cp) throw new Error(`no checkpoint "${label}"`);
  const rows = buildRows(run);
  const h = resultsHashes(run, rows, cp.primaryBatchIds);
  const problems: string[] = [];
  for (const [b, sha] of Object.entries(cp.batchResultsSha256)) if (h.batchResultsSha256[b] !== sha) problems.push(`batch ${b} results hash changed`);
  if (h.primaryResultsSha256 !== cp.primaryResultsSha256) problems.push('primary results hash changed');
  return { ok: problems.length === 0, problems };
}

export interface ValidationFailure { trialId: string; reason: string }

export function validateRun(run: Run): ValidationFailure[] {
  const f: ValidationFailure[] = [];
  const add = (trialId: string, reason: string): void => { f.push({ trialId, reason }); };
  const protocol = loadFrozenProtocol(run);
  const protoSha = readFileSync(protocolShaPath(run), 'utf8').trim();
  if (sha256Canonical(protocol) !== protoSha) add('-', 'protocol hash does not match protocol.sha256');
  if (protocol.mode !== run.info.mode) add('-', `protocol mode ${protocol.mode} differs from run mode`);
  if (protocol.hashes.judgeRubricSha256 !== rubricSha256()) add('-', 'judge rubric hash differs from protocol');
  if (protocol.hashes.reasonerPolicySha256) {
    const p = resolve(vendorDir(), 'pan2', 'system_prompt.md');
    if (!existsSync(p) || sha256File(p) !== protocol.hashes.reasonerPolicySha256) add('-', 'reasoner policy hash differs from protocol');
  }
  const auths = readAuths(run);
  for (const e of verifyChain(auths)) add('-', e);
  const latest = latestExperimental(auths);
  const all = listAllAttempts(run);
  const counted = all.filter((a) => a.status !== 'PLANNED' && a.batchId !== 'PILOT').length;
  if (latest && counted > latest.cumulativeAttemptCap) add('-', `counted attempts ${counted} exceed cap ${latest.cumulativeAttemptCap}`);
  if (!latest && counted > 0) add('-', 'attempts exist without any authorization');
  if (protocol.syntheticExploratory && (counted > protocol.syntheticExploratory.attemptCap ||
      all.some((a) => a.sourceMode !== 'live' || a.provider !== 'reactor' || a.attemptNumber > 1))) {
    add('-', 'synthetic exploratory generation exceeded its live-only single-attempt design');
  }
  const okModes: Record<string, string[]> = { live: ['live', 'live-manual'], mock: ['mock'], replay: ['replay'] };
  for (const b of protocol.batches) {
    const batch = loadBatch(run, b.batchId);
    if (!batch) continue;
    const shaFile = run.path('batches', `${b.batchId}.sha256`);
    if (!existsSync(shaFile) || readFileSync(shaFile, 'utf8').trim() !== sha256Canonical(batch)) add('-', `batch ${b.batchId} hash mismatch`);
    for (const t of batch.trials) {
      const cap = loadTrialInput(run, protocol, t.angleId); const cc = loadCaption(run, t.trialId);
      if (!cap || sha256Canonical(cap) !== t.captureSha256) add(t.trialId, 'conditioning record differs from frozen batch');
      if (!cap || cap.startImageSha256 !== t.startImageSha256 || (cap && sha256File(run.path(cap.startImagePath)) !== t.startImageSha256)) add(t.trialId, 'start image differs from frozen batch');
      if (!cc || cc.serializedSha256 !== t.captionSha256) add(t.trialId, 'caption differs from frozen batch');
    }
  }
  for (const a of all) {
    if (!(okModes[run.info.mode] ?? []).includes(a.sourceMode)) add(a.trialId, `source mode ${a.sourceMode} does not belong in a ${run.info.mode} run`);
    if (run.info.mode === 'live' && a.provider === 'mock') add(a.trialId, 'mock provider recorded in a live run');
    if (a.status === 'SUBMITTING') add(a.trialId, `attempt ${a.attemptNumber} left in SUBMITTING`);
    if (a.status === 'SUBMIT_AMBIGUOUS') add(a.trialId, `attempt ${a.attemptNumber} is an unresolved SUBMIT_AMBIGUOUS`);
    if (a.status !== 'PLANNED' && a.batchId !== 'PILOT') {
      const bid = a.batchId;
      const batch = loadBatch(run, bid);
      const authAt = auths.find((x) => x.addsBatchIds.includes(bid))?.at;
      if (!batch || !a.submittingAt || batch.frozenAt > a.submittingAt) add(a.trialId, `attempt ${a.attemptNumber} was submitted before its batch was frozen`);
      if (!authAt || !a.submittingAt || authAt > a.submittingAt) add(a.trialId, `attempt ${a.attemptNumber} was submitted before its batch was authorized`);
      if (!authorizedBatchIds(auths).has(bid)) add(a.trialId, `attempt ${a.attemptNumber} belongs to an unauthorized batch`);
    }
    if (a.sourceMode === 'live-manual' && !a.manualImport && a.accepted) add(a.trialId, 'live-manual attempt lacks its import record');
    if (a.accepted) {
      const dir = attemptDir(run, a.trialId, a.attemptNumber);
      const clip = a.clipPath ? run.path(a.clipPath) : null;
      if (!clip || !existsSync(clip)) add(a.trialId, 'accepted clip file missing');
      else if (a.clipSha256 !== sha256File(clip)) add(a.trialId, 'clip hash differs from the stored hash');
      for (const [relativePath, digest] of [[a.providerResultPath, a.providerIntegrity?.resultSha256], [a.lastFramePath, a.providerIntegrity?.lastFrameSha256]]) {
        if (digest && (!relativePath || !existsSync(run.path(relativePath)) || sha256File(run.path(relativePath)) !== digest)) {
          add(a.trialId, 'Reactor output evidence hash mismatch');
        }
      }
      if (!a.clipProbe) add(a.trialId, 'accepted clip has no probe');
      if (!existsSync(`${dir}/start_state.json`)) add(a.trialId, 'accepted clip has no start-state record');
      if (!existsSync(reviewFile(run, a))) add(a.trialId, 'accepted clip has no review');
    }
  }
  const trialIds = new Set(all.map((a) => a.trialId));
  for (const t of trialIds) if (listAttempts(run, t).filter((a) => a.accepted).length > 1) add(t, 'two accepted clips');
  if (existsSync(run.path('ledger.json'))) {
    const stored = readJson<{ rows: unknown[] }>(run.path('ledger.json'));
    const fresh = buildRows(run);
    if (sha256Canonical(stored.rows) !== sha256Canonical(fresh)) add('-', 'ledger.json does not regenerate to the same rows (run `compare`/`ledger`)');
  } else add('-', 'ledger.json has not been generated');
  return f;
}

function walk(dir: string, skip: (rel: string) => boolean, base = dir): string[] {
  return readdirSync(dir).flatMap((e) => {
    const p = join(dir, e);
    const rel = relative(base, p).replace(/\\/g, '/');
    if (skip(rel)) return [];
    return statSync(p).isDirectory() ? walk(p, skip, base) : [p];
  });
}

export function exportRun(run: Run, opts: { includeRaw?: boolean } = {}): { dir: string; files: number } {
  const out = run.path('export');
  if (existsSync(out)) rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  for (const p of walk(run.dir, (r) => r === 'export' || r.startsWith('export/') || r.startsWith('review-queue/') || r.includes('.tmp-'))) {
    const rel = relative(run.dir, p);
    mkdirSync(join(out, rel, '..'), { recursive: true });
    cpSync(p, join(out, rel));
  }
  const docs = join(out, 'docs'); mkdirSync(docs, { recursive: true });
  writeFileAtomic(join(docs, 'LIMITATIONS.md'), '# Limitations\n\n' + LIMITATIONS.map((l, i) => `${i + 1}. ${l}`).join('\n') + '\n');
  for (const f of ['NOTICE.md']) if (existsSync(f)) cpSync(f, join(docs, f));
  if (opts.includeRaw) {
    for (const a of ['A1', 'A2', 'A3', 'A4']) {
      const c = loadCapture(run, a);
      if (c && existsSync(c.recordingPath)) { mkdirSync(join(out, 'raw'), { recursive: true }); cpSync(c.recordingPath, join(out, 'raw', `${a}${c.recordingPath.slice(c.recordingPath.lastIndexOf('.'))}`)); }
    }
  }
  const files = walk(out, () => false);
  const sums = files.map((p) => `${sha256Bytes(readFileSync(p))}  ${relative(out, p).replace(/\\/g, '/')}`).sort();
  writeFileSync(join(out, 'checksums.sha256'), sums.join('\n') + '\n');
  for (const line of sums) {
    const [sum, ...rest] = line.split('  ');
    if (sha256File(join(out, rest.join('  '))) !== sum) throw new Error(`checksum verify failed: ${rest.join('  ')}`);
  }
  const hits = scanDirForSecrets(out);
  if (hits.length > 0) { rmSync(out, { recursive: true, force: true }); throw new Error(`export aborted: secret-like content found (${hits.map((h) => `${h.name} in ${relative(run.dir, h.file)}`).join('; ')})`); }
  return { dir: out, files: files.length + 1 };
}

export function pitchData(run: Run): Record<string, unknown> {
  const { summary } = writeLedger(run);
  const protocol = loadFrozenProtocol(run);
  const data = {
    runId: run.info.runId, mode: run.info.mode,
    ...(protocol.syntheticExploratory ? { inputProvenance: protocol.syntheticExploratory.provenance } : {}),
    box: { widthCm: protocol.box.widthCm, heightCm: protocol.box.heightCm }, thresholdDeg: protocol.thresholdDeg, thresholdIntervalDeg: protocol.thresholdIntervalDeg,
    oracle: loadOracle(run).map((o) => ({ angleId: o.angleId, ...(o.angleSource ? { signedControlledAngleDeg: o.signedMeasuredAngleDeg } : { signedMeasuredAngleDeg: o.signedMeasuredAngleDeg }), angleIntervalDeg: o.angleIntervalDeg, reference: o.reference })),
    authorizedTier: { attemptCap: summary.attempts.authorizedCap, countedAttempts: summary.attempts.counted },
    counts: summary.trialLevel, primary: summary.primary, contradictionStretch: summary.contradictionStretch ?? null, reasonerCaption: summary.reasonerCaption ?? null,
    hashes: summary.hashes, protocolSha256: readFileSync(protocolShaPath(run), 'utf8').trim(),
    note: run.info.mode === 'live' ? 'Counts as n of N with named denominators. No percentages.' : `MOCK RUN: these numbers validate the harness only. They are not FastPAN2 results and must not be quoted.`,
  };
  // Keep synthetic exploratory, mock and replay pitch output inside their run.
  if (run.info.mode === 'live' && !protocol.syntheticExploratory) {
    const dir = join(docsDir(), 'pitch');
    mkdirSync(dir, { recursive: true });
    writeJsonAtomic(join(dir, 'pitch-data.json'), data);
  } else writeJsonAtomic(run.path('pitch-data.json'), data);
  return data;
}
