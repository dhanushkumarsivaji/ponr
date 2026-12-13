import { describe, expect, it } from 'vitest';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { buildTemplateCaption, makeCaptionRecord, parseBaseScene } from '../src/captions/build';
import { validateCaption, type BaseScene } from '../src/captions/captionSchema';
import { lintText } from '../src/captions/lint';
import { buildReasonerUserText, runReasoner } from '../src/captions/reasoner';
import { MockLLM } from '../src/llm/mock';
import { assertCanSpend, computeCost, loadBudget, spentUsd } from '../src/core/llmBudget';
import { sha256String } from '../src/core/hash';
import type { LlmBudget } from '../src/core/schemas/caption';

export const SCENE: BaseScene = {
  video_style: 'Realistic tabletop footage in one uninterrupted continuous shot.',
  lighting: 'Even indoor daylight from the left with soft shadows on the table.',
  perspective_view: 'Static side-on view at table height with the whole box and the table surface in frame.',
  subjects_lifecycle: [{ subject_id: '<|Subject1|>', display_name: 'Rectangular box', subject_attribute: 'Rigid matte light-brown cardboard box, about twice as tall as it is wide.' }],
  init_frame_visual_description: 'A rigid light-brown cardboard box is tilted to the right on a wooden table and touches the table only along its lower right bottom edge. Nothing touches the box. A plain pale wall fills the background.',
  quality: { video_quality: 'Sharp image with rigid straight box edges and natural motion blur only on fast movement.', text_logos_overlays: null, artifacts: null },
};
const mk = (condition: 'OPEN' | 'GROUNDED' | 'CONTRADICTORY', reference: 'RECOVER' | 'TOPPLE' | 'UNKNOWN', angleId = 'A4') =>
  buildTemplateCaption({ scene: SCENE, condition, reference, side: 'right', durationSec: 5, trialId: 't', angleId });

describe('captions', () => {
  it('base scene and OPEN pass lint', () => {
    expect(() => parseBaseScene(SCENE)).not.toThrow();
    const open = mk('OPEN', 'TOPPLE');
    expect(open.statedOutcome).toBe('NONE');
    expect(makeCaptionRecord({ trialId: 't', condition: 'OPEN', caption: open.caption, statedOutcome: 'NONE', statedOutcomeSource: 'BY_CONSTRUCTION', authoredBy: 'TEMPLATE' }).lintFindings).toEqual([]);
  });
  it('a leaking base scene is rejected', () => {
    expect(() => parseBaseScene({ ...SCENE, lighting: 'The box will topple soon.' })).toThrow(/CAPTION_OUTCOME_LEAK/);
    expect(lintText('tilted 20 deg')).toContain('<number>deg');
  });
  it('conditions differ only inside events', () => {
    const a = mk('OPEN', 'TOPPLE').caption, b = mk('GROUNDED', 'TOPPLE').caption, c = mk('CONTRADICTORY', 'TOPPLE').caption;
    for (const x of [b, c]) expect({ ...x, events: 0 }).toEqual({ ...a, events: 0 });
    expect(a.events).not.toEqual(b.events);
  });
  it('GROUNDED follows the oracle; CONTRADICTORY is opposite and only A1/A4', () => {
    expect(mk('GROUNDED', 'TOPPLE').statedOutcome).toBe('TOPPLE');
    expect(mk('GROUNDED', 'RECOVER').statedOutcome).toBe('RECOVER');
    expect(mk('CONTRADICTORY', 'TOPPLE').statedOutcome).toBe('RECOVER');
    expect(() => mk('CONTRADICTORY', 'TOPPLE', 'A2')).toThrow();
    expect(() => mk('CONTRADICTORY', 'TOPPLE', 'A3')).toThrow();
    expect(() => mk('GROUNDED', 'UNKNOWN')).toThrow();
  });
  it('deterministic and hash stable', () => {
    const r = (): string => makeCaptionRecord({ trialId: 't', condition: 'GROUNDED', caption: mk('GROUNDED', 'TOPPLE').caption, statedOutcome: 'TOPPLE', statedOutcomeSource: 'BY_CONSTRUCTION', authoredBy: 'TEMPLATE' }).serializedSha256;
    expect(r()).toBe(r());
  });
  it('schema rejects violations', () => {
    const good = mk('OPEN', 'TOPPLE').caption;
    const bad = (f: (c: typeof good) => void): string[] => { const c = JSON.parse(JSON.stringify(good)) as typeof good; f(c); return validateCaption(c, 5); };
    expect(bad((c) => { c.events[0]!.time_range_sec = '0 to 4'; }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.events[0]!.contained_actions[0]!.action = 'The box moves'; }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.events[0]!.camera_motion[0]!.camera_motion = ['static', 'pan_left']; }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.events[0]!.camera_motion[0]!.camera_motion = ['spin']; }).length).toBeGreaterThan(0);
    expect(bad((c) => { (c.quality as { artifacts: unknown }).artifacts = 'x'; }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.subjects_lifecycle[0]!.subject_id = '<|Subject2|>'; }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.events[0]!.event_description = 'word '.repeat(201); }).length).toBeGreaterThan(0);
    expect(bad((c) => { c.init_frame_visual_description = 'Has <|Subject1|> token'; }).length).toBeGreaterThan(0);
    expect(validateCaption(good, 5)).toEqual([]);
  });
  it('oversized caption refused', () => {
    const c = mk('OPEN', 'TOPPLE').caption;
    c.quality.video_quality = 'x '.repeat(7000);
    expect(() => makeCaptionRecord({ trialId: 't', condition: 'OPEN', caption: c, statedOutcome: 'NONE', statedOutcomeSource: 'BY_CONSTRUCTION', authoredBy: 'TEMPLATE' })).toThrow(/bytes/);
  });
});

