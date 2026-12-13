import { useCallback, useState, type JSX, type ReactNode } from 'react';
import { Badge, Details, PageHead, Status } from '../atoms/atoms';
import { JobLog } from '../molecules/JobLog';
import { api, getCapabilities, getState, type RunRef, type RunState } from '../lib/api';
import { hashFor } from '../lib/route';
import { useJob } from '../lib/useJob';
import { useAsync } from '../lib/useAsync';

type Batch = RunState['batches'][number];
const BATCH_NOTE: Record<string, string> = { B1A: 'first real trial (1)', B1B: 'main OPEN/GROUNDED grid (7)', B2: 'REASONER captions (4)', B3: 'contradiction stretch (2)', B4: 'seed repeats' };

function Step({ n, title, done, children, hint }: { n: number; title: string; done: boolean; children: ReactNode; hint?: string }): JSX.Element {
  return (
    <section className={`gstep${done ? ' gstep-done' : ''}`} aria-labelledby={`g${n}`}>
      <div className="gstep-num" aria-hidden="true">{done ? '✓' : n}</div>
      <div className="gstep-body"><h2 id={`g${n}`}>{title}</h2>{hint ? <p className="muted">{hint}</p> : null}{children}</div>
    </section>
  );
}

export function GuidedView({ run, simulation = false, onChange }: { run: RunRef; simulation?: boolean; onChange?: () => void }): JSX.Element {
  const [tick, setTick] = useState(0);
  const refresh = useCallback(() => setTick((t) => t + 1), []);
  const caps = useAsync(() => getCapabilities(), []);
  const st = useAsync(() => getState(run), [run.mode, run.runId, tick]);
  const job = useJob(run, () => { refresh(); onChange?.(); });
  const [nameA, setA] = useState('');
  const [nameB, setB] = useState('');
  const [captionId, setCaptionId] = useState<string | null>(null);
  const overview = useAsync(() => simulation ? Promise.resolve(null) : api.overview(run).catch(() => null), [run.mode, run.runId, tick, simulation]);
  const caption = useAsync(() => captionId ? api.trial(run, captionId) : Promise.resolve(null), [run.mode, run.runId, captionId, tick]);
  const [authBatches, setAuthBatches] = useState<string[]>([]);
  const [trialCap, setTrialCap] = useState(1);
  const [attemptCap, setAttemptCap] = useState(2);
  const [note, setNote] = useState('');
  const [confirm, setConfirm] = useState('');
  const [genBatch, setGenBatch] = useState('B1A');
  const [approveLive, setApproveLive] = useState('');
  const [approveLlm, setApproveLlm] = useState(false);
  const [ckpt, setCkpt] = useState('after-primary');
  const readOnly = caps.state !== 'ready' || !caps.data.actions;
  if (st.state === 'loading') return <Status kind="loading">Loading run state…</Status>;
  if (st.state === 'error') return <Status kind="error">{st.error}</Status>;
  const s = st.data;
  const live = run.mode === 'live';
  const by = [nameA.trim(), nameB.trim()];
  const needNames = by.some((x) => !x) || by[0] === by[1];
  const go = (action: string, params: unknown): void => { if (!readOnly) void job.start(action, params); };
  const frozenBatches = s.batches.filter((b) => b.frozen);
  const authedBatches = s.batches.filter((b) => b.authorized);
  const selectedBatch = authedBatches.some((b) => b.batchId === genBatch) ? genBatch : authedBatches[0]?.batchId ?? genBatch;
  const gen: Batch | undefined = s.batches.find((b) => b.batchId === selectedBatch);
  const lastAuth = s.latestAuth?.authId ?? '';

  return (
    <>
      {!simulation ? <PageHead eyebrow="STEP 3 · REASON" title="Compare caption strategies" sub="Compare four caption conditions to learn whether a model follows language, physics, or both." /> : null}
      {live ? <div className="warnbox" role="note"><b>Real experiment.</b> This mode needs recordings and provider setup. Generating clips can use provider credits, and remains behind the existing authorization checks.</div> : <div className="infobox" role="note"><b>Demo mode.</b> Synthetic data is safe to explore; no provider calls or cost.</div>}
      {!simulation ? <div className="cards4 condition-cards" aria-label="Caption conditions">
        {[
          ['OPEN', 'The scene is described without specifying the outcome.', 'Baseline for what the model does on its own.', 'No LLM', 'Physics reference'],
          ['REASONER', 'A model writes a prediction about what should happen.', 'Tests whether reasoning text improves the prediction.', 'LLM-assisted', 'Physics reference'],
          ['GROUNDED', 'The caption states the outcome calculated from the measured scene.', 'Tests whether grounded details help the model follow physics.', 'No LLM', 'Physics reference'],
          ['CONTRADICTORY', 'The caption deliberately conflicts with the physical outcome.', 'Tests whether the model follows the words or the scene.', 'No LLM', 'Physics reference'],
        ].map(([name, desc, purpose, llm, physics]) => <article className="card condition-card" key={name}><span className="mono-label">CONDITION</span><h3>{name}</h3><p className="card-text">{desc}</p><p className="muted">{purpose}</p><div className="chips"><span className="chip">{llm}</span><span className="chip">{physics}</span></div></article>)}
      </div> : null}
      {!simulation && overview.state === 'ready' && overview.data ? <Details summary="Inspect generated structured captions"><label className="field">Caption<select value={captionId ?? ''} onChange={(e) => setCaptionId(e.target.value || null)}><option value="">Select a planned trial</option>{overview.data.protocol.slots.map((slot) => <option key={slot.trialId} value={slot.trialId}>{slot.condition} · {slot.angleId}</option>)}</select></label>{caption.state === 'ready' && caption.data?.caption ? <pre className="code">{JSON.stringify(caption.data.caption, null, 2)}</pre> : captionId ? <p>No stored caption available yet.</p> : null}</Details> : null}
      {!s.protocolDraft ? <div className="screen-next"><b>Initialize your design before building captions.</b><a className="action-primary" href={hashFor(run, 'overview')}>Go to Setup →</a></div> : null}
      {s.protocolDraft && !simulation ? <div className="screen-next"><b>When the captions are ready, lock and authorize the planned clips.</b><a className="action-primary" href={hashFor(run, 'experiment')}>Continue to Simulate →</a></div> : null}
      {readOnly ? <p className="muted">This workspace is read-only.</p> : null}
      {s.protocolDraft ? <Details summary={simulation ? 'Freeze, authorize and generate clips' : 'Build and review captions'}><fieldset disabled={readOnly}>
      <Details summary="Experiment design and safeguards"><p>The guided controls below preserve the current two-person freeze and authorization rules, attempt caps, and fail-closed handling for ambiguous submissions. Demo runs use the mock provider; real runs remain gated by provider readiness and explicit authorization.</p></Details>
      {simulation ? <div className="operators">
        <h3>Two named people</h3>
        <p className="muted">Freezing and authorizing need two different people. Type your names here; they are written into the records.</p>
        <div className="row">
          <label className="field">Person A<input value={nameA} onChange={(e) => setA(e.target.value)} autoComplete="off" /></label>
          <label className="field">Person B<input value={nameB} onChange={(e) => setB(e.target.value)} autoComplete="off" /></label>
        </div>
      </div> : null}

      <JobLog job={job.job} error={job.error} busy={job.busy} />

      {!simulation ? <Step n={2} title="Write the captions" done={s.batches.length > 0 && s.batches.filter((b) => b.batchId !== 'B4').every((b) => b.captionsBuilt === b.planned)} hint="Builds each batch's captions from templates. REASONER (B2) uses an LLM.">
        <div className="batchrow">{s.batches.filter((b) => b.batchId !== 'B4').map((b) => (
          <div key={b.batchId} className="bcell"><b>{b.batchId}</b><span className="muted">{BATCH_NOTE[b.batchId]}</span><span>{b.captionsBuilt}/{b.planned} captions</span>
            {b.batchId === 'B2' && live ? <label className="inline"><input type="checkbox" checked={approveLlm} onChange={(e) => setApproveLlm(e.target.checked)} /> I approve paid OpenAI calls</label> : null}
            <button type="button" className="btn" disabled={job.busy || !s.protocolDraft || b.frozen} onClick={() => go('captions.build', { batch: b.batchId, ...(b.batchId === 'B2' && live ? { llm: 'openai', approveLlm } : {}) })}>Build</button></div>))}</div>
        {s.reasoner.length > 0 ? (
          <div className="reasoner"><h3>Read each REASONER caption, then record what it says will happen</h3>
            {s.reasoner.map((x) => (
              <div className="card" key={x.trialId}><p className="mono">{x.trialId}</p><p>{x.text || '—'}</p>
                <p>Stated outcome: <b>{x.statedOutcome}</b> <span className="muted">({x.source})</span></p>
                {(['RECOVER', 'TOPPLE', 'NONE'] as const).map((o) => <button type="button" key={o} className={x.statedOutcome === o ? 'btn btn-on' : 'btn'} disabled={job.busy || s.batches.find((b) => b.batchId === 'B2')?.frozen} onClick={() => go('captions.setOutcome', { trialId: x.trialId, outcome: o })}>{o}</button>)}
              </div>))}</div>) : null}
      </Step> : null}

      {simulation ? <>
      <Step n={3} title="Freeze the design" done={s.protocolFrozen && frozenBatches.length > 0} hint="After freezing, nothing in the design can change. Needs two different names.">
        <button type="button" className="btn" disabled={job.busy || needNames || !s.protocolDraft || s.protocolFrozen} onClick={() => go('protocol.freeze', { by })}>Freeze protocol</button>
        <div className="batchrow">{s.batches.filter((b) => b.batchId !== 'B4').map((b) => (
          <div key={b.batchId} className="bcell"><b>{b.batchId}</b><span>{b.frozen ? `frozen${b.excluded ? `, ${b.excluded} excluded` : ''}` : 'not frozen'}</span>
            <button type="button" className="btn" disabled={job.busy || needNames || !s.protocolFrozen || b.frozen || b.captionsBuilt < b.planned} onClick={() => go('batch.freeze', { batch: b.batchId, by })}>Freeze</button></div>))}</div>
      </Step>

      <Step n={4} title="Authorize spending" done={s.latestAuth !== null} hint="Sets how many trials and attempts may run. Caps only ever go up, and the record is hash-chained.">
        <fieldset><legend>Batches to authorize</legend>{frozenBatches.length === 0 ? <span className="muted">freeze a batch first</span> : frozenBatches.map((b) => (
          <label className="inline" key={b.batchId}><input type="checkbox" disabled={b.authorized} checked={authBatches.includes(b.batchId) || b.authorized} onChange={() => setAuthBatches((x) => x.includes(b.batchId) ? x.filter((y) => y !== b.batchId) : [...x, b.batchId])} /> {b.batchId} <span className="muted">{b.planned - b.excluded} trial(s)</span></label>))}</fieldset>
        <div className="row"><label className="field">Total trial cap<input type="number" min="1" value={trialCap} onChange={(e) => setTrialCap(Number(e.target.value))} /></label>
          <label className="field">Total attempt cap<input type="number" min="1" value={attemptCap} onChange={(e) => setAttemptCap(Number(e.target.value))} /></label>
          <label className="field">Note<input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. first clip" /></label>
          <label className="field">Type the run id to confirm: <b className="mono">{run.runId}</b><input value={confirm} onChange={(e) => setConfirm(e.target.value)} autoComplete="off" /></label></div>
        <button type="button" className="btn" disabled={job.busy || needNames || authBatches.length === 0 || !note.trim() || confirm !== run.runId} onClick={() => { go('authorize', { batches: authBatches, trialCap, attemptCap, by, note, confirm }); setAuthBatches([]); }}>Authorize</button>
        {s.latestAuth ? <p className="muted">Latest: <span className="mono">{s.latestAuth.authId}</span> · trial cap {s.latestAuth.trialCap} · attempt cap {s.latestAuth.attemptCap}</p> : null}
      </Step>

      <Step n={5} title="Generate clips" done={s.batches.some((b) => b.accepted > 0)} hint="Always do a dry run first: it prints what would be sent and calls nothing.">
        <div className="row"><label className="field">Batch<select value={selectedBatch} onChange={(e) => setGenBatch(e.target.value)}>{authedBatches.length === 0 ? <option value="B1A">B1A</option> : authedBatches.map((b) => <option key={b.batchId}>{b.batchId}</option>)}</select></label>
          {live ? <label className="field">Type the latest authorization id to allow live calls<input value={approveLive} onChange={(e) => setApproveLive(e.target.value)} placeholder={lastAuth ? `${lastAuth.slice(0, 8)}…` : ''} autoComplete="off" /></label> : null}</div>
        <p className="muted">{gen ? `${gen.attempted}/${gen.planned} attempted · ${gen.accepted} accepted · ${s.attemptsCounted} attempts counted in total` : ''}</p>
        <button type="button" className="btn" disabled={job.busy || !gen?.authorized} onClick={() => go('run', { batch: selectedBatch, dryRun: true })}>Dry run</button>{' '}
        <button type="button" className="btn btn-on" disabled={job.busy || !gen?.authorized || (live && (approveLive.trim() !== lastAuth || !s.provider.notesVerified || !s.provider.reactorKeyPresent))} onClick={() => go('run', { batch: selectedBatch, dryRun: false, ...(live ? { approveLive: approveLive.trim() } : {}) })}>{live ? 'Generate (spends credits)' : 'Generate (mock)'}</button>
        {live && (!s.provider.notesVerified || !s.provider.reactorKeyPresent) ? <p className="muted">Live generation stays disabled until provider notes are VERIFIED and REACTOR_API_KEY is set in the server's environment.</p> : null}
        {s.blocked.length > 0 ? (
          <div className="attention"><h3>Needs your decision</h3>
            {s.blocked.map((b) => (
              <div className="card" key={b.trialId}><p><span className="mono">{b.trialId}</span> · attempt {b.attemptNumber} {b.lastStatus} · <b>{b.reason}</b></p>
                {b.reason === 'PRIOR_ATTEMPT_ENDED_NEEDS_HUMAN_APPROVAL' ? <button type="button" className="btn" disabled={job.busy || !nameA.trim()} onClick={() => go('attempt.approveRetry', { trialId: b.trialId, by: nameA.trim(), reason: 'approved from the dashboard after checking the provider console' })}>Approve one new attempt (as {nameA.trim() || 'Person A'})</button> : null}
                {b.reason === 'UNRESOLVED_SUBMIT_AMBIGUOUS' ? <><p className="muted">A request may have reached the provider. Check its console first, then record what you found.</p>
                  <button type="button" className="btn" disabled={job.busy || !nameA.trim()} onClick={() => go('attempt.reconcile', { trialId: b.trialId, attempt: b.attemptNumber, by: nameA.trim(), outcome: 'not-received', evidence: 'checked provider console: no job found' })}>No job found (not received)</button>{' '}
                  <button type="button" className="btn" disabled={job.busy || !nameA.trim()} onClick={() => go('attempt.reconcile', { trialId: b.trialId, attempt: b.attemptNumber, by: nameA.trim(), outcome: 'leave', evidence: 'left ambiguous' })}>Leave ambiguous</button></> : null}
              </div>))}</div>) : null}
      </Step>

      <Step n={6} title="Evaluate" done={s.ledger} hint="Extract frames, label each clip in the review (reference withheld), then build the ledger and report.">
        <button type="button" className="btn" disabled={job.busy} onClick={() => go('frames', {})}>Extract frames + build review queue</button>{' '}
        <a className="btn" href={hashFor(run, 'review')}>Open review →</a>{' '}
        <button type="button" className="btn" disabled={job.busy} onClick={() => go('start-state', {})}>Classify start states</button>{' '}
        <button type="button" className="btn" disabled={job.busy} onClick={() => go('ledger', {})}>Build ledger</button>{' '}
        <button type="button" className="btn" disabled={job.busy || !s.ledger} onClick={() => go('report', {})}>Build report</button>
        <p className="muted">Start-state classification needs early-frame measurements first: measure frames 0–2 in the review page's CLI helper (<code>measure add --target attempt</code>).</p>
      </Step>

      <Step n={7} title="Verify and export" done={s.report} hint="Locks the primary results, checks integrity, and writes a local export after a secret scan. Nothing is published.">
        <div className="row"><label className="field">Checkpoint label<input value={ckpt} onChange={(e) => setCkpt(e.target.value)} /></label></div>
        <button type="button" className="btn" disabled={job.busy || !s.ledger} onClick={() => go('checkpoint.record', { label: ckpt })}>Record checkpoint</button>{' '}
        <button type="button" className="btn" disabled={job.busy} onClick={() => go('validate', {})}>Validate run</button>{' '}
        <button type="button" className="btn" disabled={job.busy || !s.ledger} onClick={() => go('export', {})}>Export (local)</button>{' '}
        <a className="btn" href={hashFor(run, 'results')}>See results →</a>
      </Step>
      </> : null}
      </fieldset></Details> : null}
    </>
  );
}
