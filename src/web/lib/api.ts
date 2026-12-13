// Browser client for the read-only local API. No credentials exist in the browser.
import { z } from 'zod';
import { TrialResult, Summary } from '../../core/schemas/result';
import { RunMode } from '../../core/schemas/common';
import { CaptureRecord, OracleEntry } from '../../core/schemas/capture';

export type RunRef = { mode: z.infer<typeof RunMode>; runId: string };

async function getJson(path: string): Promise<unknown> {
  const r = await fetch(path, { headers: { accept: 'application/json' } });
  const body: unknown = await r.json().catch(() => ({ error: `HTTP ${r.status}` }));
  if (!r.ok) throw new Error(typeof body === 'object' && body && 'error' in body ? String((body as { error: unknown }).error) : `HTTP ${r.status}`);
  return body;
}
const base = (r: RunRef): string => `/api/${encodeURIComponent(r.mode)}/${encodeURIComponent(r.runId)}`;

export const RunList = z.array(z.object({ mode: RunMode, runId: z.string(), createdAt: z.string() }));
const Slot = z.object({ trialId: z.string(), batchId: z.string(), group: z.string(), condition: z.string(), angleId: z.string(), seed: z.number().optional(), order: z.number() });
export const Overview = z.object({
  run: z.object({ runId: z.string(), mode: RunMode, createdAt: z.string() }),
  protocolFrozen: z.boolean(),
  protocolSha256: z.string().nullable().optional(),
  protocol: z.object({
    box: z.object({ widthCm: z.number(), heightCm: z.number(), dimensionUncertaintyCm: z.number(), massNote: z.string(), leanDirection: z.enum(['left', 'right']), measurementMethod: z.string() }),
    thresholdDeg: z.number(), thresholdIntervalDeg: z.tuple([z.number(), z.number()]), deltaDeg: z.number(), targetAngleDeg: z.record(z.string(), z.number()),
    clipDurationSec: z.number(), slots: z.array(Slot), requiredAssumptions: z.array(z.string()), frozenBy: z.array(z.string()), frozenAt: z.string().nullable(),
    provider: z.object({ name: z.string(), model: z.string(), path: z.string() }).passthrough(),
  }),
  batches: z.array(z.object({ batchId: z.string(), plannedTrials: z.number(), frozen: z.boolean(), frozenAt: z.string().nullable(), excluded: z.array(z.object({ trialId: z.string(), reason: z.string() }).passthrough()), defaultSpareAttempts: z.number() })),
  authorizations: z.array(z.object({ authId: z.string(), kind: z.string(), at: z.string(), by: z.array(z.string()), addsBatchIds: z.array(z.string()), cumulativeTrialCap: z.number(), cumulativeAttemptCap: z.number(), note: z.string() })),
  authorizationChainProblems: z.array(z.string()),
  checkpoints: z.array(z.object({ label: z.string(), at: z.string(), primaryResultsSha256: z.string() }).passthrough()),
  summary: Summary.nullable(),
  ledgerGenerated: z.boolean(), reportGenerated: z.boolean(), providerNotesVerified: z.boolean(), llmCalls: z.number(), limitations: z.array(z.string()),
});
export type Overview = z.infer<typeof Overview>;
export const Attempt = z.object({ video: z.string().nullable().optional(), poster: z.string().nullable().optional(), trialId: z.string(), batchId: z.string(), attemptNumber: z.number(), status: z.string(), sourceMode: z.string(), accepted: z.boolean(), errorCode: z.string().nullish(), clipSha256: z.string().nullish(), isRetryOf: z.number().nullish() }).passthrough();
export type Attempt = z.infer<typeof Attempt>;
export const ReviewQueue = z.object({ queue: z.array(z.object({ alias: z.string(), reviewed: z.boolean(), files: z.array(z.string()), syntheticFrames: z.boolean().optional(), timestamps: z.record(z.string(), z.number().nullable()).optional() })).default([]), note: z.string().optional() });
export const Validation = z.array(z.object({ trialId: z.string(), reason: z.string() }));
export const TrialDetail = z.object({ trialId: z.string(), result: TrialResult.nullable(), caption: z.unknown(), attempts: z.array(z.object({ attempt: Attempt, startState: z.unknown(), review: z.unknown(), judge: z.unknown() })) });

