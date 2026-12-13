// Evidence layout (spec 5.4) and typed readers.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { readJson } from './fsio';
import type { Run } from './runDir';
import { Batch, Protocol } from './schemas/protocol';
import { CaptionRecord } from './schemas/caption';
import { CaptureRecord, OracleEntry } from './schemas/capture';
import type { AngleId, BatchId } from './schemas/common';
import { z } from 'zod';

export const protocolPath = (r: Run): string => r.path('protocol.frozen.json');
export const protocolDraftPath = (r: Run): string => r.path('protocol.draft.json');
export const protocolShaPath = (r: Run): string => r.path('protocol.sha256');
export const batchPath = (r: Run, id: BatchId): string => r.path('batches', `${id}.frozen.json`);
export const batchShaPath = (r: Run, id: BatchId): string => r.path('batches', `${id}.sha256`);
export const authPath = (r: Run): string => r.path('authorizations.jsonl');
export const llmCallsPath = (r: Run): string => r.path('llm-calls.jsonl');
export const captureDir = (r: Run, angle: string): string => r.path('captures', angle);
export const oraclePath = (r: Run): string => r.path('oracle.json');
export const trialDir = (r: Run, trialId: string): string => r.path('trials', trialId);
export const captionPath = (r: Run, trialId: string): string => r.path('trials', trialId, 'caption.json');
export const attemptDir = (r: Run, trialId: string, n: number): string => r.path('trials', trialId, 'attempts', String(n));
export const checkpointsPath = (r: Run): string => r.path('checkpoints.json');
export const aliasMapPath = (r: Run): string => r.path('review-alias-map.json');

export const OracleFile = z.object({ schemaVersion: z.literal(1), entries: z.array(OracleEntry), warnings: z.array(z.string()).default([]) });

export function loadFrozenProtocol(r: Run): Protocol {
  if (!existsSync(protocolPath(r))) throw new Error('protocol is not frozen');
  return readJson(protocolPath(r), Protocol);
}
export function loadProtocolAny(r: Run): { protocol: Protocol; frozen: boolean } {
  if (existsSync(protocolPath(r))) return { protocol: readJson(protocolPath(r), Protocol), frozen: true };
  if (existsSync(protocolDraftPath(r))) return { protocol: readJson(protocolDraftPath(r), Protocol), frozen: false };
  throw new Error('no protocol: run `protocol init` first');
}
export function captureProtocolVersion(r: Run): 1 | 2 {
  if (existsSync(protocolPath(r)) || existsSync(protocolDraftPath(r))) {
    return loadProtocolAny(r).protocol.captureProtocolVersion ?? 1;
  }
  return r.info.mode === 'live' ? 2 : 1;
}
export function loadBatch(r: Run, id: BatchId): Batch | null {
  return existsSync(batchPath(r, id)) ? readJson(batchPath(r, id), Batch) : null;
}
export function frozenBatchIds(r: Run): BatchId[] {
  const dir = r.path('batches');
  if (!existsSync(dir)) return [];
  return readdirSync(dir).filter((f) => f.endsWith('.frozen.json')).map((f) => f.replace('.frozen.json', '') as BatchId);
}
export function loadOracleFile(r: Run): z.infer<typeof OracleFile> {
  return existsSync(oraclePath(r)) ? readJson(oraclePath(r), OracleFile) : { schemaVersion: 1, entries: [], warnings: [] };
}
export function loadOracle(r: Run): OracleEntry[] {
  return loadOracleFile(r).entries;
}
export function loadCapture(r: Run, angle: string): CaptureRecord | null {
  const p = r.path('captures', angle, 'capture.json');
  return existsSync(p) ? readJson(p, CaptureRecord) : null;
}
export function loadTrialInput(r: Run, protocol: Protocol, angleId: AngleId) {
  if (protocol.syntheticExploratory) {
    return angleId === 'A1' || angleId === 'A4' ? protocol.syntheticExploratory.starts[angleId] : null;
  }
  return loadCapture(r, angleId);
}

export function loadCaption(r: Run, trialId: string): CaptionRecord | null {
  return existsSync(captionPath(r, trialId)) ? readJson(captionPath(r, trialId), CaptionRecord) : null;
}
export function readTextIfExists(p: string): string | null {
  return existsSync(p) ? readFileSync(p, 'utf8') : null;
}
