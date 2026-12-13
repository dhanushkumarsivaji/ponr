// Verify delivered evidence against the persisted submission, including when a job is resumed.
import { readJson } from './fsio';
import { sha256File } from './hash';
import { hasAudio, probeStill, type ClipProbe } from './media';
import type { AttemptRecord } from './schemas/attempt';

export function verifyReactorEvidence(
  attempt: AttemptRecord,
  outputs: { clipPath: string; providerResultPath?: string; lastFramePath?: string },
  probe?: ClipProbe,
): NonNullable<AttemptRecord['providerIntegrity']> {
  const reasons: string[] = [];
  const expected = attempt.requestSummary;
  const seconds = expected['seconds'];
  const expectedFrames = typeof seconds === 'number' ? 24 * seconds + 1 : null;
  const result = outputs.providerResultPath ? readJson<Record<string, unknown>>(outputs.providerResultPath) : {};
  if (!result['rawResultSha256']) reasons.push('RESULT_METADATA_MISSING');
  if (typeof expected['captionSha256'] !== 'string' || result['promptSha256'] !== expected['captionSha256'] ||
      result['captionSha256'] !== expected['captionSha256']) reasons.push('CAPTION_OR_PROMPT_UNVERIFIED');
  if (result['prompt_mode'] !== 'raw' || result['rewrite_status'] !== 'raw' || result['noRewriteReason'] !== true) reasons.push('RAW_MODE_UNVERIFIED');
  if (expectedFrames === null || result['seconds'] !== seconds || typeof expected['seed'] !== 'number' ||
      result['seed'] !== expected['seed'] || result['frames'] !== expectedFrames) reasons.push('GENERATION_PARAMETERS_UNVERIFIED');

  if (!probe || probe.widthPx !== 1248 || probe.heightPx !== 704 || probe.fps !== 24 ||
      probe.frameCount !== expectedFrames || typeof seconds !== 'number' || Math.abs(probe.durationSec - seconds) > 1 / 24 + 0.001) {
    reasons.push('VIDEO_FORMAT_UNVERIFIED');
  } else {
    try { if (hasAudio(outputs.clipPath)) reasons.push('UNEXPECTED_AUDIO'); }
    catch { reasons.push('AUDIO_STATUS_UNVERIFIED'); }
  }
  if (!outputs.lastFramePath) reasons.push('LAST_FRAME_MISSING');
  else {
    try {
      const frame = probeStill(outputs.lastFramePath);
      if (frame.widthPx !== 1248 || frame.heightPx !== 704) reasons.push('LAST_FRAME_GEOMETRY_MISMATCH');
    } catch { reasons.push('LAST_FRAME_UNVERIFIED'); }
  }

  return {
    status: reasons.length === 0 ? 'VERIFIED' : 'UNKNOWN',
    reasons,
    ...(outputs.providerResultPath ? { resultSha256: sha256File(outputs.providerResultPath) } : {}),
    ...(outputs.lastFramePath ? { lastFrameSha256: sha256File(outputs.lastFramePath) } : {}),
  };
}
