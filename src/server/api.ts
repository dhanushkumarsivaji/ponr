// Read-only local evidence API for the dashboard (GET only). Writes live in actions.ts. Never reads .env, never returns credentials,
// never writes. The URL carries the run mode; a mismatch is refused (modes are isolated).
// Node-only: this file must never be imported from src/web.
import { existsSync, readFileSync, readdirSync, statSync, createReadStream } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { basename, extname } from 'node:path';
import { listAllAttempts } from '../core/attempts';
import { readAuths, verifyChain } from '../core/authorize';
import { readJson } from '../core/fsio';
import { aliasMapPath, checkpointsPath, frozenBatchIds, llmCallsPath, loadBatch, loadCaption, loadOracleFile, loadProtocolAny, attemptDir } from '../core/layout';
import { LIMITATIONS } from '../core/limitations';
import { artifactsRoot, openRun, type Run } from '../core/runDir';
import { validateRun } from '../core/results';
import { RunMode, RunInfo } from '../core/schemas/common';
import { safeJoin } from '../core/fsio';
import { reviewFile } from '../eval/review';
import { AliasMap } from '../eval/frames';
import { sha256File } from '../core/hash';
import { isMockPlaceholder } from '../core/media';
import { loadCapture, protocolShaPath } from '../core/layout';
import { notesVerified } from '../provider/select';
import { framesFilePath, FramesFile } from '../eval/frames';

type Json = Record<string, unknown> | unknown[];
const send = (res: ServerResponse, status: number, body: Json | { error: string }): void => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  res.end(JSON.stringify(body));
};
const maybe = <T>(p: string): T | null => (existsSync(p) ? readJson<T>(p) : null);

function listRuns(): Array<{ mode: string; runId: string; createdAt: string }> {
  const out: Array<{ mode: string; runId: string; createdAt: string }> = [];
  const root = artifactsRoot();
  for (const mode of RunMode.options) {
    const d = safeJoin(root, mode);
    if (!existsSync(d)) continue;
    for (const id of readdirSync(d)) {
      const rj = safeJoin(d, id, 'run.json');
      if (!existsSync(rj)) continue;
      const info = readJson(rj, RunInfo);
      if (info.mode === mode) out.push({ mode, runId: id, createdAt: info.createdAt });
    }
  }
  return out.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

function overview(run: Run): Json {
  const { protocol, frozen } = loadProtocolAny(run);
  const batches = protocol.batches.map((b) => {
    const fb = loadBatch(run, b.batchId);
    return { batchId: b.batchId, plannedTrials: b.trialIds.length, frozen: fb !== null, frozenAt: fb?.frozenAt ?? null, excluded: fb?.excluded ?? [], defaultSpareAttempts: b.defaultSpareAttempts };
  });
  const auths = readAuths(run);
  return {
    run: run.info,
    protocolFrozen: frozen,
    protocolSha256: existsSync(protocolShaPath(run)) ? readFileSync(protocolShaPath(run), 'utf8').trim() : null,
    protocol: {
      box: protocol.box, thresholdDeg: protocol.thresholdDeg, thresholdIntervalDeg: protocol.thresholdIntervalDeg, deltaDeg: protocol.deltaDeg, targetAngleDeg: protocol.targetAngleDeg,
      clipDurationSec: protocol.clipDurationSec, provider: protocol.provider, slots: protocol.slots, batches: protocol.batches, requiredAssumptions: protocol.requiredAssumptions,
      tolerances: protocol.tolerances, frozenBy: protocol.frozenBy ?? [], frozenAt: protocol.frozenAt ?? null,
    },
    batches,
    authorizations: auths.map((a) => ({ authId: a.authId, kind: a.kind, at: a.at, by: a.by, addsBatchIds: a.addsBatchIds, cumulativeTrialCap: a.cumulativeTrialCap, cumulativeAttemptCap: a.cumulativeAttemptCap, note: a.note })),
    authorizationChainProblems: verifyChain(auths),
    checkpoints: maybe(checkpointsPath(run)) ?? [],
    summary: maybe(run.path('summary.json')),
    ledgerGenerated: existsSync(run.path('ledger.json')),
    reportGenerated: existsSync(run.path('report.html')),
    providerNotesVerified: notesVerified(),
    llmCalls: existsSync(llmCallsPath(run)) ? readFileSync(llmCallsPath(run), 'utf8').split('\n').filter(Boolean).length : 0,
    limitations: LIMITATIONS,
    frozenBatchIds: frozenBatchIds(run),
  };
}

function attemptsView(run: Run): Json {
  return listAllAttempts(run).map((a) => {
    const filename = basename(a.clipPath ?? '');
    const clip = filename && CLIP_OR_FRAME.test(filename) ? run.path('trials', a.trialId, 'attempts', String(a.attemptNumber), filename) : null;
    const poster = run.path('trials', a.trialId, 'attempts', String(a.attemptNumber), 'frames', 'strip_0.png');
    return {
    video: a.accepted && clip && existsSync(clip) && !isMockPlaceholder(clip) ? filename : null,
    poster: a.accepted && existsSync(poster) ? 'strip_0.png' : null,
    trialId: a.trialId, batchId: a.batchId, attemptNumber: a.attemptNumber, status: a.status, sourceMode: a.sourceMode, accepted: a.accepted,
    errorCode: a.errorCode ?? null, clipSha256: a.clipSha256 ?? null, clipProbe: a.clipProbe ?? null, submittingAt: a.submittingAt ?? null, isRetryOf: a.isRetryOf ?? null,
    };
  });
}

/** Explorer view: shows everything about a trial (this is the unblinded evidence explorer; the review view never links here). */
function trialView(run: Run, trialId: string): Json | null {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(trialId)) return null;
  const dir = run.path('trials', trialId);
  if (!existsSync(dir)) return null;
  const attempts = listAllAttempts(run).filter((a) => a.trialId === trialId).map((a) => {
    const d = attemptDir(run, trialId, a.attemptNumber);
    return { attempt: a, startState: maybe(`${d}/start_state.json`), review: existsSync(reviewFile(run, a)) ? maybe(reviewFile(run, a)) : null, judge: maybe(`${d}/judge.json`) };
  });
  return { trialId, result: maybe(`${dir}/result.json`), caption: loadCaption(run, trialId), attempts };
}

