// FFmpeg/FFprobe wrappers. Called from Node with execFile (no shell). Mock-run clips fall back to a sidecar
// description ONLY when the binaries are absent AND the clip is a labelled mock placeholder.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { ensureDir } from './fsio';

export interface ClipProbe { durationSec: number; fps: number; frameCount: number; widthPx: number; heightPx: number }

export class ToolUnavailableError extends Error {}

function isEnoent(e: unknown): boolean {
  return typeof e === 'object' && e !== null && (e as { code?: string }).code === 'ENOENT';
}

/** Runs a media tool. A missing binary is reported as ToolUnavailableError, never as an undecodable clip. */
function runTool(name: 'ffmpeg' | 'ffprobe', args: string[], timeout: number): string {
  try {
    return execFileSync(bin(name), args, { stdio: 'pipe', timeout }).toString();
  } catch (e) {
    if (isEnoent(e)) throw new ToolUnavailableError(`${name} not found (install it or set PONR_${name.toUpperCase()})`);
    throw e;
  }
}

function bin(name: 'ffmpeg' | 'ffprobe'): string {
  return process.env[name === 'ffmpeg' ? 'PONR_FFMPEG' : 'PONR_FFPROBE'] ?? name;
}

export function binaryAvailable(name: 'ffmpeg' | 'ffprobe'): boolean {
  try {
    execFileSync(bin(name), ['-version'], { stdio: 'pipe', timeout: 15000 });
    return true;
  } catch {
    return false;
  }
}

export function binaryVersion(name: 'ffmpeg' | 'ffprobe'): string | null {
  try {
    return execFileSync(bin(name), ['-version'], { stdio: 'pipe', timeout: 15000 }).toString().split('\n')[0] ?? null;
  } catch {
    return null;
  }
}

function ratio(s: string | undefined): number {
  if (!s) return 0;
  const [a, b] = s.split('/').map(Number);
  return a !== undefined && b !== undefined && b !== 0 ? a / b : Number(s) || 0;
}

export const MOCK_MAGIC = 'PONR-MOCK-PLACEHOLDER-NOT-A-VIDEO';

export function isMockPlaceholder(clipPath: string): boolean {
  try {
    return existsSync(clipPath) && readFileSync(clipPath).subarray(0, MOCK_MAGIC.length).toString() === MOCK_MAGIC;
  } catch {
    return false;
  }
}

export function probeClip(clipPath: string): ClipProbe {
  if (isMockPlaceholder(clipPath)) {
    // Mock placeholder: metadata is stored inside the file after the magic line. It is never a real video.
    const body = readFileSync(clipPath, 'utf8').split('\n')[1] ?? '{}';
    return JSON.parse(body) as ClipProbe;
  }
  const out = runTool('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames', '-show_entries',
    'stream=width,height,r_frame_rate,nb_read_frames,duration:format=duration', '-of', 'json', clipPath], 120000);
  const j = JSON.parse(out) as { streams?: Array<Record<string, string>>; format?: { duration?: string } };
  const s = j.streams?.[0];
  if (!s) throw new Error('no video stream');
  const fps = ratio(s['r_frame_rate']);
  const frameCount = Number(s['nb_read_frames'] ?? 0);
  const dur = Number(s['duration'] ?? j.format?.duration ?? (fps > 0 ? frameCount / fps : 0));
  return { durationSec: dur, fps, frameCount, widthPx: Number(s['width']), heightPx: Number(s['height']) };
}

