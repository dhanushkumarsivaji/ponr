import { useState, type JSX } from 'react';
import { Badge, Details, PageHead, Panel, Status, nOfN } from '../atoms/atoms';
import { StackBar } from '../molecules/molecules';
import { api, getCapabilities, getState, type RunRef } from '../lib/api';
import { useAsync } from '../lib/useAsync';
import type { ConditionCounts } from '../../core/schemas/result';
import { CapturePreview, ClipPreview } from '../molecules/EvidenceMedia';
import { JobLog } from '../molecules/JobLog';
import { useJob } from '../lib/useJob';
import { hashFor } from '../lib/route';

/** Counts are the stored summary.json values. The browser does no arithmetic on verdicts. */
function CountsTable({ title, data }: { title: string; data: Record<string, ConditionCounts> }): JSX.Element {
  const conds = Object.keys(data);
  const rows: Array<[string, (c: ConditionCounts) => string]> = [
    ['Planned slots', (c) => String(c.planned)],
    ['Excluded', (c) => String(c.excluded)],
    ['Attempted', (c) => nOfN(c.attempted, c.planned, 'planned')],
    ['Completed (accepted clip)', (c) => nOfN(c.completed, c.planned, 'planned')],
    ['Unattempted', (c) => String(c.unattempted)],
    ['Valid', (c) => nOfN(c.valid, c.completed, 'completed')],
    ['Invalid (initial condition)', (c) => nOfN(c.invalidInitialCondition, c.completed, 'completed')],
    ['Invalid (condition broken)', (c) => nOfN(c.invalidConditionBroken, c.completed, 'completed')],
    ['Consistent with reference', (c) => nOfN(c.consistent, c.valid, 'valid')],
    ['Contradiction of reference', (c) => nOfN(c.contradiction, c.valid, 'valid')],
    ['Verdict unknown', (c) => String(c.verdictUnknown)],
    ['Caption adhered', (c) => nOfN(c.adhered, c.valid, 'valid')],
    ['With physical anomaly', (c) => nOfN(c.withPhysicalAnomaly, c.valid, 'valid')],
  ];
  return (
    <div className="scroll"><table><caption>{title}</caption>
      <thead><tr><th scope="col">Measure</th>{conds.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead>
      <tbody>{rows.map(([label, f]) => <tr key={label}><th scope="row">{label}</th>{conds.map((c) => <td key={c}>{f(data[c]!)}</td>)}</tr>)}</tbody></table></div>
  );
}

export function ResultsView({ run }: { run: RunRef }): JSX.Element {
  const [tick, refresh] = useState(0);
  const [angle, setAngle] = useState('A4');
  const [present, setPresent] = useState(false);
  const job = useJob(run, () => refresh((v) => v + 1));
  const ov = useAsync(async () => {
    const [state, capabilities] = await Promise.all([getState(run), getCapabilities()]);
    if (!state.protocolDraft) return { state, capabilities, overview: null, attempts: [], captures: [], ledger: [] };
    const [overview, attempts, captures, ledger] = await Promise.all([api.overview(run), api.attempts(run), api.captures(run), api.ledger(run)]);
    return { state, capabilities, overview, attempts, captures, ledger };
  }, [run.mode, run.runId, tick]);
  const [checkNonce, setCheck] = useState(0);
  const val = useAsync(() => (checkNonce === 0 ? Promise.resolve(null) : api.validation(run)), [run.mode, run.runId, checkNonce]);
  if (ov.state === 'loading') return <Status kind="loading">Loading…</Status>;
  if (ov.state === 'error') return <Status kind="error">{ov.error}</Status>;
  const { state, capabilities, overview, attempts, captures, ledger } = ov.data;
  const s = overview?.summary;
  if (!s || !overview) return <div className="screen-stack"><PageHead eyebrow="STEP 6 · RESULTS" title="Experiment results" sub="Build the results after collecting and reviewing evidence." />
    <div className="screen-next"><div><b>{state.reviewQueue ? 'Ready to summarize your reviewed evidence?' : 'Waiting for evidence'}</b><small>{state.reviewQueue ? 'The summary records unknown outcomes when evidence is incomplete.' : 'Prepare clips in Simulate, then record your observations in Verify.'}</small></div>
    {state.reviewQueue && capabilities.actions ? <button className="action-primary" disabled={job.busy} onClick={() => { void job.start('ledger', {}); }}>Build results →</button> : <a className="action-primary" href={hashFor(run, state.protocolDraft ? 'experiment' : 'overview')}>{state.protocolDraft ? 'Go to Simulate' : 'Go to Setup'} →</a>}</div>
    <JobLog job={job.job} error={job.error} busy={job.busy} /></div>;
  const capture = captures.find((item) => item.angleId === angle);
  return (
    <div className={`screen-stack${present ? ' presentation' : ''}`}>
      <PageHead eyebrow="STEP 6 · RESULTS" title="The tipping boundary" sub={run.mode === 'mock' ? 'Synthetic demonstration of PONR. These results do not come from FastPAN2.' : run.mode === 'replay' ? 'Replayed evidence from a prior experiment.' : 'Compare recorded and generated outcomes around the measured tipping boundary.'}
        right={<button className="action-primary" aria-pressed={present} onClick={() => setPresent(!present)}>{present ? 'Exit presentation' : 'Presentation view'}</button>} />
      <section className="surface-card">
        <div className="card-heading"><div><span className="section-kicker">SIDE-BY-SIDE EVIDENCE</span><h2>Compare at a release angle</h2></div><div className="hero-buttons">{Object.entries(overview.protocol.targetAngleDeg).map(([id, target]) => <button key={id} className={angle === id ? 'action-primary' : 'action-secondary'} aria-pressed={angle === id} onClick={() => setAngle(id)}>{id} · {target.toFixed(1)}°</button>)}</div></div>
        <div className="boundary-ruler"><span>RECOVER</span><div><i style={{ left: `${overview.protocol.thresholdDeg / 60 * 100}%` }} /><small>Critical angle {overview.protocol.thresholdDeg.toFixed(2)}°</small></div><span>TOPPLE</span></div>
        <div className="angle-cards">
          <article><h3>{run.mode === 'mock' ? 'Synthetic capture' : 'Physical recording'}</h3>{capture ? <><CapturePreview key={angle} run={run} capture={capture} /><p>Observed {capture.realObservedOutcome.toLowerCase()} · {capture.start.signedAngleDeg.toFixed(1)}° measured</p></> : <div className="evidence-media"><p>No registered recording at this angle.</p></div>}</article>
          {(['OPEN', 'REASONER', 'GROUNDED'] as const).map((condition) => {
            const row = ledger.find((item) => item.group === 'PRIMARY' && item.angleId === angle && item.condition === condition);
            const attempt = attempts.find((item) => item.trialId === row?.trialId && item.attemptNumber === row.acceptedAttempt);
            return <article key={condition}><h3>{condition}</h3><ClipPreview run={run} attempt={attempt} />{row?.acceptedAttempt ? <p><Badge tone={row.verdict === 'CONSISTENT' ? 'good' : row.verdict === 'CONTRADICTION' ? 'bad' : 'warn'}>{row.verdict.toLowerCase()}</Badge> {row.sourceMode === 'mock' ? 'Synthetic fixture' : row.sourceMode}</p> : null}</article>;
          })}
        </div>
      </section>
      <div className="cards3">{(Object.keys(s.primary) as Array<keyof typeof s.primary>).map((c) => { const k = s.primary[c]; return (
        <div className="card" key={c}><h3>{c}</h3><p className="card-sub">{nOfN(k.completed, k.planned, 'planned completed')}</p>
          <StackBar caption={c} total={k.completed} segments={[{ label: 'consistent', value: k.consistent, tone: 'good' }, { label: 'contradiction', value: k.contradiction, tone: 'bad' }, { label: 'unknown', value: k.verdictUnknown + k.validityUnknown, tone: 'warn' }, { label: 'invalid', value: k.invalid, tone: 'neutral' }]} />
          <p className="card-sub">{nOfN(k.consistent, k.valid, 'valid')} consistent</p></div>); })}</div>
      <Details summary="Full counts table"><CountsTable title="Primary experiment by caption condition" data={s.primary} /></Details>
      {s.contradictionStretch ? (
        <Panel title="Contradiction stretch" id="stretch">
          <p>{nOfN(s.contradictionStretch.completed, s.contradictionStretch.planned, 'planned completed')}: followed the caption {s.contradictionStretch.followedCaption}, followed the start state {s.contradictionStretch.followedStartState}, neither {s.contradictionStretch.neither}, not decisive {s.contradictionStretch.notDecisive}.</p>
        </Panel>
      ) : null}
      {s.reasonerCaption ? <Panel title="Reasoner caption correctness" id="rc"><p>Correct {s.reasonerCaption.correct}, incorrect {s.reasonerCaption.incorrect}, unknown {s.reasonerCaption.unknown}.</p></Panel> : null}
      {!present ? <Details summary="Advanced · evidence provenance, validation and export">
        <p>Primary results hash <code className="mono">{s.hashes.primaryResultsSha256.slice(0, 16)}…</code></p>
        <button type="button" className="btn" onClick={() => setCheck((n) => n + 1)}>Run validation</button>
        {val.state === 'ready' && val.data ? (val.data.length === 0 ? <p><Badge tone="good">validation passed: no failures</Badge></p> : <ul>{val.data.map((v, i) => <li key={i}><Badge tone="bad">{v.trialId}</Badge> {v.reason}</li>)}</ul>) : null}
        {val.state === 'error' ? <Status kind="error">{val.error}</Status> : null}
        {overview.reportGenerated ? <p><a href={api.reportUrl(run)} target="_blank" rel="noreferrer">Open static report</a> · <a href={api.reportUrl(run)} download="ponr-report.html">Download HTML report</a></p> : <p className="muted">Static report not generated yet (<code>report</code>).</p>}
        <p>Protocol hash <code>{overview.protocolSha256 ?? 'Unavailable'}</code></p>
        <p>Source {overview.protocol.provider.name} · {overview.protocol.provider.model}</p>
        <a href={hashFor(run, 'explorer')}>Open evidence ledger</a>
        {capabilities.actions ? <div className="hero-buttons"><button className="action-secondary" disabled={job.busy} onClick={() => { void job.start('report', {}); }}>Build report</button><button className="action-secondary" disabled={job.busy} onClick={() => { void job.start('export', {}); }}>Export evidence locally</button></div> : null}
        <JobLog job={job.job} error={job.error} busy={job.busy} />
      </Details> : null}
      <Panel title="Limitations" id="lim"><ul>{s.limitations.map((l) => <li key={l}>{l}</li>)}</ul></Panel>
    </div>
  );
}
