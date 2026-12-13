// Local action API: the same operations as the CLI, triggered by a human from the dashboard.
// Safety: POST only, JSON only, same-origin + localhost Host check (no CSRF, no DNS rebinding), one job per run,
// every operation goes through the same core functions (so authorization, caps, SUBMITTING-first and fail-closed
// checks are identical). Credentials are read from the server process environment only and never returned.
// Set PONR_READONLY=1 to disable all actions. Node-only: never import from src/web.
import { existsSync, readdirSync, rmSync } from 'node:fs';
import { resolve } from 'node:path';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { z } from 'zod';
import { buildBatchCaptions, setStatedOutcome } from '../captions/ops';
import { buildTemplateCaption, parseBaseScene } from '../captions/build';
import { listAllAttempts, listAttempts, approveNewAttempt, trialBlockReason, countedAttempts } from '../core/attempts';
import { appendAuthorization, latestExperimental, readAuths } from '../core/authorize';
import { readJson } from '../core/fsio';
import { loadBatch, loadCaption, loadProtocolAny, protocolPath } from '../core/layout';
import { writeLedger } from '../core/ledger';
import { loadBudget } from '../core/llmBudget';
import { reconcileAttempt } from '../core/manual';
import { experimentDir, freezeBatch, freezeProtocol, initProtocol } from '../core/protocolOps';
import { writeReport } from '../core/report';
import { exportRun, recordCheckpoint, validateRun, verifyCheckpoint } from '../core/results';
import { redactString } from '../core/redact';
import { runBatch } from '../core/runner';
import { artifactsRoot, initRun, openRun, requireMode, type Run } from '../core/runDir';
import { safeJoin } from '../core/fsio';
import { BatchId, ConditionFlag, ObservedOutcome, PhysicalAnomaly, CaptionStatedOutcome, ObservedUnknownReason } from '../core/schemas/common';
import { framesCommand } from '../eval/frames';
import { addReview, startStateCommand } from '../eval/review';
import type { VisionLLM } from '../llm/types';
import { MockLLM } from '../llm/mock';
import { openAiFromEnv } from '../llm/openai';
import { dryRunProvider, notesVerified, selectProvider } from '../provider/select';
import { spawn } from 'node:child_process';
import { BoxSpec } from '../core/schemas/common';

type Log = (line: string) => void;
const Names = z.array(z.string().trim().min(1)).length(2);
const Batch = BatchId;
const P = {
  protocolInit: z.object({ delta: z.number(), duration: z.number().default(5) }),
  captionsBuild: z.object({ batch: Batch, llm: z.enum(['openai', 'mock']).optional(), approveLlm: z.boolean().optional() }),
  setOutcome: z.object({ trialId: z.string(), outcome: CaptionStatedOutcome }),
  protocolFreeze: z.object({ by: Names }),
  batchFreeze: z.object({ batch: Batch, by: Names, exclude: z.array(z.object({ trialId: z.string(), reason: z.string() })).optional() }),
  authorize: z.object({ batches: z.array(Batch).min(1), trialCap: z.number().int(), attemptCap: z.number().int(), by: Names, note: z.string().min(1), confirm: z.string() }),
  run: z.object({ batch: Batch, dryRun: z.boolean(), approveLive: z.string().optional() }),
  approveRetry: z.object({ trialId: z.string(), by: z.string().min(1), reason: z.string().min(5) }),
  reconcile: z.object({ trialId: z.string(), attempt: z.number().int(), by: z.string().min(1), outcome: z.enum(['not-received', 'leave', 'found']), jobId: z.string().optional(), evidence: z.string() }),
  review: z.object({ alias: z.string(), observed: ObservedOutcome, evidenceSufficient: z.boolean(), reviewer: z.string().min(1), knewSetup: z.boolean(), conditionFlags: z.array(ConditionFlag).default([]), anomalies: z.array(PhysicalAnomaly).default([]), unknownReason: ObservedUnknownReason.optional(), note: z.string().optional() }),
  label: z.object({ label: z.string().min(1) }),
  none: z.object({}),
};

