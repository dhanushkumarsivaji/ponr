import { mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { release, platform } from 'node:os';
import { join } from 'node:path';
import { binaryVersion } from '../../core/media';
import { artifactsRoot } from '../../core/runDir';
import { out, parse } from '../util';

export async function run(args: string[]): Promise<number> {
  const { values } = parse(args, { strict: { type: 'boolean' } });
  out(`os: ${platform()} ${release()}`);
  out(`shell: ${process.env['SHELL'] ?? process.env['ComSpec'] ?? 'unknown'}`);
  out(`node: ${process.version}`);
  const ff = binaryVersion('ffmpeg'), fp = binaryVersion('ffprobe');
  out(`ffmpeg: ${ff ?? 'MISSING (needed for real recordings and clips; set PONR_FFMPEG or install it)'}`);
  out(`ffprobe: ${fp ?? 'MISSING (needed for real clips; set PONR_FFPROBE or install it)'}`);
  let writable = true;
  try { const d = artifactsRoot(); mkdirSync(d, { recursive: true }); const f = join(d, '.doctor'); writeFileSync(f, 'x'); rmSync(f); } catch { writable = false; }
  out(`artifacts dir writable: ${writable}`);
  for (const n of ['REACTOR_API_KEY', 'LLM_API_KEY', 'LLM_MODEL_ID']) out(`env ${n}: ${process.env[n] ? 'set' : 'unset'}`); // names only, never values
  return values['strict'] && (!ff || !fp || !writable) ? 1 : 0;
}
