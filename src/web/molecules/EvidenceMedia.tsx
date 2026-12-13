import { useState, type JSX } from 'react';
import { api, type Attempt, type RunRef } from '../lib/api';
import type { CaptureRecord } from '../../core/schemas/capture';

export function ClipPreview({ run, attempt }: { run: RunRef; attempt?: Attempt }): JSX.Element {
  const poster = attempt?.poster ? api.trialMediaUrl(run, attempt.trialId, attempt.attemptNumber, attempt.poster) : undefined;
  return <div className="evidence-media">{attempt?.video ? <video controls preload="none" poster={poster} src={api.trialMediaUrl(run, attempt.trialId, attempt.attemptNumber, attempt.video)} aria-label="Generated clip" /> : poster ? <><img src={poster} alt="Extracted preview frame" /><p>{run.mode === 'mock' ? 'Synthetic preview frame' : 'Extracted frame'} · no playable video</p></> : <p>{attempt ? 'No playable media available for this clip.' : 'No accepted clip for this condition.'}</p>}</div>;
}

export function CapturePreview({ run, capture }: { run: RunRef; capture: CaptureRecord }): JSX.Element {
  const [failed, setFailed] = useState(false);
  const still = api.captureMediaUrl(run, capture.angleId, 'start.png');
  const synthetic = capture.recordingPath === '(synthetic)';
  return <div className="evidence-media">{synthetic || failed ? <><img src={still} alt="Registered release frame" /><p>{synthetic ? 'Synthetic reference frame' : 'Original recording unavailable. Showing the registered release frame.'}</p></> : <video controls preload="metadata" poster={still} src={api.captureMediaUrl(run, capture.angleId, 'recording')} onError={() => setFailed(true)} aria-label="Physical release recording" />}</div>;
}
