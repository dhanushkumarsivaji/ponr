import { abandonManualAttempt, importManualClip, reserveManualAttempt } from '../../core/manual';
import { openFromFlags, optStr, out, parse, RUN_OPTS, str, whoami } from '../util';
export async function run(args: string[]): Promise<void> {
  const { values } = parse(args, { ...RUN_OPTS, trial: { type: 'string' }, reserve: { type: 'boolean' }, abandon: { type: 'boolean' }, attempt: { type: 'string' }, clip: { type: 'string' }, 'caption-file': { type: 'string' }, 'start-image-sha256': { type: 'string' }, 'model-shown': { type: 'string' }, 'generated-at': { type: 'string' }, by: { type: 'string' }, 'provider-ref': { type: 'string' }, note: { type: 'string' }, 'approve-live': { type: 'string' }, reason: { type: 'string' } });
  const r = openFromFlags(values);
  const trialId = str(values['trial'], 'trial');
  if (values['reserve']) {
    const a = reserveManualAttempt(r, trialId, optStr(values['approve-live']));
    out(`reserved counted attempt ${a.attemptNumber} for ${trialId}. Generate the clip NOW with the exact frozen caption, then import it.`);
  } else if (values['abandon']) {
    abandonManualAttempt(r, trialId, Number(str(values['attempt'], 'attempt')), str(values['reason'], 'reason'));
    out('reserved attempt marked FAILED (still counted)');
  } else {
    const a = importManualClip(r, { trialId, attemptNumber: Number(str(values['attempt'], 'attempt')), clipFile: str(values['clip'], 'clip'), transmittedCaptionFile: str(values['caption-file'], 'caption-file'), startImageSha256: str(values['start-image-sha256'], 'start-image-sha256'), providerModelShown: str(values['model-shown'], 'model-shown'), generatedAt: str(values['generated-at'], 'generated-at'), importedBy: optStr(values['by']) ?? whoami(), ...(optStr(values['provider-ref']) ? { providerReference: str(values['provider-ref'], 'provider-ref') } : {}), ...(optStr(values['note']) ? { note: str(values['note'], 'note') } : {}) });
    out(`imported ${a.sourceMode} clip for ${trialId}#${a.attemptNumber}`);
  }
}