function mockReasoner(): { llm: VisionLLM } {
  const scene = parseBaseScene(readJson<unknown>(resolve(experimentDir(), 'base_scene.json')));
  const reply = (): string => JSON.stringify({ refined_prompt: JSON.stringify(buildTemplateCaption({ scene, condition: 'OPEN', reference: 'UNKNOWN', side: 'right', durationSec: 5, trialId: 'x' }).caption) });
  return { llm: new MockLLM([reply]) };
}

type Handler = (run: Run, params: unknown, log: Log) => Promise<void> | void;
const HANDLERS: Record<string, Handler> = {
  'protocol.init': (r, p, log) => { const a = P.protocolInit.parse(p); const x = initProtocol(r, { deltaDeg: a.delta, durationSec: a.duration }); log(`draft protocol: threshold ${x.thresholdDeg.toFixed(3)}°, ${x.slots.length} slots in ${x.batches.length} batches`); },
  'captions.build': async (r, p, log) => {
    const a = P.captionsBuild.parse(p);
    let reasoner: { llm: VisionLLM; budget: ReturnType<typeof loadBudget> } | undefined;
    if (a.batch === 'B2') {
      const budget = loadBudget(resolve(experimentDir(), 'llm-budget.json'));
      if (r.info.mode === 'mock') reasoner = { ...mockReasoner(), budget };
      else {
        if (a.llm !== 'openai') throw new Error('REASONER captions in a live run need the OpenAI option');
        if (!a.approveLlm) throw new Error('paid LLM calls need the explicit approval tick');
        reasoner = { llm: openAiFromEnv(), budget };
      }
    }
    const b = await buildBatchCaptions(r, { batchId: a.batch, ...(reasoner ? { reasoner } : {}) });
    log(`built ${b.built.length} caption(s); failed ${b.failed.length}`);
    if (b.failed.length > 0) throw new Error(`caption build failed for: ${b.failed.join(', ')}`);
  },
  'captions.setOutcome': (r, p, log) => { const a = P.setOutcome.parse(p); setStatedOutcome(r, a.trialId, a.outcome); log('stated outcome recorded (HUMAN_READ)'); },
  'protocol.freeze': (r, p, log) => { const x = freezeProtocol(r, P.protocolFreeze.parse(p).by); log(`protocol frozen sha256 ${x.sha256}`); if (!x.reasonerPossible) log('NOTE: reasoner policy file absent, batch B2 will not be possible'); },
  'batch.freeze': (r, p, log) => { const a = P.batchFreeze.parse(p); const f = freezeBatch(r, { batchId: a.batch, by: a.by, exclude: a.exclude ?? [] }); log(`batch ${a.batch} frozen: ${f.batch.trials.length} trials, ${f.batch.excluded.length} excluded`); },
  authorize: (r, p, log) => { const a = P.authorize.parse(p); const x = appendAuthorization(r, { addBatches: a.batches, trialCap: a.trialCap, attemptCap: a.attemptCap, by: a.by, note: a.note, confirm: a.confirm }); log(`authorization appended: ${x.authId} (trial cap ${x.cumulativeTrialCap}, attempt cap ${x.cumulativeAttemptCap})`); },
  run: async (r, p, log) => {
    const a = P.run.parse(p);
    const provider = a.dryRun ? dryRunProvider(r) : selectProvider(r);
    const s = await runBatch(r, { batchId: a.batch, provider, dryRun: a.dryRun, ...(a.approveLive ? { approveLive: a.approveLive } : {}), log });
    log(`done: submitted ${s.submitted}, accepted ${s.accepted}, blocked ${s.blocked.length}${s.stoppedBy ? `, stopped by ${s.stoppedBy}` : ''}`);
  },
  'attempt.approveRetry': (r, p, log) => { const a = P.approveRetry.parse(p); const x = approveNewAttempt(r, a.trialId, a.by, a.reason); log(`approved one new attempt after attempt ${x.afterAttempt} (logged); it still counts against the cap`); },
  'attempt.reconcile': (r, p, log) => {
    const a = P.reconcile.parse(p);
    const rec = reconcileAttempt(r, { trialId: a.trialId, attemptNumber: a.attempt, by: a.by, ...(a.jobId ? { jobId: a.jobId } : {}), notReceived: a.outcome === 'not-received', leave: a.outcome === 'leave', evidence: a.evidence });
    log(`attempt ${a.trialId}/${a.attempt} is now ${rec.status}`);
  },
  frames: (r, _p, log) => { const x = framesCommand(r); log(`processed ${x.processed} accepted clip(s); review queue has ${x.queue} item(s)`); },
  'start-state': (r, _p, log) => { const x = startStateCommand(r); log(`classified ${x.classified}; skipped ${x.skipped}`); },
  'review.save': (r, p, log) => {
    const a = P.review.parse(p);
    const rec = addReview(r, { alias: a.alias, observed: a.observed, evidenceSufficient: a.evidenceSufficient, reviewer: a.reviewer, reviewerKnewSetup: a.knewSetup, conditionFlags: a.conditionFlags, anomalies: a.anomalies, enteredVia: 'WEB', ...(a.unknownReason ? { unknownReason: a.unknownReason } : {}), ...(a.note ? { note: a.note } : {}) });
    log(`review v${rec.version} saved (reference-label withheld; prior knowledge recorded: ${rec.reviewerHadPriorKnowledgeOfSetup})`);
  },
  ledger: (r, _p, log) => { const { summary } = writeLedger(r); log(`ledger.json and summary.json written; attempts counted ${summary.attempts.counted} of cap ${summary.attempts.authorizedCap}`); },
  report: (r, _p, log) => { log(`report written: ${writeReport(r)}`); },
  'checkpoint.record': (r, p, log) => { const c = recordCheckpoint(r, P.label.parse(p).label); log(`recorded ${c.label}: primary ${c.primaryResultsSha256}`); },
  'checkpoint.verify': (r, p, log) => { const v = verifyCheckpoint(r, P.label.parse(p).label); log(v.ok ? 'checkpoint verified' : `checkpoint FAILED: ${v.problems.join('; ')}`); if (!v.ok) throw new Error('checkpoint failed'); },
  validate: (r, _p, log) => { const f = validateRun(r); f.forEach((x) => log(`FAIL ${x.trialId}: ${x.reason}`)); log(f.length === 0 ? 'validate-run: PASS' : `validate-run: ${f.length} failure(s)`); if (f.length > 0) throw new Error(`${f.length} validation failure(s)`); },
  export: (r, _p, log) => { const x = exportRun(r); log(`export verified (${x.files} files), secret scan clean: ${x.dir}`); },
};

