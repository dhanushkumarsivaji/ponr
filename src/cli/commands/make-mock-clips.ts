import { join, resolve } from 'node:path';
import { makeTestPatternClip } from '../../core/media';
import { num, out, parse, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { out: { type: 'string' }, count: { type: 'string' } });
  const dir = resolve(str(values['out'], 'out'));
  const n = values['count'] ? num(values['count'], 'count') : 1;
  for (let i = 1; i <= n; i++) out(`${makeTestPatternClip(join(dir, `mock_${i}.mp4`))}: ${join(dir, `mock_${i}.mp4`)} (SYNTHETIC)`);
}
