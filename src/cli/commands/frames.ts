import { framesCommand } from '../../eval/frames';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  const r = framesCommand(openFromFlags(values));
  out(`processed ${r.processed} accepted clip(s); review queue has ${r.queue} item(s) (opaque aliases)`);
}
