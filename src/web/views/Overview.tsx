import { useState, type JSX } from 'react';
import { Badge, Details, PageHead, Status } from '../atoms/atoms';
import { api, getCapabilities, getState, type RunRef } from '../lib/api';
import { hashFor } from '../lib/route';
import { useAsync } from '../lib/useAsync';
import { useJob } from '../lib/useJob';
import { JobLog } from '../molecules/JobLog';

export function OverviewView({ run }: { run: RunRef }): JSX.Element {
  const [tick, setTick] = useState(0);
  const state = useAsync(async () => {
    const [state, environment, capabilities] = await Promise.all([getState(run), api.readiness(), getCapabilities()]);
    const overview = state.protocolDraft ? await api.overview(run) : null;
    return [state, environment, capabilities, overview] as const;
  }, [run.mode, run.runId, tick]);
  const job = useJob(run, () => setTick((x) => x + 1));
  const [delta, setDelta] = useState(5);
  const [duration, setDuration] = useState(5);
  if (state.state === 'loading') return <Status kind="loading">Preparing your workspace…</Status>;
  if (state.state === 'error') return <Status kind="error">Your experiment setup isn’t available yet.</Status>;
  const [s, env, capabilities, overview] = state.data;
  const box = overview?.protocol.box ?? env.box;
  const live = run.mode === 'live';
  return <div className="screen-stack">
    <PageHead eyebrow="STEP 1 · SETUP" title="Set up your experiment" sub="Choose the question and confirm the environment before planning any model runs." right={<Badge tone={live ? 'warn' : 'good'}>{live ? 'REAL EXPERIMENT' : 'SYNTHETIC DEMO'}</Badge>} />
    <div className="setup-banner"><div className="setup-emblem">{live ? '◉' : '✳'}</div><div><h2>{live ? 'Evidence from your physical setup' : 'A complete synthetic walkthrough'}</h2><p>{live ? 'Real experiments require recorded captures, measured angles and a configured provider. Starting setup does not authorize or submit any provider work.' : 'This demo uses synthetic data and the existing mock provider. It is safe to explore and is clearly marked as synthetic throughout.'}</p></div><div className="banner-status"><span className={`mode-dot mode-${run.mode}`} />{run.runId}</div></div>
    <div className="setup-grid">
      <section className="surface-card"><div className="card-heading"><div><span className="section-kicker">ENVIRONMENT CHECK</span><h2>What this run needs</h2></div><span className={`status-lozenge ${s.protocolDraft ? 'ok' : 'pending'}`}>{s.protocolDraft ? 'Design initialized' : 'Ready to configure'}</span></div>
        <div className="readiness-rows">
          <Readiness title="Run mode" detail={live ? 'Real artifacts · provider generation guarded' : 'Synthetic artifacts · no provider calls'} ok={!live} />
          <Readiness title="Provider notes" detail={env.providerNotesVerified ? 'Verified local provider notes found' : 'Notes need verification before live generation'} ok={env.providerNotesVerified} />
          <Readiness title="Video generation" detail={live ? env.reactorConfigured ? 'Provider key is present on server' : 'Reactor key is not configured' : 'Mock provider is ready'} ok={!live || env.reactorConfigured} />
          <Readiness title="Reasoning captions" detail={live ? env.llmConfigured && env.budgetAvailable ? 'Model, key and budget file are configured' : 'Model configuration or budget file is missing' : env.budgetAvailable ? 'Demo has a local reasoning budget' : 'Local reasoning budget file is missing'} ok={!live ? env.budgetAvailable : env.llmConfigured && env.budgetAvailable} />
        </div>
        {live ? <div className="callout callout-warn"><b>Live safeguards stay explicit.</b> This page will not approve paid calls, freeze a design, or authorize clip generation for you.</div> : null}
      </section>
      <section className="surface-card box-config"><div className="card-heading"><div><span className="section-kicker">PHYSICAL SYSTEM</span><h2>Test object</h2></div><a href={hashFor(run, 'physics')}>Open measurement →</a></div>
        {box ? <div className="box-visual-summary"><div className="mini-box-shape"/><div className="box-measures"><b>{s.protocolDraft ? `${s.thresholdDeg?.toFixed(2)}°` : `${box.widthCm} × ${box.heightCm} cm`}</b><span>{s.protocolDraft ? 'calculated tipping angle' : `${box.widthCm} × ${box.heightCm} cm · configured dimensions`}</span></div></div> : <div className="callout callout-warn">Box configuration is missing or invalid.</div>}
        <div className="assumption-tags"><span>Rigid body</span><span>Fixed pivot</span><span>Level surface</span><span>Rest at release</span></div><p className="microcopy">{box ? `${box.measurementMethod}${box.massNote ? ` · ${box.massNote}` : ''}${env.boxSynthetic ? ' · SYNTHETIC example configuration' : ''}` : 'Provide a valid experiment box configuration before initializing the design.'} These are experiment assumptions, not capture measurements.</p>
      </section>
    </div>
    <section className="surface-card setup-action"><div><span className="section-kicker">PLAN THE STUDY</span><h2>{s.protocolDraft ? 'Experiment design is initialized' : 'Initialize an experiment design'}</h2><p>{s.protocolDraft ? 'The design records the object, tipping threshold, clip length and four target angles.' : 'Choose how close the test angles should be around the calculated tipping boundary.'}</p></div>
      {s.protocolDraft ? <div className="setup-next"><div className="step-check">✓</div><div><b>Design ready</b><small>{s.protocolFrozen ? 'Design is frozen and ready for the next step.' : 'Review the four target angles before freezing the design.'}</small></div><a className="action-primary" href={hashFor(run, 'physics')}>Continue to Measure →</a></div> : <div className="setup-form"><label className="input-label">Angle spacing around tipping point<input type="number" min="3" step="0.5" value={delta} onChange={(e) => setDelta(Number(e.target.value))} /><small>Degrees · minimum 3°</small></label><label className="input-label">Simulation clip duration<input type="number" min="5" max="20" value={duration} onChange={(e) => setDuration(Number(e.target.value))} /><small>Seconds · 5 to 20</small></label><button type="button" className="action-primary" disabled={job.busy || !capabilities.actions || !box || (live && env.boxSynthetic) || s.protocolFrozen || delta < 3 || duration < 5 || duration > 20} onClick={() => { void job.start('protocol.init', { delta, duration }); }}>{job.busy ? 'Initializing…' : 'Initialize design →'}</button></div>}
      <JobLog job={job.job} error={job.error} busy={job.busy} />
    </section>
    {!s.protocolDraft && !box ? <div className="callout callout-warn">To initialize a real design, record your box dimensions in <code>experiment/box.json</code> and verify the provider facts. The repository’s capture protocol describes the required fields. To explore without this setup, create a synthetic demo from Home.</div> : null}
    <Details summary="Advanced setup details"><p>Run mode: <code>{run.mode}</code> · Run ID: <code>{run.runId}</code> · A real run uses configured box, provider and environment files. Protocol freeze and authorization remain separate, human-approved operations.</p></Details>
  </div>;
}

function Readiness({ title, detail, ok }: { title: string; detail: string; ok: boolean }): JSX.Element { return <div className="readiness-row"><span className={`readiness-mark ${ok ? 'yes' : 'no'}`}>{ok ? '✓' : '!'}</span><div><b>{title}</b><small>{detail}</small></div><span className={`readiness-state ${ok ? 'yes' : 'no'}`}>{ok ? 'Ready' : 'Needs setup'}</span></div>; }