const CLIP_OR_FRAME = /^(clip\.(mp4|webm)|early_[0-2]\.png|strip_\d{1,2}\.png)$/;
const MIME: Record<string, string> = { '.mp4': 'video/mp4', '.webm': 'video/webm', '.png': 'image/png' };

/** Alias-only review queue: no trial id, condition, caption, angle, threshold or reference. */
function reviewQueue(run: Run): Json {
  if (!existsSync(aliasMapPath(run))) return { queue: [], note: 'no review queue yet: run `frames`' };
  const map = readJson(aliasMapPath(run), AliasMap);
  return {
    queue: map.order.map((alias) => {
      const ref = map.aliases[alias]!;
      const dir = run.path('review-queue', alias);
      const files = existsSync(dir) ? readdirSync(dir).filter((f) => CLIP_OR_FRAME.test(f)).sort() : [];
      const framesPath = framesFilePath(run, ref);
      const frames = existsSync(framesPath) ? FramesFile.safeParse(readJson<unknown>(framesPath)).data : undefined;
      const timestamps = Object.fromEntries((frames?.early ?? []).map((x) => [`early_${x.index}.png`, x.timestampSec]));
      return { alias, reviewed: existsSync(reviewFile(run, ref)), files, timestamps, syntheticFrames: frames?.synthetic ?? false };
    }),
  };
}

function serveMedia(req: IncomingMessage, res: ServerResponse, path: string, type: string): void {
  const size = statSync(path).size;
  const range = /^bytes=(\d*)-(\d*)$/.exec(req.headers?.range ?? '');
  let start = 0;
  let end = size - 1;
  if (range) {
    if (range[1]) {
      start = Number(range[1]);
      if (range[2]) end = Math.min(end, Number(range[2]));
    } else if (range[2]) start = Math.max(0, size - Number(range[2]));
    if (start > end || (!range[1] && !range[2])) {
      res.statusCode = 416;
      res.setHeader('content-range', `bytes */${size}`);
      return void res.end();
    }
    res.statusCode = 206;
    res.setHeader('content-range', `bytes ${start}-${end}/${size}`);
  }
  res.setHeader('accept-ranges', 'bytes');
  res.setHeader('content-type', type);
  res.setHeader('content-length', Math.max(0, end - start + 1));
  res.setHeader('cache-control', 'no-store');
  res.setHeader('x-content-type-options', 'nosniff');
  if (req.method === 'HEAD' || size === 0) return void res.end();
  createReadStream(path, { start, end }).on('error', () => res.destroy()).pipe(res);
}

