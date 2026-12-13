import { LINT_TERMS } from './templates';

/** Case-insensitive lint (Appendix C.4). Returns matched terms; also flags "<number> deg". */
export function lintText(text: string): string[] {
  const t = text.toLowerCase();
  const hits = LINT_TERMS.filter((term) => t.includes(term));
  if (/\d\s*deg/.test(t)) hits.push('<number>deg');
  return hits;
}

export function collectStrings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => collectStrings(x, out));
  else if (v !== null && typeof v === 'object') Object.values(v as Record<string, unknown>).forEach((x) => collectStrings(x, out));
  return out;
}

export function lintBaseScene(scene: unknown): string[] {
  return collectStrings(scene).flatMap((s) => lintText(s)).filter((v, i, a) => a.indexOf(v) === i);
}