describe('reasoner + LLM budget (mock only)', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ponr-llm-'));
  const budget: LlmBudget = { schemaVersion: 1, maxUsd: 1, setBy: 'test', setAt: 'x', models: {}, assumedMaxUsdPerCall: { reasoner: 0.1, judge: 0.1 }, maxCalls: { reasoner: 10, judge: 10 } };
  const good = JSON.stringify({ refined_prompt: JSON.stringify(mk('OPEN', 'TOPPLE').caption) });
  const policy = 'POLICY TEXT';

  it('request carries no angle, dimension, threshold or outcome', () => {
    const u = buildReasonerUserText(5);
    expect(u).not.toMatch(/\d+\s*(deg|°|cm)|threshold|topple|recover|upright/i);
  });
  it('malformed reply triggers exactly one correction; raw replies saved', async () => {
    const llm = new MockLLM(['not json', good]);
    const callsPath = join(dir, 'c1.jsonl');
    const rec = await runReasoner({ ctx: { llm, runMode: 'mock', budget, callsPath }, policyText: policy, policySha256: sha256String(policy), durationSec: 5, startImagePath: 'x.png', trialId: 't', rawDir: dir });
    expect(llm.requests.length).toBe(2);
    expect(rec?.statedOutcomeSource).toBe('UNSET');
    expect(spentUsd(callsPath)).toBeGreaterThan(0);
  });
  it('two failures give null (never hand-fixed)', async () => {
    const llm = new MockLLM(['nope']);
    expect(await runReasoner({ ctx: { llm, runMode: 'mock', budget, callsPath: join(dir, 'c2.jsonl') }, policyText: policy, policySha256: 'x', durationSec: 5, startImagePath: 'x.png', trialId: 't', rawDir: dir })).toBeNull();
    expect(llm.requests.length).toBe(2);
  });
  it('mock LLM refused in a live run', async () => {
    const llm = new MockLLM([good]);
    await expect(runReasoner({ ctx: { llm, runMode: 'live', budget, callsPath: join(dir, 'c3.jsonl') }, policyText: policy, policySha256: 'x', durationSec: 5, startImagePath: 'x.png', trialId: 't', rawDir: dir })).rejects.toThrow(/mock/);
  });
  it('budget refusals', () => {
    expect(() => loadBudget(join(dir, 'missing.json'))).toThrow(/missing/);
    expect(() => assertCanSpend({ ...budget, assumedMaxUsdPerCall: { reasoner: null, judge: 0.1 } }, join(dir, 'c4.jsonl'), 'reasoner', 1)).toThrow(/not set/);
    expect(() => assertCanSpend({ ...budget, maxUsd: 0.1 }, join(dir, 'c4.jsonl'), 'reasoner', 1)).toThrow(/exceeded/);
    expect(computeCost(budget, 'm', 'JUDGE')).toEqual({ costUsd: 0.1, basis: 'ASSUMED_MAX' });
    writeFileSync(join(dir, 'b.json'), JSON.stringify(budget));
    expect(loadBudget(join(dir, 'b.json')).maxUsd).toBe(1);
  });
});