/** Confirm that a source is a single square-pixel still with no rotation. */
export function probeStill(path: string): { widthPx: number; heightPx: number } {
  const out = runTool('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-count_frames',
    '-show_entries', 'stream=width,height,nb_read_frames,sample_aspect_ratio:stream_side_data=rotation', '-of', 'json', path], 30_000);
  const { streams } = JSON.parse(out) as { streams?: Array<{ width: number; height: number; nb_read_frames: string; sample_aspect_ratio?: string; side_data_list?: Array<{ rotation?: number }> }> };
  const frame = streams?.[0];
  if (!frame || frame.width < 1 || frame.height < 1 || Number(frame.nb_read_frames) !== 1 ||
      (frame.sample_aspect_ratio && !['1:1', 'N/A', '0:1'].includes(frame.sample_aspect_ratio)) ||
      frame.side_data_list?.some((entry) => !!entry.rotation)) throw new Error('Expected a single, unrotated still with square pixels');
  return { widthPx: frame.width, heightPx: frame.height };
}

export function hasAudio(path: string): boolean {
  const out = runTool('ffprobe', ['-v', 'error', '-select_streams', 'a', '-show_entries', 'stream=index', '-of', 'json', path], 30_000);
  return (JSON.parse(out) as { streams: unknown[] }).streams.length > 0;
}

/**
 * Presentation timestamps of the first n frames in DISPLAY order. ffprobe lists frames in decode order, which
 * differs when the stream has B-frames, so a window is read, sorted by PTS, and the n smallest are returned.
 */
export function firstFrameTimestamps(clipPath: string, n: number): number[] | null {
  if (isMockPlaceholder(clipPath)) return null;
  try {
    const out = runTool('ffprobe', ['-v', 'error', '-select_streams', 'v:0', '-read_intervals', `%+#${Math.max(16, n * 4)}`, '-show_entries',
      'frame=pts_time,best_effort_timestamp_time', '-of', 'json', clipPath], 60000);
    const j = JSON.parse(out) as { frames?: Array<Record<string, string>> };
    const all = (j.frames ?? []).map((f) => Number(f['pts_time'] ?? f['best_effort_timestamp_time']));
    if (all.length === 0 || !all.every(Number.isFinite)) return null;
    const ts = [...new Set(all)].sort((a, b) => a - b).slice(0, n);
    return ts;
  } catch (e) {
    if (e instanceof ToolUnavailableError) throw e;
    return null;
  }
}

export function extractFrame(clipPath: string, frameIndex: number, outPng: string, maxLongSidePx?: number): void {
  ensureDir(dirname(outPng));
  const scale = maxLongSidePx ? `,scale='if(gt(iw,ih),min(${maxLongSidePx},iw),-2)':'if(gt(iw,ih),-2,min(${maxLongSidePx},ih))'` : '';
  runTool('ffmpeg', ['-y', '-v', 'error', '-i', clipPath, '-vf', `select=eq(n\\,${frameIndex})${scale}`, '-vframes', '1', outPng], 120000);
}

/** Scale to cover then center-crop to w x h, preserving aspect ratio. Never modifies the source. */
export function extractAndCropFrame(videoPath: string, timeSec: number, outPng: string, w = 1248, h = 704): void {
  ensureDir(dirname(outPng));
  runTool('ffmpeg', ['-y', '-v', 'error', '-ss', String(Math.max(0, timeSec)), '-i', videoPath, '-frames:v', '1',
    '-vf', `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`, outPng], 120000);
}

export function makeTestPatternClip(outMp4: string, seconds = 5, fps = 24, w = 1248, h = 704): 'ffmpeg' | 'placeholder' {
  ensureDir(dirname(outMp4));
  if (binaryAvailable('ffmpeg')) {
    runTool('ffmpeg', ['-y', '-v', 'error', '-f', 'lavfi', '-i', `testsrc=size=${w}x${h}:rate=${fps}:duration=${seconds}`, '-pix_fmt', 'yuv420p', outMp4], 120000);
    return 'ffmpeg';
  }
  const probe: ClipProbe = { durationSec: seconds, fps, frameCount: 4 * Math.ceil((seconds * fps) / 4) + 1, widthPx: w, heightPx: h };
  writeFileSync(outMp4, `${MOCK_MAGIC}\n${JSON.stringify(probe)}\nThis is a synthetic mock placeholder, not a video.\n`);
  return 'placeholder';
}

