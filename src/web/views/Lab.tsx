import { useState, type JSX } from 'react';
import { Badge, PageHead, Panel, Status, toneFor } from '../atoms/atoms';
import { KeyValues } from '../molecules/molecules';
import { api, type RunRef } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import type { TrialResult } from '../../core/schemas/result';

const CONDS = ['OPEN', 'REASONER', 'GROUNDED'] as const;
const ANGLES = ['A1', 'A2', 'A3', 'A4'] as const;

function Tile({ r, on, pick }: { r: TrialResult | undefined; on: boolean; pick: (id: string) => void }): JSX.Element {
  if (!r) return <div className="tile tile-none">not planned</div>;
  const state = r.excludedReason ? 'excluded' : r.acceptedAttempt === null ? 'unattempted' : null;
  const tone = state ? 'neutral' : toneFor(r.verdict);
  return (
    <button type="button" className={`tile tile-${tone}${on ? ' tile-on' : ''}`} onClick={() => pick(r.trialId)} aria-pressed={on}>
      <span className="tile-v">{state ?? r.verdict}</span>
      <span className="tile-s">{state ? '—' : `saw ${r.observed}`}</span>
      <span className="tile-s">ref {r.reference}</span>
    </button>
  );
}

export function LabView({ run }: { run: RunRef }): JSX.Element {
  const led = useAsync(() => api.ledger(run), [run.mode, run.runId]);
  const [sel, setSel] = useState<string | null>(null);
  if (led.state === 'loading') return <Status kind="loading">Loading…</Status>;
  if (led.state === 'error') return <Status kind="error">{led.error}</Status>;
  const rows = led.data;
  if (rows.length === 0) return <Status kind="empty">No ledger yet. Run <code>compare</code> and <code>ledger</code> for this run.</Status>;
  const primary = rows.filter((r) => r.group === 'PRIMARY' && r.batchId !== 'B4');
  const find = (c: string, a: string): TrialResult | undefined => primary.find((r) => r.condition === c && r.angleId === a);
  const r = rows.find((x) => x.trialId === sel);
  return (
    <>
      <PageHead title="Comparison lab" sub="Condition against start angle. Each tile shows the verdict against the physics reference, from the ledger; click one for detail." right={<span className="legend-inline"><Badge tone="good">consistent</Badge> <Badge tone="bad">contradiction</Badge> <Badge tone="warn">unknown</Badge></span>} />
      <div className="matrix" role="group" aria-label="Condition by angle">
        <div className="mx-corner" />
        {ANGLES.map((a) => <div key={a} className="mx-head">{a}</div>)}
        {CONDS.map((c) => (
          <div className="mx-row" key={c}><div className="mx-label">{c}</div>
            {ANGLES.map((a) => <Tile key={a} r={find(c, a)} on={sel === find(c, a)?.trialId} pick={setSel} />)}</div>))}
      </div>
      <Panel title={r ? `${r.condition} at ${r.angleId}` : 'Detail'} id="detail">
        {r ? <KeyValues rows={[['Physics reference', r.reference], ['Caption states', r.captionStatedOutcome], ['Observed', r.observed], ['Start state', r.startState], ['Validity', `${r.validity}${r.validityClass !== 'NONE' ? ` (${r.validityClass})` : ''}`], ['Verdict', `${r.verdict} — ${r.verdictReason}`], ['Caption adherence', r.captionAdherence]]} />
          : <p className="muted">Select a tile to compare what the caption said, what the clip showed, and what physics expects.</p>}
      </Panel>
    </>
  );
}
