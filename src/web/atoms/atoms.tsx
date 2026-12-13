import type { JSX, ReactNode } from 'react';

export type Tone = 'neutral' | 'good' | 'bad' | 'warn' | 'info';

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }): JSX.Element {
  return <span className={`badge badge-${tone}`}>{children}</span>;
}

export function Panel({ title, children, id, aside }: { title: string; children: ReactNode; id?: string; aside?: ReactNode }): JSX.Element {
  const hid = id ? `${id}-h` : undefined;
  return (
    <section className="panel" aria-labelledby={hid} {...(id ? { id } : {})}>
      <header className="panel-head"><h2 id={hid}>{title}</h2>{aside ? <div className="panel-aside">{aside}</div> : null}</header>
      {children}
    </section>
  );
}

export function PageHead({ title, sub, right, eyebrow }: { title: string; sub?: string; right?: ReactNode; eyebrow?: string }): JSX.Element {
  return (
    <div className="page-head">
      <div>{eyebrow ? <p className="eyebrow">{eyebrow}</p> : null}<h1>{title}</h1>{sub ? <p className="page-sub">{sub}</p> : null}</div>
      {right ? <div className="page-right">{right}</div> : null}
    </div>
  );
}

export function Status({ kind, children }: { kind: 'loading' | 'error' | 'empty'; children: ReactNode }): JSX.Element {
  if (kind === 'error') return <div className="status status-error" role="alert"><span>We couldn’t load this section. Check that the run is ready, then try again.</span><details><summary>Technical details</summary><pre>{children}</pre></details></div>;
  return <p className={`status status-${kind}`} role="status">{kind === 'loading' ? <span className="spinner" aria-hidden="true" /> : null}{children}</p>;
}

export function Mono({ children }: { children: ReactNode }): JSX.Element {
  return <code className="mono">{children}</code>;
}

export function Details({ summary, children }: { summary: string; children: ReactNode }): JSX.Element {
  return <details className="more"><summary>{summary}</summary><div className="more-body">{children}</div></details>;
}

export type IconName = 'home' | 'flask' | 'cube' | 'grid' | 'eye' | 'chart' | 'search' | 'ruler' | 'pen' | 'play' | 'check';
const PATHS: Record<IconName, string> = {
  home: 'M3 11l9-8 9 8v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z',
  flask: 'M9 3h6M10 3v6L4.5 19a1.5 1.5 0 0 0 1.3 2.2h12.4a1.5 1.5 0 0 0 1.3-2.2L14 9V3',
  cube: 'M12 2l9 5v10l-9 5-9-5V7zM12 12l9-5M12 12v10M12 12L3 7',
  grid: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  eye: 'M1 12s4-8 11-8 11 8 11 8-4 8-11 8S1 12 1 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  search: 'M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16zM21 21l-4.3-4.3',
  ruler: 'M3 17L17 3l4 4L7 21zM7 13l2 2M10 10l2 2M13 7l2 2',
  pen: 'M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z',
  play: 'M6 4l14 8-14 8z',
  check: 'M4 12l5 5L20 6',
};
export function Icon({ name }: { name: IconName }): JSX.Element {
  return <svg className="icon" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={PATHS[name]} /></svg>;
}

export const short = (sha: string | null | undefined): string => (sha ? `${sha.slice(0, 10)}…` : '—');
export const nOfN = (n: number, d: number, name: string): string => `${n} of ${d} ${name}`;

export function toneFor(v: string): Tone {
  if (['CONSISTENT', 'VALID', 'SUCCEEDED', 'PRESERVED', 'ADHERED'].includes(v)) return 'good';
  if (['CONTRADICTION', 'INVALID', 'FAILED', 'NOT_PRESERVED', 'NOT_ADHERED', 'TIMED_OUT', 'SUBMIT_AMBIGUOUS'].includes(v)) return 'bad';
  if (['UNKNOWN', 'UNCERTAIN', 'NOT_MEASURED', 'SUBMITTED', 'SUBMITTING'].includes(v)) return 'warn';
  return 'neutral';
}
