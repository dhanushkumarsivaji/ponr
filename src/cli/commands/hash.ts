import { sha256File } from '../../core/hash';
import { out } from '../util';
export async function run(args: string[]): Promise<void> {
  if (args.length !== 1) throw new Error('usage: hash <file>');
  out(`${sha256File(args[0]!)}  ${args[0]}`);
}
