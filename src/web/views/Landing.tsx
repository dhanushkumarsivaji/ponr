import { useMemo, useState, type JSX } from 'react';
import { PhysicsBox } from '../organisms/PhysicsBox';
import { Status } from '../atoms/atoms';
import { api, getJob, postAction, type RunRef } from '../lib/api';
import { hashFor } from '../lib/route';
import { useAsync } from '../lib/useAsync';
import { JobLog } from '../molecules/JobLog';
import { useJob } from '../lib/useJob';

type Mode = 'mock' | 'live';
const FLOW = [['Measure', 'Capture the tipping boundary'], ['Reason', 'Compare four caption strategies'], ['Simulate', 'Generate controlled clips'], ['Verify', 'Review outcomes without labels']] as const;

export function Landing(): JSX.Element {
  const [tick, setTick] = useState(0);
  const runs = useAsync(() => api.runs(), [tick]);
  const readiness = useAsync(() => api.readiness(), []);
  const demoRuns = useAsync(async () => {
    const all = await api.runs();
    const mocked = all.filter((x) => x.mode === 'mock');
    const data = await Promise.all(mocked.map(async (r) => { try { return { run: r, overview: await api.overview(r) }; } catch { return null; } }));
    return data.filter((x): x is NonNullable<typeof x> => x !== null && x.overview.summary !== null);
  }, [tick]);
  const list = runs.state === 'ready' ? runs.data : [];
  const completedDemo = demoRuns.state === 'ready' ? demoRuns.data[0]?.run : undefined;
  const [mode, setMode] = useState<Mode>('mock');
  const [name, setName] = useState('');
  const [emptyDemo, setEmptyDemo] = useState(false);
  const [busy, setBusy] = useState(false);
  const [createError, setCreateError] = useState<string | null>(null);
  const [tilt, setTilt] = useState(23);
  const job = useJob({ mode: 'mock', runId: 'demo' }, () => setTick((x) => x + 1));
  const counts = useMemo(() => ({ total: list.length, demo: list.filter((r) => r.mode === 'mock').length, real: list.filter((r) => r.mode === 'live').length }), [list]);

  const newId = (): string => {
    const base = mode === 'mock' ? 'demo' : 'pilot';
    let n = 1;
    while (list.some((r) => r.runId === `${base}${n}`)) n++;
    return `${base}${n}`;
  };
  const startRun = async (): Promise<void> => {
    const id = name.trim() || newId(); setBusy(true); setCreateError(null);
    try {
      const jobId = await postAction({ mode, runId: id }, mode === 'mock' && !emptyDemo ? 'demo.generate' : 'run.create', {});
      for (;;) { const current = await getJob(jobId); if (current.status === 'failed') throw new Error(current.error ?? 'Could not create this experiment'); if (current.status === 'done') break; await new Promise((resolve) => setTimeout(resolve, 250)); }
      window.location.hash = hashFor({ mode, runId: id }, 'overview');
    } catch (e) { setCreateError(e instanceof Error ? e.message : String(e)); setBusy(false); }
  };
  const exploreDemo = async (): Promise<void> => {
    if (completedDemo) { window.location.hash = hashFor(completedDemo, 'results'); return; }
    let n = 1; while (list.some((r) => r.runId === `showcase${n}`)) n++;
    const run = { mode: 'mock', runId: `showcase${n}` } as const;
    if (await job.start('demo.generate', {}, run)) window.location.hash = hashFor(run, 'results');
  };
  const status = (okay: boolean | undefined, positive: string, negative: string): JSX.Element => <span className={`readiness-item ${okay ? 'is-ready' : 'is-waiting'}`}><i />{okay ? positive : negative}</span>;

  return <div className="home-workspace">
    <section className="home-hero">
      <div className="home-copy"><div className="overline"><span className="hero-spark">✳</span> PHYSICS-GROUNDED WORLD MODELS</div><h1>Where does a model’s intuition <em>tip?</em></h1><p>Turn a real physical boundary into a controlled video experiment. Measure what should happen, explore what the model predicts, and inspect the evidence.</p>
        <div className="hero-buttons"><button type="button" className="action-primary" disabled={job.busy || demoRuns.state === 'loading'} onClick={() => { void exploreDemo(); }}>{job.busy ? 'Preparing synthetic demo…' : completedDemo ? 'Explore completed demo' : 'Explore Demo'} <span>↗</span></button><button className="action-secondary" onClick={() => { setMode('live'); document.getElementById('create-run')?.scrollIntoView(); }}>Start Real Experiment <span>→</span></button></div>
        {job.error ? <Status kind="error">The synthetic demo could not be prepared. Check the advanced details below.</Status> : null}
        <JobLog job={job.job} error={job.error} busy={job.busy} />
        <div className="workflow-strip" aria-label="Experiment workflow">{FLOW.map(([title, text], i) => <div className="workflow-node" key={title}><span>{String(i + 1).padStart(2, '0')}</span><b>{title}</b><small>{text}</small>{i < FLOW.length - 1 ? <i aria-hidden="true">→</i> : null}</div>)}</div>
      </div>
      <div className="hero-visual"><div className="visual-topline"><span>THE TIPPING TEST</span><span className="live-dot">INTERACTIVE DIAGRAM</span></div><div className="visual-question">A tiny change at the boundary changes everything.</div><PhysicsBox widthCm={10} heightCm={20} angleDeg={tilt} /><div className="tilt-control"><label htmlFor="hero-tilt">Release angle <b>{tilt.toFixed(1)}°</b></label><input id="hero-tilt" type="range" min="0" max="60" step="0.1" value={tilt} onChange={(e) => setTilt(Number(e.target.value))} /><span className="angle-marker"><span>stable</span><span>critical boundary ≈ 26.6°</span><span>tips</span></span></div><div className="visual-footer"><span>10 × 20 cm test object</span><span>What-if illustration · not evidence</span></div></div>
    </section>

    <section className="readiness-panel"><div><span className="section-kicker">ENVIRONMENT</span><h2>Ready to run a study?</h2><p>Configuration is checked locally. Secret values stay on the server.</p></div><div className="readiness-list">{readiness.state === 'ready' ? <>{status(readiness.data.providerNotesVerified, 'Provider notes verified', 'Provider notes need review')}{status(readiness.data.reactorConfigured, 'Reactor configured', 'Reactor not configured')}{status(readiness.data.llmConfigured, 'Reasoning model configured', 'Reasoning model not configured')}{status(readiness.data.budgetAvailable, 'LLM budget file found', 'LLM budget file missing')}</> : <span>Checking local configuration…</span>}</div></section>

    <section className="runs-section"><div className="section-heading"><div><span className="section-kicker">RECENT WORK</span><h2>Your experiments <span>{counts.total}</span></h2></div><span className="section-caption">{counts.demo} demo · {counts.real} real</span></div>
      {runs.state === 'loading' ? <Status kind="loading">Loading experiments…</Status> : runs.state === 'error' ? <Status kind="error">Experiments couldn’t be loaded. Refresh the page to try again.</Status> : list.length === 0 ? <div className="empty-run-card"><div className="empty-orbit">◈</div><div><h3>Your workspace is ready</h3><p>Create a demo to explore the complete workflow, or configure a real experiment when your measurements and providers are ready.</p></div><a href="#create-run" className="action-secondary">Create your first experiment →</a></div> : <div className="recent-grid">{list.slice(0, 6).map((r) => <RecentRun key={`${r.mode}/${r.runId}`} run={r} />)}</div>}
    </section>

    <section className="create-section" id="create-run"><div><span className="section-kicker">NEW EXPERIMENT</span><h2>Start with a clear question.</h2><p>A demo uses the built-in synthetic pipeline. A real experiment requires recordings and provider configuration. Starting a real run never authorizes or submits work.</p><div className="safety-note">◇ &nbsp; Approvals, budget caps, and two-person freeze checks remain explicit steps.</div></div><div className="create-card"><div className="mode-toggle" role="radiogroup" aria-label="Experiment mode"><button type="button" className={mode === 'mock' ? 'selected' : ''} onClick={() => setMode('mock')}><span>✳</span><b>Demo</b><small>Synthetic · safe to explore</small></button><button type="button" className={mode === 'live' ? 'selected' : ''} onClick={() => setMode('live')}><span>◉</span><b>Real experiment</b><small>Recordings · explicit approvals</small></button></div><label className="input-label">Experiment name<input value={name} onChange={(e) => setName(e.target.value)} placeholder={newId()} maxLength={64} /></label>{mode === 'mock' ? <label className="inline"><input type="checkbox" checked={emptyDemo} onChange={(e) => setEmptyDemo(e.target.checked)} /> Create an empty workspace</label> : null}<button type="button" className="action-primary full-width" disabled={busy || !/^[A-Za-z0-9_-]{1,64}$/.test(name.trim() || newId())} onClick={() => { void startRun(); }}>{busy ? 'Creating workspace…' : mode === 'mock' ? emptyDemo ? 'Create empty demo →' : 'Create and run synthetic demo →' : 'Begin real setup →'}</button>{createError ? <p className="field-error">{createError}</p> : null}<small className="privacy-hint">Local workspace · no credentials displayed</small></div></section>
    <footer className="home-foot">PONR · Point of No Return <span>Controlled physical reasoning experiments for generative video</span></footer>
  </div>;
}

function RecentRun({ run }: { run: RunRef & { createdAt: string } }): JSX.Element {
  const ov = useAsync(() => api.overview(run), [run.mode, run.runId]);
  const progress = ov.state === 'ready' ? ov.data.reportGenerated ? 100 : ov.data.ledgerGenerated ? 82 : ov.data.summary ? 66 : ov.data.protocolFrozen ? 30 : 10 : 0;
  const current = progress === 100 ? 'Results ready' : progress === 82 ? 'Evidence reviewed' : progress === 66 ? 'Simulation complete' : progress === 30 ? 'Protocol ready' : 'Setup in progress';
  return <article className="recent-card"><div className="recent-top"><span className={`recent-mode ${run.mode}`}>{run.mode === 'mock' ? 'DEMO' : run.mode.toUpperCase()}</span><span className="recent-date">{run.createdAt.slice(0, 10)}</span></div><h3>{run.runId}</h3><p>{current}</p><div className="progress-track"><i style={{ width: `${progress}%` }} /></div><div className="recent-bottom"><span>{progress}% workflow progress</span><a href={hashFor(run, progress === 100 ? 'results' : 'overview')}>{progress === 100 ? 'View results →' : 'Continue →'}</a></div></article>;
}
