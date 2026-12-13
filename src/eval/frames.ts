// Frame extraction, review queue with opaque aliases. Spec Phase 5.
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { listAllAttempts } from '../core/attempts';
import { ensureDir, readJson, writeFileAtomic, writeJsonAtomic } from '../core/fsio';
import { aliasMapPath, attemptDir } from '../core/layout';
import { binaryAvailable, extractFrame, firstFrameTimestamps, isMockPlaceholder, probeClip, ToolUnavailableError } from '../core/media';
import { syntheticBoxPng } from '../core/png';
import type { Run } from '../core/runDir';
import type { AttemptRecord } from '../core/schemas/attempt';
import { z } from 'zod';

export function sampleIndices(frameCount: number, n = 9): number[] {
  if (frameCount < 1) return [];
  if (frameCount <= n) return Array.from({ length: frameCount }, (_, i) => i);
  return Array.from({ length: n }, (_, i) => Math.round((i * (frameCount - 1)) / (n - 1)));
}

export const FramesFile = z.object({
  schemaVersion: z.literal(1), decodable: z.boolean(), synthetic: z.boolean(),
  early: z.array(z.object({ index: z.number().int(), path: z.string(), timestampSec: z.number().nullable(), timestampSource: z.enum(['PTS', 'INDEX_OVER_FPS', 'NONE']) })),
  strip: z.array(z.object({ index: z.number().int(), path: z.string() })),
});
export type FramesFile = z.infer<typeof FramesFile>;

export const AliasMap = z.object({
  schemaVersion: z.literal(1), shuffleSeed: z.number().int(),
  aliases: z.record(z.string(), z.object({ trialId: z.string(), attemptNumber: z.number().int() })),
  order: z.array(z.string()),
});
export type AliasMap = z.infer<typeof AliasMap>;

export const framesFilePath = (run: Run, a: { trialId: string; attemptNumber: number }): string => `${attemptDir(run, a.trialId, a.attemptNumber)}/frames.json`;

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export function extractFor(run: Run, a: AttemptRecord): FramesFile {
  const dir = attemptDir(run, a.trialId, a.attemptNumber);
  const clip = join(dir, a.clipPath?.split('/').pop() ?? 'clip.mp4');
  const fdir = `${dir}/frames`;
  ensureDir(fdir);
  let probe;
  try { probe = probeClip(clip); } catch (e) {
    if (e instanceof ToolUnavailableError) throw e; // tooling problem: never mark the clip corrupt
    return { schemaVersion: 1, decodable: false, synthetic: false, early: [], strip: [] };
  }
  const synthetic = isMockPlaceholder(clip);
  if (!synthetic && !binaryAvailable('ffmpeg')) throw new Error('ffmpeg is required to extract frames from a real clip');
  const stamps = synthetic ? null : firstFrameTimestamps(clip, 3);
  const early: FramesFile['early'] = [];
  for (let i = 0; i < Math.min(3, probe.frameCount); i++) {
    const p = `${fdir}/frame_${i}.png`;
    if (synthetic) writeFileAtomic(p, syntheticBoxPng(320, 180, 0, i));
    else extractFrame(clip, i, p);
    const ts = stamps?.[i];
    early.push({ index: i, path: `frames/frame_${i}.png`, timestampSec: ts ?? (probe.fps > 0 ? i / probe.fps : null), timestampSource: ts !== undefined ? 'PTS' : probe.fps > 0 ? 'INDEX_OVER_FPS' : 'NONE' });
  }
  const strip = sampleIndices(probe.frameCount).map((idx, k) => {
    const p = `${fdir}/strip_${k}.png`;
    if (synthetic) writeFileAtomic(p, syntheticBoxPng(320, 180, 0, 10 + k));
    else extractFrame(clip, idx, p, 768);
    return { index: idx, path: `frames/strip_${k}.png` };
  });
  const out: FramesFile = { schemaVersion: 1, decodable: true, synthetic, early, strip };
  writeJsonAtomic(framesFilePath(run, a), out);
  return out;
}

/** Probe + extract for every accepted attempt, then build/refresh the review queue (aliases are stable). */
export function framesCommand(run: Run): { processed: number; queue: number } {
  const accepted = listAllAttempts(run).filter((a) => a.accepted);
  for (const a of accepted) {
    if (!existsSync(framesFilePath(run, a))) {
      const f = extractFor(run, a);
      if (!f.decodable) writeJsonAtomic(framesFilePath(run, a), f);
    }
  }
  const map: AliasMap = existsSync(aliasMapPath(run)) ? readJson(aliasMapPath(run), AliasMap) : { schemaVersion: 1, shuffleSeed: Math.floor(Math.random() * 2 ** 31), aliases: {}, order: [] };
  const known = new Set(Object.values(map.aliases).map((x) => `${x.trialId}#${x.attemptNumber}`));
  let n = Object.keys(map.aliases).length;
  const fresh: string[] = [];
  for (const a of accepted) {
    if (known.has(`${a.trialId}#${a.attemptNumber}`)) continue;
    n += 1;
    const alias = `r-${String(n).padStart(2, '0')}`;
    map.aliases[alias] = { trialId: a.trialId, attemptNumber: a.attemptNumber };
    fresh.push(alias);
  }
  const rnd = mulberry32(map.shuffleSeed + n);
  const shuffled = [...fresh].sort(() => rnd() - 0.5);
  map.order = [...map.order, ...shuffled];
  for (const alias of map.order) {
    const ref = map.aliases[alias]!;
    const a = accepted.find((x) => x.trialId === ref.trialId && x.attemptNumber === ref.attemptNumber);
    if (!a) continue;
    const q = run.path('review-queue', alias);
    if (existsSync(join(q, 'done.marker'))) continue;
    ensureDir(q);
    const dir = attemptDir(run, a.trialId, a.attemptNumber);
    const clip = a.clipPath?.split('/').pop() ?? 'clip.mp4';
    if (existsSync(join(dir, clip))) copyFileSync(join(dir, clip), join(q, `clip${clip.slice(clip.lastIndexOf('.'))}`));
    const ff = existsSync(framesFilePath(run, a)) ? readJson(framesFilePath(run, a), FramesFile) : null;
    ff?.early.forEach((e) => copyFileSync(join(dir, e.path), join(q, `early_${e.index}.png`)));
    ff?.strip.forEach((s, i) => copyFileSync(join(dir, s.path), join(q, `strip_${i}.png`)));
  }
  writeJsonAtomic(aliasMapPath(run), map);
  return { processed: accepted.length, queue: map.order.length };
}

export function resolveAlias(run: Run, alias: string): { trialId: string; attemptNumber: number } {
  if (!existsSync(aliasMapPath(run))) throw new Error('no review queue: run `frames` first');
  const r = readJson(aliasMapPath(run), AliasMap).aliases[alias];
  if (!r) throw new Error(`unknown alias ${alias}`);
  return r;
}