export const api = {
  runs: async () => RunList.parse(await getJson('/api/runs')),
  readiness: async () => z.object({ reactorConfigured: z.boolean(), llmConfigured: z.boolean(), providerNotesVerified: z.boolean(), budgetAvailable: z.boolean(), box: z.object({ widthCm: z.number(), heightCm: z.number(), dimensionUncertaintyCm: z.number(), leanDirection: z.enum(['left', 'right']), measurementMethod: z.string(), massNote: z.string() }).nullable(), boxSynthetic: z.boolean() }).parse(await getJson('/api/readiness')),
  overview: async (r: RunRef) => Overview.parse(await getJson(`${base(r)}/overview`)),
  ledger: async (r: RunRef) => z.object({ rows: z.array(TrialResult) }).parse(await getJson(`${base(r)}/ledger`)).rows,
  attempts: async (r: RunRef) => z.array(Attempt).parse(await getJson(`${base(r)}/attempts`)),
  oracle: async (r: RunRef) => z.object({ entries: z.array(OracleEntry), warnings: z.array(z.string()) }).parse(await getJson(`${base(r)}/oracle`)),
  captures: async (r: RunRef) => z.array(CaptureRecord).parse(await getJson(`${base(r)}/captures`)),
  validation: async (r: RunRef) => Validation.parse(await getJson(`${base(r)}/validation`)),
  reviewQueue: async (r: RunRef) => ReviewQueue.parse(await getJson(`${base(r)}/review-queue`)),
  trial: async (r: RunRef, id: string) => TrialDetail.parse(await getJson(`${base(r)}/trial/${encodeURIComponent(id)}`)),
  reviewMediaUrl: (r: RunRef, alias: string, file: string): string => `${base(r)}/review-queue/${alias}/${file}`,
  trialMediaUrl: (r: RunRef, trialId: string, attempt: number, file: string): string => `${base(r)}/media/${encodeURIComponent(trialId)}/${attempt}/${file}`,
  captureMediaUrl: (r: RunRef, angle: string, file: string): string => `${base(r)}/captures/${angle}/${file}`,
  reportUrl: (r: RunRef): string => `${base(r)}/report`,
};

// ---- actions (human-triggered; the server applies the same guards as the CLI) ----
export const JobSchema = z.object({ id: z.string(), status: z.enum(['running', 'done', 'failed']), lines: z.array(z.string()), error: z.string().optional(), action: z.string() });
export type JobState = z.infer<typeof JobSchema>;
export const RunState = z.object({
  protocolDraft: z.boolean(), protocolFrozen: z.boolean(), thresholdDeg: z.number().optional(),
  batches: z.array(z.object({ batchId: z.string(), planned: z.number(), captionsBuilt: z.number(), frozen: z.boolean(), excluded: z.number(), authorized: z.boolean(), attempted: z.number(), accepted: z.number() })),
  reasoner: z.array(z.object({ trialId: z.string(), text: z.string(), statedOutcome: z.string(), source: z.string() })).default([]),
  blocked: z.array(z.object({ trialId: z.string(), reason: z.string(), lastStatus: z.string(), attemptNumber: z.number() })).default([]),
  latestAuth: z.object({ authId: z.string(), trialCap: z.number(), attemptCap: z.number() }).nullable().default(null),
  attemptsCounted: z.number().default(0), ledger: z.boolean().default(false), report: z.boolean().default(false), reviewQueue: z.boolean().default(false),
  provider: z.object({ notesVerified: z.boolean(), reactorKeyPresent: z.boolean() }),
  llm: z.object({ keyPresent: z.boolean(), modelSet: z.boolean(), budgetFile: z.boolean() }),
});
export type RunState = z.infer<typeof RunState>;

export async function postAction(r: { mode: string; runId: string }, action: string, params: unknown): Promise<string> {
  const res = await fetch('/api/action', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ mode: r.mode, runId: r.runId, action, params }) });
  const body = (await res.json().catch(() => ({}))) as { jobId?: string; error?: string };
  if (!res.ok || !body.jobId) throw new Error(body.error ?? `HTTP ${res.status}`);
  return body.jobId;
}
export const getJob = async (id: string): Promise<JobState> => JobSchema.parse(await getJson(`/api/job/${id}`));
export const getState = async (r: RunRef): Promise<RunState> => RunState.parse(await getJson(`${base(r)}/state`));
export const getCapabilities = async (): Promise<{ actions: boolean }> => z.object({ actions: z.boolean() }).parse(await getJson('/api/capabilities'));
