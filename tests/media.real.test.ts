// Real-video tests. Skipped automatically when ffmpeg/ffprobe are not available (see PONR_FFMPEG / PONR_FFPROBE).
import { mkdtempSync, existsSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { binaryAvailable, extractAndCropFrame, extractFrame, firstFrameTimestamps, isMockPlaceholder, makeTestPatternClip, probeClip, ToolUnavailableError } from '../src/core/media';

const have = binaryAvailable('ffmpeg') && binaryAvailable('ffprobe');

describe.skipIf(!have)('real ffmpeg/ffprobe paths', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ponr-real-'));
  const clip = join(dir, 'c.mp4');
  it('makes a real clip, probes it, reads display-order timestamps and extracts frames', () => {
    expect(makeTestPatternClip(clip, 5, 24)).toBe('ffmpeg');
    expect(isMockPlaceholder(clip)).toBe(false);
    const p = probeClip(clip);
    expect(p.widthPx).toBe(1248); expect(p.heightPx).toBe(704); expect(p.fps).toBeCloseTo(24, 3); expect(p.frameCount).toBeGreaterThanOrEqual(120);
    const ts = firstFrameTimestamps(clip, 3)!;
    expect(ts).toHaveLength(3);
    expect(ts[0]).toBeCloseTo(0, 4); expect(ts[1]).toBeCloseTo(1 / 24, 3); expect(ts[2]).toBeCloseTo(2 / 24, 3);
    extractFrame(clip, 1, join(dir, 'f1.png'));
    extractFrame(clip, 60, join(dir, 's.png'), 768);
    expect(statSync(join(dir, 'f1.png')).size).toBeGreaterThan(1000);
    extractAndCropFrame(clip, 0.5, join(dir, 'crop.png'));
    expect(existsSync(join(dir, 'crop.png'))).toBe(true);
  });
  it('an undecodable file is a probe error, not a tool-unavailable error', () => {
    let err: unknown;
    try { probeClip(join(dir, 'bad.mp4')); } catch (e) { err = e; }
    expect(err).toBeDefined();
    expect(err).not.toBeInstanceOf(ToolUnavailableError);
  });
});

describe('tool unavailable is distinguished from an undecodable clip', () => {
  it('a missing binary raises ToolUnavailableError', () => {
    const prev = process.env['PONR_FFPROBE'];
    process.env['PONR_FFPROBE'] = join(tmpdir(), 'definitely-not-a-binary-xyz');
    try {
      const f = join(mkdtempSync(join(tmpdir(), 'ponr-tu-')), 'x.mp4');
      writeFileSync(f, 'x');
      expect(() => probeClip(f)).toThrow(ToolUnavailableError);
    } finally {
      if (prev === undefined) delete process.env['PONR_FFPROBE']; else process.env['PONR_FFPROBE'] = prev;
    }
  });
});