export function apiHandler(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const url = new URL(req.url ?? '/', 'http://local');
  if (!url.pathname.startsWith('/api/')) return next();
  if (req.method !== 'GET' && req.method !== 'HEAD') return send(res, 405, { error: 'read-only API' });
  try {
    const parts = url.pathname.split('/').slice(2).map(decodeURIComponent);
    if (parts[0] === 'runs' && parts.length === 1) return send(res, 200, listRuns());
    if (parts[0] === 'limitations') return send(res, 200, LIMITATIONS.map((l) => l));
    const [mode, runId, what, arg, file, extra] = parts;
    if (!mode || !runId || !what) return send(res, 404, { error: 'not found' });
    const run = openRun(mode, runId); // throws on a mode mismatch or unknown run
    switch (what) {
      case 'overview': return send(res, 200, overview(run));
      case 'ledger': return send(res, 200, maybe<{ rows: unknown[] }>(run.path('ledger.json')) ?? { rows: [] });
      case 'oracle': return send(res, 200, loadOracleFile(run));
      case 'captures': {
        if (!arg) return send(res, 200, ['A1', 'A2', 'A3', 'A4'].map((a) => maybe(run.path('captures', a, 'capture.json'))).filter((x) => x !== null));
        if (!/^A[1-4]$/.test(arg) || !file || !['start.png', 'before.png', 'after.png', 'recording'].includes(file) || extra) return send(res, 404, { error: 'not found' });
        if (file === 'recording') {
          const capture = loadCapture(run, arg);
          const p = capture?.recordingPath;
          const type = p ? ({ '.mp4': 'video/mp4', '.webm': 'video/webm', '.mov': 'video/quicktime' } as Record<string, string>)[extname(p).toLowerCase()] : undefined;
          if (!p || !type || !existsSync(p) || !statSync(p).isFile() || sha256File(p) !== capture?.recordingSha256) return send(res, 404, { error: 'Recording is unavailable or no longer matches its registered hash' });
          return serveMedia(req, res, p, type);
        }
        const p = run.path('captures', arg, file);
        if (!existsSync(p) || !statSync(p).isFile()) return send(res, 404, { error: 'not found' });
        res.setHeader('content-type', 'image/png'); res.setHeader('cache-control', 'no-store');
        return void createReadStream(p).pipe(res);
      }
      case 'media': {
        const attempt = Number(file);
        const filename = extra ?? '';
        if (!arg || !/^[A-Za-z0-9_-]{1,64}$/.test(arg) || !Number.isInteger(attempt) || attempt < 1) return send(res, 404, { error: 'not found' });
        if (!['clip.mp4', 'clip.webm'].includes(filename) && !/^(frame_\d{1,3}|strip_\d{1,2})\.png$/.test(filename)) return send(res, 404, { error: 'not found' });
        const p = run.path('trials', arg, 'attempts', String(attempt), ...(filename.endsWith('.png') ? ['frames', filename] : [filename]));
        if (!existsSync(p) || !statSync(p).isFile()) return send(res, 404, { error: 'not found' });
        return serveMedia(req, res, p, MIME[extname(p)] ?? 'application/octet-stream');
      }
      case 'attempts': return send(res, 200, attemptsView(run));
      case 'validation': return send(res, 200, validateRun(run));
      case 'trial': { const t = arg ? trialView(run, arg) : null; return t ? send(res, 200, t) : send(res, 404, { error: 'unknown trial' }); }
      case 'review-queue': {
        if (!arg) return send(res, 200, reviewQueue(run));
        if (!/^r-\d{2,4}$/.test(arg) || !file || !CLIP_OR_FRAME.test(file)) return send(res, 404, { error: 'not found' });
        const p = run.path('review-queue', arg, file);
        if (!existsSync(p) || !statSync(p).isFile()) return send(res, 404, { error: 'not found' });
        return serveMedia(req, res, p, MIME[extname(file)] ?? 'application/octet-stream');
      }
      case 'report': {
        const p = run.path('report.html');
        if (!existsSync(p)) return send(res, 404, { error: 'report not generated: run `report`' });
        res.setHeader('content-type', 'text/html; charset=utf-8');
        res.setHeader('content-security-policy', "default-src 'none'; style-src 'unsafe-inline'; img-src data:");
        return void res.end(readFileSync(p));
      }
      default: return send(res, 404, { error: 'not found' });
    }
  } catch (e) {
    return send(res, 404, { error: e instanceof Error ? e.message : 'error' });
  }
}
