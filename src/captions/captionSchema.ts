// PAN 2 structured caption schema (spec 2.2). Validation returns a list of problems; empty = valid.
import { z } from 'zod';

export const CAPTION_KEYS = [
  'video_style', 'lighting', 'perspective_view', 'subjects_lifecycle', 'init_frame_visual_description', 'events', 'quality',
] as const;

export const CAMERA_TAGS = [
  'static', 'pan_left', 'pan_right', 'tilt_up', 'tilt_down', 'track_left', 'track_right', 'dolly_forward', 'dolly_backward',
  'dolly_up', 'dolly_down', 'zoom_in', 'zoom_out', 'roll_clockwise', 'roll_counterclockwise', 'unstable',
] as const;

export const SubjectSchema = z.object({ subject_id: z.string(), display_name: z.string(), subject_attribute: z.string() });
export const CameraEntrySchema = z.object({ time_range_sec: z.string(), camera_motion: z.array(z.string()) });
export const ActionSchema = z.object({ time_range_sec: z.string(), action: z.string() });
export const EventSchema = z.object({
  event_index: z.number().int(),
  time_range_sec: z.string(),
  event_description: z.string(),
  camera_motion: z.array(CameraEntrySchema),
  contained_actions: z.array(ActionSchema),
});
export const QualitySchema = z.object({
  video_quality: z.string(),
  text_logos_overlays: z.string().nullable(),
  artifacts: z.null(),
});
export const CaptionSchema = z.object({
  video_style: z.string(),
  lighting: z.string(),
  perspective_view: z.string(),
  subjects_lifecycle: z.array(SubjectSchema).min(1),
  init_frame_visual_description: z.string(),
  events: z.array(EventSchema).min(1),
  quality: QualitySchema,
});
export type Caption = z.infer<typeof CaptionSchema>;
export type CaptionEvent = z.infer<typeof EventSchema>;

export const BASE_SCENE_KEYS = ['video_style', 'lighting', 'perspective_view', 'subjects_lifecycle', 'init_frame_visual_description', 'quality'] as const;
export const BaseSceneSchema = CaptionSchema.omit({ events: true });
export type BaseScene = z.infer<typeof BaseSceneSchema>;

const SUBJECT_RE = /<\|Subject\d+\|>/;
const RANGE_RE = /^(\d+(?:\.\d)?) to (\d+(?:\.\d)?)$/;

export function wordCount(s: string): number {
  return s.trim().split(/\s+/).filter(Boolean).length;
}

export function parseRange(s: string): [number, number] | null {
  const m = RANGE_RE.exec(s);
  if (!m) return null;
  return [Number(m[1]), Number(m[2])];
}

export function validateCaption(input: unknown, durationSec: number): string[] {
  const p = CaptionSchema.safeParse(input);
  if (!p.success) return p.error.issues.map((i) => `SCHEMA:${i.path.join('.')}:${i.message}`);
  const c = p.data;
  const errs: string[] = [];
  const keys = Object.keys(input as object);
  if (keys.length !== CAPTION_KEYS.length || !CAPTION_KEYS.every((k, i) => keys[i] === k)) {
    // key order matters only at serialization; report extra/missing keys strictly
    if (!CAPTION_KEYS.every((k) => keys.includes(k)) || keys.length !== CAPTION_KEYS.length) errs.push('KEYS:exactly the seven caption keys are required');
  }
  const ids = new Set<string>();
  c.subjects_lifecycle.forEach((s, i) => {
    if (s.subject_id !== `<|Subject${i + 1}|>`) errs.push(`SUBJECT_ID:expected <|Subject${i + 1}|>, got ${s.subject_id}`);
    ids.add(s.subject_id);
  });
  if (SUBJECT_RE.test(c.init_frame_visual_description)) errs.push('INIT_FRAME:contains subject ID token');
  if (wordCount(c.init_frame_visual_description) > 200) errs.push('INIT_FRAME:over 200 words');
  let cursor = 0;
  c.events.forEach((e, i) => {
    if (e.event_index !== i) errs.push(`EVENT_INDEX:event ${i} has index ${e.event_index}`);
    const r = parseRange(e.time_range_sec);
    if (!r) { errs.push(`TIME_RANGE:bad event range "${e.time_range_sec}"`); return; }
    if (Math.abs(r[0] - cursor) > 1e-9) errs.push(`TIME_RANGE:gap or overlap at event ${i}`);
    if (r[1] <= r[0]) errs.push(`TIME_RANGE:event ${i} not increasing`);
    cursor = r[1];
    if (SUBJECT_RE.test(e.event_description)) errs.push(`EVENT_DESCRIPTION:event ${i} contains subject ID token`);
    if (wordCount(e.event_description) > 200) errs.push(`EVENT_DESCRIPTION:event ${i} over 200 words`);
    let camCursor = r[0];
    for (const cm of e.camera_motion) {
      const cr = parseRange(cm.time_range_sec);
      if (!cr || cr[0] < r[0] - 1e-9 || cr[1] > r[1] + 1e-9) errs.push(`CAMERA:range outside event ${i}`);
      else { if (Math.abs(cr[0] - camCursor) > 1e-9) errs.push(`CAMERA:gap in event ${i}`); camCursor = cr[1]; }
      for (const t of cm.camera_motion) if (!(CAMERA_TAGS as readonly string[]).includes(t)) errs.push(`CAMERA:unknown tag ${t}`);
      if (cm.camera_motion.includes('static') && cm.camera_motion.length > 1) errs.push('CAMERA:static combined with a movement tag');
    }
    if (Math.abs(camCursor - r[1]) > 1e-9) errs.push(`CAMERA:does not cover event ${i}`);
    for (const a of e.contained_actions) {
      const ar = parseRange(a.time_range_sec);
      if (!ar || ar[0] < r[0] - 1e-9 || ar[1] > r[1] + 1e-9) errs.push(`ACTION:range outside event ${i}`);
      const lead = /^<\|Subject\d+\|>/.exec(a.action);
      if (!lead || !ids.has(lead[0])) errs.push(`ACTION:must begin with a registered subject ID (event ${i})`);
    }
  });
  if (Math.abs(cursor - durationSec) > 1e-9) errs.push(`TIME_RANGE:events cover 0 to ${cursor}, expected 0 to ${durationSec}`);
  return errs;
}

/** Serialize with the canonical seven-key order, compact. */
export function serializeCaption(c: Caption): string {
  const ordered = {
    video_style: c.video_style,
    lighting: c.lighting,
    perspective_view: c.perspective_view,
    subjects_lifecycle: c.subjects_lifecycle.map((s) => ({ subject_id: s.subject_id, display_name: s.display_name, subject_attribute: s.subject_attribute })),
    init_frame_visual_description: c.init_frame_visual_description,
    events: c.events.map((e) => ({
      event_index: e.event_index,
      time_range_sec: e.time_range_sec,
      event_description: e.event_description,
      camera_motion: e.camera_motion.map((x) => ({ time_range_sec: x.time_range_sec, camera_motion: x.camera_motion })),
      contained_actions: e.contained_actions.map((x) => ({ time_range_sec: x.time_range_sec, action: x.action })),
    })),
    quality: { video_quality: c.quality.video_quality, text_logos_overlays: c.quality.text_logos_overlays, artifacts: null },
  };
  return JSON.stringify(ordered);
}
