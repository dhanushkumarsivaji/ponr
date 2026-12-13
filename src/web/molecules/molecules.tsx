import type { JSX } from 'react';
import { Badge, type Tone } from '../atoms/atoms';
import type { RunRef } from '../lib/api';

export const MODE_TEXT: Record<RunRef['mode'], string> = {
  live: 'Live run: real provider calls and real recordings. Check validation before quoting anything.',
  mock: 'SYNTHETIC demonstration data. Nothing here is a FastPAN2 result.',
  replay: 'Replay: re-analysis of stored records. Adds no new evidence.',
};

export function ModePill({ run }: { run: RunRef }): JSX.Element {
  return <span className={`mode-pill mode-pill-${run.mode}`}><span className="dot" aria-hidden="true" />{run.mode.toUpperCase()}</span>;
}

/** Slim strip, always visible while a run is open. */
export function ModeStrip({ run }: { run: RunRef }): JSX.Element {
  return <div className={`strip strip-${run.mode}`} role="status"><strong>{run.mode.toUpperCase()}</strong> · <code>{run.runId}</code> — {MODE_TEXT[run.mode]}</div>;
}

export function Stat({ label, value, hint, tone }: { label: string; value: string | number; hint?: string; tone?: Tone }): JSX.Element {
  return (
    <div className={`stat${tone ? ` stat-${tone}` : ''}`}>
      <div className="stat-label">{label}</div>
      <div className="stat-value">{value}</div>
      {hint ? <div className="stat-hint">{hint}</div> : null}
    </div>
  );
}

export function KeyValues({ rows }: { rows: Array<[string, string | number | JSX.Element]> }): JSX.Element {
  return <dl className="kv">{rows.map(([k, v]) => (<div key={k}><dt>{k}</dt><dd>{v}</dd></div>))}</dl>;
}

export function ProviderStatus({ verified }: { verified: boolean }): JSX.Element {
  return verified ? <Badge tone="good">provider notes verified</Badge> : <Badge tone="warn">provider notes unverified · live blocked</Badge>;
}

export type Segment = { label: string; value: number; tone: Tone };
/** Visual only: widths come from stored counts, no verdict is computed here. */
export function StackBar({ segments, total, caption }: { segments: Segment[]; total: number; caption: string }): JSX.Element {
  return (
    <div className="stackbar-wrap">
      <div className="stackbar" role="img" aria-label={`${caption}: ${segments.map((s) => `${s.value} ${s.label}`).join(', ')} of ${total}`}>
        {total === 0 ? <span className="seg seg-empty" style={{ width: '100%' }} /> : segments.filter((s) => s.value > 0).map((s) => <span key={s.label} className={`seg seg-${s.tone}`} style={{ width: `${(s.value / total) * 100}%` }} title={`${s.label}: ${s.value}`} />)}
      </div>
      <ul className="legend">{segments.map((s) => <li key={s.label}><span className={`swatch seg-${s.tone}`} aria-hidden="true" />{s.label} <b>{s.value}</b></li>)}</ul>
    </div>
  );
}

