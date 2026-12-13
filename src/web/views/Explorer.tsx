import { useState, type JSX } from 'react';
import { Badge, Mono, PageHead, Panel, Status, short, toneFor } from '../atoms/atoms';
import { KeyValues } from '../molecules/molecules';
import { api, type RunRef } from '../lib/api';
import { useAsync } from '../lib/useAsync';

/** Unblinded: shows condition, caption, reference. Do not use before review labels are saved. */
export function ExplorerView({ run }: { run: RunRef }): JSX.Element {
  const led = useAsync(() => api.ledger(run), [run.mode, run.runId]);
  const [sel, setSel] = useState<string | null>(null);
  const det = useAsync(() => (sel ? api.trial(run, sel) : Promise.resolve(null)), [run.mode, run.runId, sel]);
  if (led.state === 'loading') return <Status kind="loading">Loading…</Status>;
  if (led.state === 'error') return <Status kind="error">{led.error}</Status>;
  return (
    <>
      <PageHead title="Evidence explorer" sub="Every slot, attempt and record behind a result." right={<Badge tone="warn">shows the reference — finish reviews first</Badge>} />
      {led.data.length === 0 ? <Status kind="empty">No ledger rows yet.</Status> : (
        <div className="scroll"><table><caption>All planned slots</caption>
          <thead><tr><th scope="col">Trial</th><th scope="col">Batch</th><th scope="col">Condition</th><th scope="col">Angle</th><th scope="col">Reference</th><th scope="col">Observed</th><th scope="col">Verdict</th><th scope="col">Provenance</th></tr></thead>
          <tbody>{led.data.map((r) => (
            <tr key={r.trialId} className={sel === r.trialId ? 'sel' : ''}><th scope="row"><button type="button" className="link" onClick={() => setSel(r.trialId)}><Mono>{r.trialId}</Mono></button></th>
              <td>{r.batchId}</td><td>{r.condition}</td><td>{r.angleId}</td><td>{r.reference}</td><td>{r.observed}</td><td><Badge tone={toneFor(r.verdict)}>{r.verdict}</Badge></td><td>{r.sourceMode ?? '—'}{r.provenanceFlags.length ? ` · ${r.provenanceFlags.join(', ')}` : ''}</td></tr>))}</tbody></table></div>
      )}
      {sel && det.state === 'ready' && det.data ? (
        <Panel title={`Trial ${sel}`} id="detail">
          {det.data.result ? <KeyValues rows={[['Verdict', `${det.data.result.verdict}: ${det.data.result.verdictReason}`], ['Validity', `${det.data.result.validity} ${det.data.result.validityReasons.join('; ')}`], ['Start state', det.data.result.startState], ['Excluded', det.data.result.excludedReason ?? 'no']]} /> : <p className="muted">No result row.</p>}
          <h3>Caption (as transmitted)</h3>
          <pre className="code" tabIndex={0}>{JSON.stringify(det.data.caption, null, 2)}</pre>
          <h3>Attempts</h3>
          {det.data.attempts.map((x) => (
            <div className="card" key={x.attempt.attemptNumber}>
              <p><Badge tone={toneFor(x.attempt.status)}>#{x.attempt.attemptNumber} {x.attempt.status}</Badge> {x.attempt.sourceMode} · clip <Mono>{short(x.attempt.clipSha256)}</Mono>{x.attempt.errorCode ? ` · ${x.attempt.errorCode}` : ''}</p>
              <details><summary>Start-state record</summary><pre className="code" tabIndex={0}>{JSON.stringify(x.startState, null, 2)}</pre></details>
              <details><summary>Human review</summary><pre className="code" tabIndex={0}>{JSON.stringify(x.review, null, 2)}</pre></details>
            </div>))}
        </Panel>
      ) : null}
      {det.state === 'error' ? <Status kind="error">{det.error}</Status> : null}
    </>
  );
}