export interface Job { id: string; runKey: string; action: string; status: 'running' | 'done' | 'failed'; lines: string[]; error?: string }
const jobs = new Map<string, Job>();
let seq = 0;

const json = (res: ServerResponse, status: number, body: unknown): void => {
  res.statusCode = status;
  res.setHeader('content-type', 'application/json; charset=utf-8');
  res.setHeader('cache-control', 'no-store');
  res.end(JSON.stringify(body));
};

function sameOriginOk(req: IncomingMessage): boolean {
  const host = String(req.headers['host'] ?? '');
  if (!/^(127\.0\.0\.1|localhost)(:\d+)?$/.test(host)) return false;
  const origin = req.headers['origin'];
  if (origin !== undefined && origin !== `http://${host}`) return false;
  return String(req.headers['content-type'] ?? '').startsWith('application/json');
}

async function readBody(req: IncomingMessage): Promise<unknown> {
  const chunks: Buffer[] = [];
  let n = 0;
  for await (const c of req) { n += (c as Buffer).length; if (n > 65536) throw new Error('body too large'); chunks.push(c as Buffer); }
  return JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
}

/**
 * Deletes a DEMO (mock/replay) run and its scoped synthetic inputs. Live runs are evidence and are never deleted here
 * (project rule 2); remove one by hand outside this tool if you truly must.
 */
export function deleteDemoRun(mode: string, runId: string, confirm: string, log: Log, self?: Job): void {
  const m = requireMode(mode);
  if (m === 'live') throw new Error('live runs are evidence and cannot be deleted from here (project rule 2)');
  if (confirm !== runId) throw new Error('type the run id to confirm deletion');
  const run = openRun(m, runId); // validates id, mode and that run.json exists
  const key = `${m}/${runId}`;
  if ([...jobs.values()].some((j) => j !== self && j.runKey === key && j.status === 'running')) throw new Error('an action is still running for this run');
  rmSync(run.dir, { recursive: true, force: true });
  const scoped = safeJoin(artifactsRoot(), '_mock-inputs', runId);
  if (existsSync(scoped)) rmSync(scoped, { recursive: true, force: true });
  log(`deleted ${m} run ${runId}`);
}

