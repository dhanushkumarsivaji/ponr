import { useState, type JSX } from 'react';
import { Badge, Details, PageHead, Status } from '../atoms/atoms';
import { api, getCapabilities, getState, type RunRef } from '../lib/api';
import { hashFor } from '../lib/route';
import { useAsync } from '../lib/useAsync';
import { useJob } from '../lib/useJob';
import { ClipPreview } from '../molecules/EvidenceMedia';
import { JobLog } from '../molecules/JobLog';
import { GuidedView } from './Guided';

const ANGLES = ['A1', 'A2', 'A3', 'A4'];
const CONDITIONS = ['OPEN', 'REASONER', 'GROUNDED', 'CONTRADICTORY'];

export function ExperimentView({ run }: { run: RunRef }): JSX.Element {
  const [angle, selectAngle] = useState('A4');
  const [tick, refresh] = useState(0);
  const data = useAsync(async () => {
    const state = await getState(run);
    return { state, actions: (await getCapabilities()).actions,
      overview: state.protocolDraft ? await api.overview(run) : null,
      attempts: state.protocolDraft ? await api.attempts(run) : [] };
  }, [run.mode, run.runId, tick], true);
  const job = useJob(run, () => refresh((v) => v + 1));
  if (data.state === 'loading') return <Status kind="loading">Loading clip workspace…</Status>;
  if (data.state === 'error') return <Status kind="error">{data.error}</Status>;
  const { state, actions, overview, attempts } = data.data;
  const accepted = new Map(attempts.filter((a) => a.accepted).map((a) => [a.trialId, a]));
  const slots = overview?.protocol.slots ?? [];
  const failed = attempts.filter((a) => ['FAILED', 'TIMED_OUT', 'CANCELLED'].includes(a.status)).length;
  const batches = state.batches.filter((b) => b.batchId !== 'B4');
  return <div className="screen-stack">
    <PageHead eyebrow="STEP 4 · SIMULATE" title="Generate and inspect clips" sub="Compare progress across test angles and caption strategies. Each generation batch needs an approved plan." right={run.mode === 'mock' ? <Badge tone="info">Synthetic clips</Badge> : undefined} />
    {!overview ? <div className="screen-next"><b>Initialize a design to see your experiment matrix.</b><a className="action-primary" href={hashFor(run, 'overview')}>Go to Setup →</a></div> : <>
      <section className="stats">{[['Planned trials', slots.length], ['Trials attempted', new Set(attempts.filter((a) => a.status !== 'PLANNED').map((a) => a.trialId)).size], ['Accepted clips', accepted.size], ['Failed attempts', failed]].map(([label, count]) => <div className="stat" key={label}><span className="stat-label">{label}</span><div className="stat-value">{count}</div></div>)}</section>
      <section className="surface-card"><div className="card-heading"><h2>Experiment matrix</h2><span className="muted">Select an angle to compare clips</span></div>
        <div className="scroll"><table><thead><tr><th scope="col">Caption strategy</th>{ANGLES.map((id) => <th scope="col" key={id}><button className={angle === id ? 'action-primary' : 'action-secondary'} aria-pressed={angle === id} onClick={() => selectAngle(id)}>{id} · {overview.protocol.targetAngleDeg[id]?.toFixed(1)}°</button></th>)}</tr></thead>
        <tbody>{CONDITIONS.map((condition) => <tr key={condition}><th scope="row">{condition}</th>{ANGLES.map((id) => {
          const slot = slots.find((s) => s.condition === condition && s.angleId === id);
          const last = attempts.filter((a) => a.trialId === slot?.trialId).at(-1);
          return <td key={id}><Badge tone={slot && accepted.has(slot.trialId) ? 'good' : last ? 'warn' : 'neutral'}>{slot ? accepted.has(slot.trialId) ? 'Clip ready' : last ? last.status.replaceAll('_', ' ').toLowerCase() : 'Planned' : '—'}</Badge></td>;
        })}</tr>)}</tbody></table></div>
      </section>
      <section className="surface-card"><div className="card-heading"><h2>Generation progress</h2></div><div className="angle-cards">{batches.map((batch, i) => <article className="angle-card" key={batch.batchId}><b>{['First clip', 'Open and grounded grid', 'Reasoner captions', 'Contradiction stretch'][i] ?? 'Seed repeats'}</b><progress aria-label="Accepted clips" value={batch.accepted} max={batch.planned - batch.excluded || 1} /><div>{batch.accepted} of {batch.planned - batch.excluded} accepted</div><small>{batch.authorized ? 'Authorized' : batch.frozen ? 'Needs authorization' : 'Design not frozen'}</small></article>)}</div></section>
      <div className="screen-next"><div><b>{accepted.size ? 'Review the accepted clips' : 'Prepare generation'}</b><small>{accepted.size ? 'Prepare frames to add new clips to the review queue.' : 'Use the controls below to lock the plan and record approvals.'}</small></div>
        {accepted.size ? <><button className="action-primary" disabled={!actions || job.busy} onClick={() => { void (async () => { if (await job.start('frames', {})) window.location.hash = hashFor(run, 'review'); })(); }}>Prepare and open review →</button>{state.reviewQueue ? <a className="action-secondary" href={hashFor(run, 'review')}>Open existing queue</a> : null}</> : <a className="action-secondary" href={hashFor(run, 'run')}>Review caption plan</a>}
      </div>
      <JobLog job={job.job} error={job.error} busy={job.busy} />
    </>}
    <GuidedView run={run} simulation onChange={() => refresh((v) => v + 1)} />
    {overview ? <><section className="surface-card"><h2>Clip previews · {angle}</h2><div className="angle-cards">{CONDITIONS.map((condition) => <article key={condition}><h3>{condition}</h3><ClipPreview run={run} attempt={accepted.get(slots.find((slot) => slot.angleId === angle && slot.condition === condition)?.trialId ?? '')} /></article>)}</div></section>
    <Details summary="Advanced · authorization and attempt log"><pre className="code">{JSON.stringify({ authorizations: overview.authorizations, attempts }, null, 2)}</pre></Details></> : null}
  </div>;
}
