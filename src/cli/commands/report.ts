import { writeReport } from '../../core/report';
import { openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, RUN_OPTS);
  out(`report written: ${writeReport(openFromFlags(values))}`);
}