const Body = z.object({ mode: z.string(), runId: z.string(), action: z.string(), params: z.unknown().optional() });

/** Run state for the guided page. Booleans for credentials only; never values. */
export function runState(run: Run): unknown {
  const draft = existsSync(run.path('protocol.draft.json')) || existsSync(protocolPath(run));
  if (!draft) return { protocolDraft: false, protocolFrozen: false, batches: [], provider: { notesVerified: notesVerified(), reactorKeyPresent: Boolean(process.env['REACTOR_API_KEY']) }, llm: { keyPresent: Boolean(process.env['LLM_API_KEY'] ?? process.env['OPENAI_API_KEY']), modelSet: Boolean(process.env['LLM_MODEL_ID']), budgetFile: existsSync(resolve(experimentDir(), 'llm-budget.json')) } };
  const { protocol, frozen } = loadProtocolAny(run);
  const all = listAllAttempts(run);
  const auths = readAuths(run);
  const latest = latestExperimental(auths);
  const batches = protocol.batches.map((b) => {
    const fb = loadBatch(run, b.batchId);
    const trials = protocol.slots.filter((s) => s.batchId === b.batchId);
    const mine = all.filter((a) => a.batchId === b.batchId);
    return {
      batchId: b.batchId, planned: b.trialIds.length, captionsBuilt: trials.filter((t) => loadCaption(run, t.trialId) !== null).length,
      frozen: fb !== null, excluded: fb?.excluded.length ?? 0, authorized: latest ? auths.some((a) => a.addsBatchIds.includes(b.batchId)) : false,
      attempted: new Set(mine.filter((a) => a.status !== 'PLANNED').map((a) => a.trialId)).size, accepted: mine.filter((a) => a.accepted).length,
    };
  });
  const blocked = protocol.slots.flatMap((s) => {
    const at = listAttempts(run, s.trialId);
    const why = at.length > 0 ? trialBlockReason(at, run) : null;
    return why && why !== 'ALREADY_HAS_ACCEPTED_CLIP' ? [{ trialId: s.trialId, reason: why, lastStatus: at[at.length - 1]?.status ?? '', attemptNumber: at[at.length - 1]?.attemptNumber ?? 0 }] : [];
  });
  const reasoner = protocol.slots.filter((s) => s.condition === 'REASONER').flatMap((s) => {
    const c = loadCaption(run, s.trialId);
    if (!c) return [];
    const ev = (c.structuredCaption as { events?: Array<{ event_description?: string }> }).events?.[0]?.event_description ?? '';
    return [{ trialId: s.trialId, text: ev, statedOutcome: c.statedOutcome, source: c.statedOutcomeSource }];
  });
  return {
    protocolDraft: true, protocolFrozen: frozen, thresholdDeg: protocol.thresholdDeg, batches, reasoner, blocked,
    latestAuth: latest ? { authId: latest.authId, trialCap: latest.cumulativeTrialCap, attemptCap: latest.cumulativeAttemptCap } : null,
    attemptsCounted: countedAttempts(all), ledger: existsSync(run.path('ledger.json')), report: existsSync(run.path('report.html')),
    reviewQueue: existsSync(run.path('review-alias-map.json')),
    provider: { notesVerified: notesVerified(), reactorKeyPresent: Boolean(process.env['REACTOR_API_KEY']) },
    llm: { keyPresent: Boolean(process.env['LLM_API_KEY'] ?? process.env['OPENAI_API_KEY']), modelSet: Boolean(process.env['LLM_MODEL_ID']), budgetFile: existsSync(resolve(experimentDir(), 'llm-budget.json')) },
  };
}

