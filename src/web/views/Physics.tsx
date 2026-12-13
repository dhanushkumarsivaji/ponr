import { useState, type JSX } from 'react';
import { CapturePreview } from '../molecules/EvidenceMedia';
import { PhysicsBox } from '../organisms/PhysicsBox';
import { Badge, Details, PageHead, Status } from '../atoms/atoms';
import { api, getState, type RunRef } from '../lib/api';
import { hashFor } from '../lib/route';
import { useAsync } from '../lib/useAsync';
import { planAngles, thresholdDeg, thresholdIntervalDeg } from '../../core/physics';

const ANGLES = ['A1', 'A2', 'A3', 'A4'] as const;
export function PhysicsView({ run }: { run: RunRef }): JSX.Element {
  const [angle, setAngle] = useState(20);
  const [delta, setDelta] = useState(5);
  const [width, setWidth] = useState<number | null>(null);
  const [height, setHeight] = useState<number | null>(null);
  const overview = useAsync(() => api.overview(run).catch(() => null), [run.mode, run.runId]);
  const data = useAsync(() => Promise.all([getState(run), api.readiness(), api.captures(run), api.oracle(run)]), [run.mode, run.runId]);
  if (data.state === 'loading') return <Status kind="loading">Loading measurement workspace…</Status>;
  if (data.state === 'error') return <Status kind="error">Measurement details aren’t available for this run yet.</Status>;
  const [state, env, captures, oracle] = data.data;
  const protocol = overview.state === 'ready' ? overview.data?.protocol : undefined;
  const box = protocol?.box ?? env.box;
  const previewWidth = width ?? box?.widthCm ?? 10;
  const previewHeight = height ?? box?.heightCm ?? 20;
  const previewThreshold = thresholdDeg(previewWidth, previewHeight);
  const threshold = box ? thresholdDeg(box.widthCm, box.heightCm) : null;
  let targets: number[] = [];
  if (threshold !== null) { try { targets = protocol ? ANGLES.map((id) => protocol.targetAngleDeg[id]!) : planAngles(threshold, delta); } catch { targets = []; } }
  const interval = box ? thresholdIntervalDeg(box) : null;
  const references = new Map(oracle.entries.map((entry) => [entry.angleId, entry]));
  const previewInterval = box && width === null && height === null ? interval : null;
  const expected = (v: number): string => !interval ? 'Unknown' : v < interval[0] ? 'Recover' : v > interval[1] ? 'Topple' : 'Near boundary';
  const captureByAngle = new Map(captures.map((c) => [c.angleId, c]));
  const approxTarget = state.protocolDraft ? Object.values(state.batches).length > 0 : false;
  const canContinue = state.protocolDraft;
  return <div className="screen-stack">
    <PageHead eyebrow="STEP 2 · MEASURE" title="Measure the physical boundary" sub="Set the box dimensions, see the predicted tipping point, then compare planned targets with registered physical captures." right={<Badge tone="info">Physics oracle · informational until captures are measured</Badge>} />
    <div className="measure-layout">
      <section className="surface-card measure-visual-card"><div className="visual-card-head"><div><span className="section-kicker">INTERACTIVE MODEL</span><h2>Explore the tipping boundary</h2></div><span className="model-chip">WHAT-IF · NOT EVIDENCE</span></div>
        <PhysicsBox widthCm={previewWidth} heightCm={previewHeight} angleDeg={angle} lean={box?.leanDirection} />
        <div className="dimension-grid">{([['Preview width (cm)', previewWidth, setWidth], ['Preview height (cm)', previewHeight, setHeight]] as const).map(([label, value, set]) => <label className="input-label" key={label}>{label}<input type="number" min="0.1" max="500" step="0.1" value={value} onChange={(e) => set(Math.min(500, Math.max(0.1, Number(e.target.value))))} /></label>)}</div>
        <div className="range-row"><label htmlFor="measure-angle">Release angle <b>{angle.toFixed(1)}°</b></label><input id="measure-angle" type="range" min="0" max="60" step="0.1" value={angle} onChange={(e) => setAngle(Number(e.target.value))} /></div>
        <div className="measure-metrics"><div><small>Calculated critical angle</small><b>{`${previewThreshold.toFixed(2)}°`}</b></div><div><small>Dimension interval</small><b>{previewInterval ? `${previewInterval[0].toFixed(2)}–${previewInterval[1].toFixed(2)}°` : 'Configured dimensions only'}</b></div><div><small>Current tendency</small><b className={angle > previewThreshold ? 'text-danger' : ''}>{angle > previewThreshold ? 'Topple' : angle < previewThreshold ? 'Recover' : 'At boundary'}</b></div></div>
      </section>
      <section className="surface-card measurement-facts"><div className="section-kicker">CONFIGURED OBJECT</div><h2>Geometry & assumptions</h2>{box ? <><div className="dimension-grid"><div><small>Width</small><b>{box.widthCm} cm</b></div><div><small>Height</small><b>{box.heightCm} cm</b></div><div><small>Dimension uncertainty</small><b>±{box.dimensionUncertaintyCm} cm</b></div><div><small>Lean direction</small><b>{box.leanDirection}</b></div></div><p className="microcopy">{box.measurementMethod}. {box.massNote}</p></> : <p>No valid experiment/box.json is configured. Live protocol setup remains unavailable until object dimensions and assumptions are recorded.</p>}
        <div className="assumption-tags">{['Rigid body', 'Known mass distribution', 'Fixed pivot', 'Level surface', 'No external force', 'Starts at rest', 'Side-on camera'].map((x) => <span key={x}>{x}</span>)}</div><p className="microcopy">Required assumptions must be supported with evidence before a physical reference can be trusted.</p>
      </section>
    </div>
    <section className="surface-card target-section"><div className="card-heading"><div><span className="section-kicker">FOUR TARGET ANGLES</span><h2>Planned versus measured</h2></div>{!protocol ? <label className="delta-input">Spacing from boundary <input type="number" min="3" step="0.5" value={delta} onChange={(e) => setDelta(Number(e.target.value))} />°</label> : null}</div>
      <div className="angle-cards">{ANGLES.map((id, i) => { const capture = captureByAngle.get(id); const target = targets[i]; return <article className={`angle-card ${capture ? 'measured' : ''}`} key={id}><div className="angle-head"><span>{id}</span><span className={`capture-state ${capture ? capture.captureValid ? 'valid' : 'invalid' : 'missing'}`}>{capture ? capture.captureValid ? 'Capture checked' : 'Needs attention' : 'No capture yet'}</span></div><b className="angle-value">{target === undefined ? '—' : `${target.toFixed(2)}°`}</b><small>planned target · {target === undefined ? 'set dimensions and spacing' : expected(target)}</small>{capture ? <div className="capture-readout"><CapturePreview run={run} capture={capture} /><span>Measured {capture.start.signedAngleDeg.toFixed(2)}° ± {capture.start.uncertaintyDeg.toFixed(2)}°</span><b>Observed: {capture.realObservedOutcome.toLowerCase()}</b><span>Physics reference: {references.get(id)?.reference.toLowerCase() ?? 'Not computed'}</span></div> : <div className="capture-placeholder">Physical recording and angle readings not registered</div>}</article>; })}</div>
      <div className="boundary-ruler" aria-label={threshold === null ? 'Boundary unavailable' : `Critical boundary ${threshold.toFixed(2)} degrees`}><span>RECOVER</span><div><i style={{ left: `${threshold === null ? 50 : Math.min(95, Math.max(5, threshold / 60 * 100))}%` }} /><small>critical boundary {threshold?.toFixed(2) ?? '—'}°</small></div><span>TOPPLE</span></div>
    </section>
    <div className="capture-notice"><div className="notice-icon">▧</div><div><h3>Physical recordings are evidence</h3><p>{captures.length ? `${captures.length} of 4 captures are registered. Verified capture inputs appear above.` : 'No physical captures have been registered. The diagram and target angles are planning tools; they do not count as measured evidence.'}</p><small>To register a recording, use the local capture workflow. It extracts the original frames and requires start, before and after angle readings plus assumption notes. No data is synthesized here.</small></div><Details summary="Capture workflow guidance"><pre className="code">capture add --mode {run.mode} --run {run.runId} --angle A1 --recording &lt;file&gt; --fps &lt;recording-fps&gt; --start-frame &lt;frame&gt;{`\n`}measure add --mode {run.mode} --run {run.runId} --target capture --angle A1 --role start --direct-deg &lt;degrees&gt; --direction &lt;left-or-right&gt;{`\n`}capture check --mode {run.mode} --run {run.runId} --angle A1</pre><p>Prefix each command with <code>npm run ponr --</code>. Record angle readings for <code>before</code>, <code>start</code> and <code>after</code>. Fill in the observed outcome and assumption evidence in <code>captures/A1/capture.input.json</code>, then check the capture. Repeat for all targets and run <code>npm run ponr -- oracle --mode {run.mode} --run {run.runId}</code>.</p></Details></div>
    <div className="screen-next"><div><b>{approxTarget ? 'Physical targets planned' : 'Set up the experiment first'}</b><small>{canContinue ? 'Continue to caption reasoning when ready.' : 'Initialize a design on Setup to establish its targets.'}</small></div><a className="action-primary" href={hashFor(run, canContinue ? 'run' : 'overview')}>{canContinue ? 'Continue to Reason →' : 'Go to Setup →'}</a></div>
  </div>;
}
