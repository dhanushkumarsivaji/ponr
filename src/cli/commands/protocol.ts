import { freezeProtocol, initProtocol } from '../../core/protocolOps';
import { names, num, openFromFlags, out, parse, RUN_OPTS } from '../util';
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  const { values } = parse(rest, { ...RUN_OPTS, delta: { type: 'string' }, duration: { type: 'string' }, by: { type: 'string' }, 'synthetic-exploratory': { type: 'boolean' } });
  const r = openFromFlags(values);
  if (sub === 'init') {
    const p = initProtocol(r, { syntheticExploratory: values['synthetic-exploratory'] === true, deltaDeg: num(values['delta'], 'delta'), durationSec: values['duration'] === undefined ? 5 : num(values['duration'], 'duration') });
    out(`draft protocol: threshold ${p.thresholdDeg.toFixed(3)} deg, ${p.slots.length} slots in ${p.batches.length} batches`);
  } else if (sub === 'freeze') {
    const f = freezeProtocol(r, names(values['by'], 'by'));
    out(`protocol frozen sha256 ${f.sha256}`);
    if (!f.reasonerPossible) out('NOTE: vendor/pan2/system_prompt.md absent: batch B2 (REASONER) will not be possible in this run');
  } else throw new Error('usage: protocol init|freeze');
}
