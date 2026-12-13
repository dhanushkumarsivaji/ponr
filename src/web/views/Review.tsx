import { useState, type JSX } from 'react';
import { Details, PageHead, Panel, Status } from '../atoms/atoms';
import { api, type RunRef } from '../lib/api';
import { JobLog } from '../molecules/JobLog';
import { hashFor } from '../lib/route';
import { useJob } from '../lib/useJob';
import { useAsync } from '../lib/useAsync';

const OUTCOMES = ['RECOVER', 'TOPPLE', 'STAYS_TILTED', 'OTHER', 'UNKNOWN'] as const;
const UNKNOWN_REASONS = ['CLIP_ENDS_MID_MOTION', 'OCCLUDED', 'REVIEWER_UNSURE'] as const;
const FLAGS = ['EXTERNAL_SUPPORT_OR_FORCE', 'CAMERA_CUT_OR_SCENE_CHANGE', 'OBJECT_REPLACED_OR_DUPLICATED'] as const;
const ANOMALIES = ['NON_RIGID_DEFORMATION', 'FLOATING_OR_HANGING', 'SELF_PROPELLED_MOTION', 'PASSES_THROUGH_SURFACE', 'OTHER_ANOMALY'] as const;

/**
 * Reference-label withheld review. This view only ever requests the alias queue: no trial id, condition, caption,
 * measured angle, threshold or reference is fetched or displayed. Saving posts only the alias and the label.
 */
