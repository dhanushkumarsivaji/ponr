import { addReview, importReviews, reviewNext } from '../../eval/review';
import { openFromFlags, optStr, out, parse, RUN_OPTS, str } from '../util';
export async function run(args: string[]): Promise<void> {
  const [sub, ...rest] = args;
  const { values, positionals } = parse(rest, { ...RUN_OPTS, alias: { type: 'string' }, observed: { type: 'string' }, 'evidence-sufficient': { type: 'string' }, 'condition-flags': { type: 'string' }, anomalies: { type: 'string' }, 'evidence-frames': { type: 'string' }, reviewer: { type: 'string' }, 'unknown-reason': { type: 'string' }, note: { type: 'string' }, 'knew-setup': { type: 'string' } });
  const r = openFromFlags(values);
  const list = (v: unknown): string[] => (optStr(v) ? str(v, 'x').split(',').map((s) => s.trim()).filter(Boolean) : []);
  if (sub === 'next') {
    const n = reviewNext(r);
    if (!n) return void out('review queue is empty: nothing left to review');
    out(`alias ${n.alias}\nfiles: ${n.files[0]} (clip.*, early_*.png, strip_*.png)\n${n.help}`);
  } else if (sub === 'add') {
    const ev = str(values['evidence-sufficient'], 'evidence-sufficient');
    if (ev !== 'yes' && ev !== 'no') throw new Error('--evidence-sufficient yes|no');
    const rec = addReview(r, { alias: str(values['alias'], 'alias'), observed: str(values['observed'], 'observed'), evidenceSufficient: ev === 'yes', reviewer: str(values['reviewer'], 'reviewer'), reviewerKnewSetup: values['knew-setup'] !== 'no', conditionFlags: list(values['condition-flags']), anomalies: list(values['anomalies']), evidenceFrames: list(values['evidence-frames']).map(Number), ...(optStr(values['unknown-reason']) ? { unknownReason: str(values['unknown-reason'], 'x') } : {}), ...(optStr(values['note']) ? { note: str(values['note'], 'x') } : {}) });
    out(`review v${rec.version} saved (reference-label withheld; reviewer prior knowledge recorded: ${rec.reviewerHadPriorKnowledgeOfSetup})`);
  } else if (sub === 'import') {
    out(`imported ${importReviews(r, positionals[0] ?? str(values['alias'], 'file'), optStr(values['reviewer']))} review(s)`);
  } else throw new Error('usage: review next|add|import');
}