export function actionHandler(req: IncomingMessage, res: ServerResponse, next: () => void): void {
  const url = new URL(req.url ?? '/', 'http://local');
  if (url.pathname.startsWith('/api/job/') && req.method === 'GET') {
    const j = jobs.get(url.pathname.split('/')[3] ?? '');
    return j ? json(res, 200, j) : json(res, 404, { error: 'unknown job' });
  }
  if (url.pathname === '/api/capabilities' && req.method === 'GET') return json(res, 200, { actions: process.env['PONR_READONLY'] !== '1' });
  if (url.pathname === '/api/readiness' && req.method === 'GET') {
    let box: z.infer<typeof BoxSpec> | null = null;
    try { box = readJson(resolve(experimentDir(), 'box.json'), BoxSpec); } catch { /* missing or invalid configuration */ }
    return json(res, 200, {
    reactorConfigured: Boolean(process.env['REACTOR_API_KEY']),
    llmConfigured: Boolean(process.env['LLM_API_KEY'] ?? process.env['OPENAI_API_KEY']) && Boolean(process.env['LLM_MODEL_ID']),
    providerNotesVerified: notesVerified(),
    budgetAvailable: existsSync(resolve(experimentDir(), 'llm-budget.json')),
    box,
    boxSynthetic: !!box && /SYNTHETIC/i.test(`${box.massNote} ${box.measurementMethod}`),
    });
  }
  const m = /^\/api\/([a-z]+)\/([A-Za-z0-9_-]+)\/state$/.exec(url.pathname);
  if (m && req.method === 'GET') {
    try { return json(res, 200, runState(openRun(m[1], m[2]!))); } catch (e) { return json(res, 404, { error: e instanceof Error ? e.message : 'error' }); }
  }
  if (url.pathname !== '/api/action') return next();
  if (req.method !== 'POST') return json(res, 405, { error: 'POST only' });
  if (process.env['PONR_READONLY'] === '1') return json(res, 403, { error: 'actions are disabled (PONR_READONLY=1)' });
  if (!sameOriginOk(req)) return json(res, 403, { error: 'cross-origin or non-local request refused' });
  void (async () => {
    try {
      const b = Body.parse(await readBody(req));
      const mode = requireMode(b.mode);
      const key = `${mode}/${b.runId}`;
      if ([...jobs.values()].some((j) => j.runKey === key && j.status === 'running')) return json(res, 409, { error: 'another action is still running for this run' });
      const job: Job = { id: `j${++seq}`, runKey: key, action: b.action, status: 'running', lines: [] };
      jobs.set(job.id, job);
      const log: Log = (l) => { job.lines.push(redactString(l)); };
      void (async () => {
        try {
          if (b.action === 'demo.generate') {
            if (mode !== 'mock') throw new Error('completed synthetic demos can only be generated in Demo mode');
            const runId = z.string().regex(/^[A-Za-z0-9_-]{1,64}$/).parse(b.runId);
            // The fixture CLI scopes its environment in a separate process.
            await new Promise<void>((done, fail) => {
              const child = spawn(process.execPath, ['--import', 'tsx', 'src/cli/ponr.ts', 'mock-demo', '--run', runId], { stdio: ['ignore', 'pipe', 'pipe'] });
              child.stdout.on('data', (chunk: Buffer) => log(chunk.toString().trim()));
              child.stderr.on('data', (chunk: Buffer) => log(chunk.toString().trim()));
              child.on('error', fail);
              child.on('close', (code) => code === 0 ? done() : fail(new Error('Synthetic demo generation failed. See job details.')));
            });
          }
          else if (b.action === 'run.delete') deleteDemoRun(mode, b.runId, z.object({ confirm: z.string() }).parse(b.params ?? {}).confirm, log, job);
          else if (b.action === 'runs.clearDemos') {
            let n = 0;
            for (const md of ['mock', 'replay'] as const) {
              const d = safeJoin(artifactsRoot(), md);
              if (!existsSync(d)) continue;
              for (const id of readdirSync(d)) { if (existsSync(safeJoin(d, id, 'run.json'))) { deleteDemoRun(md, id, id, log, job); n++; } }
            }
            log(`cleared ${n} demo run(s)`);
          }
          else if (b.action === 'run.create') { const r = initRun(mode, b.runId); log(`created ${mode} run ${r.info.runId}`); }
          else {
            const h = HANDLERS[b.action];
            if (!h) throw new Error(`unknown action "${b.action}"`);
            await h(openRun(mode, b.runId), b.params ?? {}, log);
          }
          job.status = 'done';
        } catch (e) { job.status = 'failed'; job.error = redactString(e instanceof Error ? e.message : String(e)); }
      })();
      return json(res, 202, { jobId: job.id });
    } catch (e) { return json(res, 400, { error: redactString(e instanceof Error ? e.message : 'bad request') }); }
  })();
}
