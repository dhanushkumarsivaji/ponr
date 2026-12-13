import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { RunInfo, RunMode } from './schemas/common';
import { ensureDir, readJson, safeJoin, writeJsonAtomic } from './fsio';

export function artifactsRoot(): string {
  return resolve(process.env['PONR_ARTIFACTS'] ?? 'artifacts');
}

/** There is no default mode. Missing or invalid mode throws. */
export function requireMode(mode: string | undefined): RunMode {
  if (mode === undefined) throw new Error('--mode is required (live | mock | replay); there is no default');
  const p = RunMode.safeParse(mode);
  if (!p.success) throw new Error(`invalid --mode "${mode}"`);
  return p.data;
}

export interface Run {
  info: RunInfo;
  dir: string;
  path: (...parts: string[]) => string;
}

function validRunId(runId: string): string {
  if (!/^[A-Za-z0-9_-]{1,64}$/.test(runId)) throw new Error(`invalid run id "${runId}"`);
  return runId;
}

export function initRun(mode: RunMode, runId: string, root: string = artifactsRoot(), extra: Partial<RunInfo> = {}): Run {
  validRunId(runId);
  const dir = safeJoin(root, mode, runId);
  if (existsSync(safeJoin(dir, 'run.json'))) throw new Error(`run ${runId} already exists in mode ${mode}`);
  ensureDir(dir);
  const info: RunInfo = { schemaVersion: 1, runId, mode, createdAt: new Date().toISOString(), ...extra };
  writeJsonAtomic(safeJoin(dir, 'run.json'), info);
  return openRun(mode, runId, root);
}

/** Opens a run for exactly the requested mode. A run that exists only under another mode is NOT found. */
export function openRun(modeArg: string | undefined, runId: string, root: string = artifactsRoot()): Run {
  const mode = requireMode(modeArg);
  validRunId(runId);
  const dir = safeJoin(root, mode, runId);
  const runJson = safeJoin(dir, 'run.json');
  if (!existsSync(runJson)) {
    for (const other of RunMode.options) {
      if (other !== mode && existsSync(safeJoin(root, other, runId, 'run.json'))) {
        throw new Error(`run ${runId} exists in mode "${other}", not "${mode}" — modes are isolated`);
      }
    }
    throw new Error(`run ${runId} not found for mode ${mode}`);
  }
  const info = readJson(runJson, RunInfo);
  if (info.mode !== mode) throw new Error(`run.json mode "${info.mode}" does not match requested mode "${mode}"`);
  return { info, dir, path: (...parts: string[]) => safeJoin(dir, ...parts) };
}
