// Secret detection and redaction. Used by the scanner, attempt storage and export.
const PATTERNS: Array<{ name: string; re: RegExp }> = [
  { name: 'REACTOR_KEY', re: /\brk_[A-Za-z0-9_-]{8,}/g },
  { name: 'SK_KEY', re: /\bsk-[A-Za-z0-9_-]{16,}/g },
  { name: 'BEARER_TOKEN', re: /\bBearer\s+[A-Za-z0-9._~+/=-]{12,}/gi },
  { name: 'JWT', re: /\beyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}/g },
  { name: 'SIGNED_URL_QUERY', re: /https?:\/\/[^\s"'<>]+\?[^\s"'<>]*(?:Signature|X-Amz-|sig=|token=|Expires=|se=)[^\s"'<>]*/gi },
  { name: 'PRIVATE_KEY', re: /-----BEGIN [A-Z ]*PRIVATE KEY-----/g },
];

export interface SecretFinding { name: string; index: number; sample: string }

export function findSecrets(text: string): SecretFinding[] {
  const out: SecretFinding[] = [];
  for (const { name, re } of PATTERNS) {
    for (const m of text.matchAll(new RegExp(re.source, re.flags))) {
      out.push({ name, index: m.index ?? 0, sample: m[0].slice(0, 6) + '…' });
    }
  }
  return out;
}

export function redactString(text: string): string {
  let t = text;
  for (const { name, re } of PATTERNS) t = t.replace(new RegExp(re.source, re.flags), `[REDACTED:${name}]`);
  return t;
}

export function redactDeep<T>(v: T): T {
  if (typeof v === 'string') return redactString(v) as T;
  if (Array.isArray(v)) return v.map((x) => redactDeep(x)) as T;
  if (v !== null && typeof v === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) out[k] = redactDeep(x);
    return out as T;
  }
  return v;
}