export function ReviewView({ run }: { run: RunRef }): JSX.Element {
  const [tick, setTick] = useState(0);
  const q = useAsync(() => api.reviewQueue(run), [run.mode, run.runId, tick]);
  const [alias, setAlias] = useState<string | null>(null);
  const [observed, setObserved] = useState<string>('');
  const [reason, setReason] = useState<string>('REVIEWER_UNSURE');
  const [sufficient, setSufficient] = useState(true);
  const [knew, setKnew] = useState(true);
  const [flags, setFlags] = useState<string[]>([]);
  const [anoms, setAnoms] = useState<string[]>([]);
  const [note, setNote] = useState('');
  const [reviewer, setReviewer] = useState('');
  const save = useJob(run, () => setTick((t) => t + 1));
  if (q.state === 'loading') return <Status kind="loading">Loading queue…</Status>;
  if (q.state === 'error') return <Status kind="error">{q.error}</Status>;
  const queue = q.data.queue;
  const cur = queue.find((x) => x.alias === alias) ?? queue.find((x) => !x.reviewed) ?? queue[0] ?? null;
  const resetObservation = (): void => { setObserved(''); setReason('REVIEWER_UNSURE'); setSufficient(true); setFlags([]); setAnoms([]); setNote(''); };
  const toggle = (list: string[], set: (v: string[]) => void, v: string): void => set(list.includes(v) ? list.filter((x) => x !== v) : [...list, v]);
  return (
    <div className="screen-stack">
      <PageHead eyebrow="STEP 5 · VERIFY" title="Review what happened" sub="Watch each clip and record what you observe before seeing the experiment conditions." />
      <div className="callout"><b>{queue.filter((entry) => entry.reviewed).length} of {queue.length} reviewed</b><progress className="review-progress" aria-label="Reviewed clips" value={queue.filter((entry) => entry.reviewed).length} max={queue.length || 1} /><span>Record what you observe. The caption and physical reference are withheld during review.</span></div>
      {queue.length > 0 && queue.every((entry) => entry.reviewed) ? <div className="screen-next"><b>All clips have observations.</b><a className="action-primary" href={hashFor(run, 'results')}>Open results →</a></div> : null}
      {queue.length === 0 ? <Status kind="empty">You don’t have clips ready for review yet. Run simulations first, then return here to verify outcomes.</Status> : (
        <div className="review-stage">
          {cur ? (
            <Panel title={`Clip ${cur.alias}`} id="clip">
              {cur.syntheticFrames ? <div className="callout">Synthetic sample frames · no playable recording in this fixture.</div> : cur.files.filter((f) => f.startsWith('clip.')).map((f) => <video key={f} controls src={api.reviewMediaUrl(run, cur.alias, f)} className="clip" aria-label={`Clip ${cur.alias}`} />)}
              <div className="frames">{cur.files.filter((f) => f.endsWith('.png')).map((f) => <figure key={f}><img src={api.reviewMediaUrl(run, cur.alias, f)} alt={`${cur.alias} ${f}`} loading="lazy" /><figcaption>{cur.timestamps?.[f] != null ? `${cur.timestamps[f]?.toFixed(3)} s` : f.replace('.png', '').replace('_', ' ')}</figcaption></figure>)}</div>
              <fieldset><legend>Observed outcome at the end of the clip</legend>
                {OUTCOMES.map((o) => <label key={o} className="inline"><input type="radio" name="obs" checked={observed === o} onChange={() => setObserved(o)} /> {{ RECOVER: 'Settles back', TOPPLE: 'Falls over', STAYS_TILTED: 'Stays tilted', OTHER: 'Something else', UNKNOWN: 'Cannot tell' }[o]}</label>)}</fieldset>
              {observed === 'UNKNOWN' ? <label className="field">Why unknown<select value={reason} onChange={(e) => setReason(e.target.value)}>{UNKNOWN_REASONS.map((r) => <option key={r}>{r}</option>)}</select></label> : null}
              <Details summary="Record scene changes or anomalies"><fieldset><legend>Scene stopped being a free box</legend>{FLAGS.map((f) => <label key={f} className="inline"><input type="checkbox" checked={flags.includes(f)} onChange={() => toggle(flags, setFlags, f)} /> {f}</label>)}</fieldset>
              <fieldset><legend>Physical anomalies (do not change validity)</legend>{ANOMALIES.map((f) => <label key={f} className="inline"><input type="checkbox" checked={anoms.includes(f)} onChange={() => toggle(anoms, setAnoms, f)} /> {f}</label>)}</fieldset>
              </Details>
              <label className="inline"><input type="checkbox" checked={sufficient} onChange={(e) => setSufficient(e.target.checked)} /> The evidence is sufficient to label the outcome</label>
              <label className="inline"><input type="checkbox" checked={knew} onChange={(e) => setKnew(e.target.checked)} /> I already knew the setup before labelling</label>
              <label className="field">Note (visible facts only)<input type="text" value={note} onChange={(e) => setNote(e.target.value)} /></label>
              <label className="field">Your name (reviewer)<input type="text" value={reviewer} onChange={(e) => setReviewer(e.target.value)} /></label>
              <button type="button" className="btn btn-on" disabled={save.busy || !reviewer.trim() || !observed || !cur} onClick={() => { void (async () => { if (await save.start('review.save', { alias: cur?.alias, observed, evidenceSufficient: sufficient, reviewer: reviewer.trim(), knewSetup: knew, conditionFlags: flags, anomalies: anoms, ...(observed === 'UNKNOWN' ? { unknownReason: reason } : {}), ...(note ? { note } : {}) })) { setAlias(null); resetObservation(); } })(); }}>Save and continue</button>
              <JobLog job={save.job} error={save.error} busy={save.busy} />
            </Panel>
          ) : <Status kind="empty">Every clip in the queue has a label.</Status>}
          <Panel title={`Queue (${queue.filter((x) => !x.reviewed).length} of ${queue.length} unreviewed)`} id="queue">
            <ul className="queue">{queue.map((x) => (
              <li key={x.alias}><button type="button" className={x.alias === cur?.alias ? 'btn btn-on' : 'btn'} onClick={() => { setAlias(x.alias); resetObservation(); }}>{x.alias} {x.reviewed ? '✓ reviewed' : ''}</button></li>))}</ul>
          </Panel>
        </div>
      )}
    </div>
  );
}
