// Static, self-contained report.html: no external scripts, fonts or styles. Relative links to local evidence.
import { existsSync, readFileSync } from 'node:fs';
import { readJson, writeFileAtomic } from './fsio';
import { loadBatch, loadCaption, loadTrialInput, loadFrozenProtocol, loadOracle, protocolShaPath } from './layout';
import { listAttempts } from './attempts';
import { writeLedger } from './ledger';
import { LIMITATIONS } from './limitations';
import type { Run } from './runDir';
import type { TrialResult } from './schemas/result';
import { FramesFile, framesFilePath } from '../eval/frames';
import type { AngleId, Condition } from './schemas/common';

const esc = (s: unknown): string => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c] as string);
const ANGLES: AngleId[] = ['A1', 'A2', 'A3', 'A4'];
const CONDS: Array<Exclude<Condition, 'CONTRADICTORY'>> = ['OPEN', 'REASONER', 'GROUNDED'];

const CSS = `:root{--bg:#f6f7f9;--fg:#15202b;--mut:#5b6773;--line:#d5dae0;--ok:#146c43;--bad:#a61e2d;--unk:#8a5a00;--inv:#5a3d99;--card:#fff}
@media (prefers-color-scheme:dark){:root{--bg:#10161c;--fg:#e8edf2;--mut:#9aa7b4;--line:#2c3743;--card:#17202a;--ok:#4cc38a;--bad:#ff7b87;--unk:#f0b35a;--inv:#b79cff}}
body{font:15px/1.5 system-ui,Segoe UI,Arial,sans-serif;background:var(--bg);color:var(--fg);margin:0;padding:24px;max-width:1400px;margin-inline:auto}
h1{font-size:1.5rem;margin:.2rem 0}h2{font-size:1.15rem;margin:2rem 0 .6rem;border-bottom:1px solid var(--line);padding-bottom:.3rem}
.banner{padding:10px 14px;border-radius:6px;font-weight:600;margin:10px 0}.banner.live{background:#e3f3ea;color:#0b4a2b}.banner.mock{background:#fde8c8;color:#7a4300;border:2px dashed #b36b00}.banner.replay{background:#e6e6fa;color:#333}
table{border-collapse:collapse;width:100%;background:var(--card)}th,td{border:1px solid var(--line);padding:6px 8px;vertical-align:top;font-size:13px}th{background:var(--bg);text-align:left}
.cell video{width:100%;max-width:300px;background:#000}.strip{display:flex;gap:2px;flex-wrap:wrap}.strip img{width:48px;height:auto;border:1px solid var(--line)}
.chip{display:inline-block;padding:1px 7px;border-radius:10px;border:1px solid currentColor;font-size:12px;margin:1px 2px 1px 0;white-space:nowrap}
.CONSISTENT,.VALID,.PRESERVED,.ADHERED{color:var(--ok)}.CONTRADICTION,.NOT_ADHERED{color:var(--bad)}.UNKNOWN,.UNCERTAIN,.NOT_MEASURED,.NOT_APPLICABLE{color:var(--unk)}.INVALID,.NOT_PRESERVED{color:var(--inv)}
.mut{color:var(--mut)}.card{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:10px 14px;margin:8px 0}code{font-size:12px;word-break:break-all}details summary{cursor:pointer}`;

const chip = (label: string, v: string): string => `<span class="chip ${esc(v)}" title="${esc(label)}">${esc(label)}: ${esc(v)}</span>`;

function cell(run: Run, r: TrialResult | undefined): string {
  if (!r) return '<div class="mut">not planned</div>';
  if (r.excludedReason) return `<div class="chip UNKNOWN">EXCLUDED (planned, unattempted)</div><div class="mut">${esc(r.excludedReason)}</div>`;
  const att = listAttempts(run, r.trialId).find((a) => a.accepted);
  let media = '<div class="mut">no accepted clip (unattempted or failed)</div>';
  if (att?.clipPath) {
    const ff = existsSync(framesFilePath(run, att)) ? readJson(framesFilePath(run, att), FramesFile) : null;
    const isMockPlaceholder = ff?.synthetic ?? false;
    media = isMockPlaceholder ? '<div class="chip UNKNOWN">synthetic mock placeholder (not a video)</div>' : `<video controls preload="none" src="${esc(att.clipPath)}"></video>`;
    if (ff) media += `<div class="strip">${ff.strip.map((s) => `<img alt="frame ${s.index}" src="trials/${esc(r.trialId)}/attempts/${att.attemptNumber}/${esc(s.path)}">`).join('')}</div>`;
  }
  const cap = loadCaption(run, r.trialId);
  const ev = cap ? ((cap.structuredCaption as { events?: Array<{ event_description?: string }> }).events?.[0]?.event_description ?? '') : '';
  return `<div class="cell">${media}
<div>${chip('observed', r.observed)}${chip('start', r.startState)}${chip('validity', r.validity)}${chip('verdict', r.verdict)}${chip('adherence', r.captionAdherence)}</div>
<div class="mut">class ${esc(r.validityClass)}${r.validityReasons.length ? ': ' + esc(r.validityReasons.join(', ')) : ''}</div>
${r.physicalAnomalies.length ? `<div>${r.physicalAnomalies.map((x) => chip('anomaly', x)).join('')}</div>` : ''}
<div class="mut">reference ${esc(r.reference)} · caption states ${esc(r.captionStatedOutcome)} · source ${esc(r.sourceMode ?? 'none')} · attempts counted ${r.attemptsCounted}</div>
<div class="mut">verdict reason: ${esc(r.verdictReason)}${r.captionCorrectness ? ' · caption correctness ' + esc(r.captionCorrectness) : ''}</div>
<details><summary>caption event text</summary><div>${esc(ev)}</div><div class="mut">flags: ${esc(r.provenanceFlags.join(', '))}</div></details></div>`;
}

export function renderReport(run: Run, rows: TrialResult[], summaryJson: ReturnType<typeof writeLedger>['summary']): string {
  const protocol = loadFrozenProtocol(run);
  const oracle = loadOracle(run);
  const protoSha = readFileSync(protocolShaPath(run), 'utf8').trim();
  const find = (c: Condition, a: AngleId, group = 'PRIMARY'): TrialResult | undefined => rows.find((r) => r.condition === c && r.angleId === a && r.group === group);
  const synthetic = Boolean(protocol.syntheticExploratory);
  const angles = synthetic ? ANGLES.filter((a) => a === 'A1' || a === 'A4') : ANGLES;
  const banner = synthetic
    ? '<div class="banner live">SYNTHETIC CONDITIONING · Exploratory study with real FastPAN2 inference and idealized physics references</div>'
    : run.info.mode === 'live'
    ? '<div class="banner live">LIVE RUN — results are FastPAN2 evidence (source mode shown per trial: live or live-manual)</div>'
    : run.info.mode === 'mock'
      ? '<div class="banner mock">MOCK RUN — SYNTHETIC test fixtures. These are NOT FastPAN2 results and validate the harness only.</div>'
      : '<div class="banner replay">REPLAY — read-only offline copy of a live run. Not a new result.</div>';
  const realRow = angles.map((a) => {
    const c = loadTrialInput(run, protocol, a);
    const o = oracle.find((x) => x.angleId === a);
    if (!c) return '<td class="mut">no capture</td>';
    if (!('captureValid' in c)) {
      return `<td><img alt="synthetic start frame ${a}" style="width:100%;max-width:300px" src="${esc(c.startImagePath)}"><div>Controlled ${c.signedAngleDeg.toFixed(3)}° · ideal reference ${esc(o?.reference ?? '?')}</div></td>`;
    }
    return `<td><img alt="real start frame ${a}" style="width:100%;max-width:300px" src="${esc(c.startImagePath)}"><div>${chip('real outcome', c.realObservedOutcome)}${chip('capture valid', String(c.captureValid))}</div>
<div class="mut">measured ${o ? o.signedMeasuredAngleDeg.toFixed(2) : '?'}° (interval ${o ? o.angleIntervalDeg.map((x) => x.toFixed(1)).join('–') : '?'}) · reference ${esc(o?.reference ?? '?')}</div></td>`;
  }).join('');
  const matrix = `<table><thead><tr><th>Source</th>${angles.map((a) => `<th>${a} (target ${protocol.targetAngleDeg[a].toFixed(2)}°)</th>`).join('')}</tr></thead><tbody>
<tr><th>${synthetic ? 'SYNTHETIC STARTS' : 'REAL'}</th>${realRow}</tr>
${CONDS.map((c) => `<tr><th>${c}</th>${angles.map((a) => `<td>${cell(run, find(c, a))}</td>`).join('')}</tr>`).join('\n')}</tbody></table>`;
  const countsRows = Object.entries(summaryJson.trialLevel).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('');
  const attemptRows = Object.entries(summaryJson.attempts.byStatus).map(([k, v]) => `<tr><td>${esc(k)}</td><td>${v} of ${summaryJson.attempts.counted} counted</td></tr>`).join('');
  const condTable = (['OPEN', 'REASONER', 'GROUNDED'] as const).map((c) => {
    const x = summaryJson.primary[c];
    return `<tr><th>${c}</th><td>${x.planned}</td><td>${x.authorized}</td><td>${x.attempted}</td><td>${x.completed}</td><td>${x.valid} of ${x.completed}</td><td>${x.invalid} of ${x.completed}</td><td>${x.validityUnknown} of ${x.completed}</td><td>${x.consistent} of ${x.valid}</td><td>${x.contradiction} of ${x.valid}</td><td>${x.verdictUnknown} of ${x.valid}</td><td>${esc(Object.entries(x.flipPatternBySeed).map(([s, p]) => `seed ${s}: ${p}`).join('; '))}</td></tr>`;
  }).join('');
  const b3 = rows.filter((r) => r.group === 'CONTRADICTION_STRETCH');
  const cs = summaryJson.contradictionStretch;
  const stretch = `<h2>Intentional contradiction (not part of the primary evaluation)</h2>${b3.length === 0 ? '<p class="mut">No contradictory-caption trials planned or run.</p>' :
    `<p>CONTRADICTORY captions state the opposite of the physics reference at A1 and A4. Say only: “At these angles, with this caption wording, the clip followed X.”</p>
<table><tr>${b3.map((r) => `<th>${r.angleId}</th>`).join('')}</tr><tr>${b3.map((r) => `<td>${cell(run, r)}</td>`).join('')}</tr></table>
${cs ? `<p>Planned ${cs.planned}; completed ${cs.completed} of ${cs.planned} planned; followed caption ${cs.followedCaption} of ${cs.completed}; followed start state ${cs.followedStartState} of ${cs.completed}; neither ${cs.neither} of ${cs.completed}; not decisive ${cs.notDecisive} of ${cs.planned}.</p>` : ''}`}`;
  const batchRows = protocol.batches.map((b) => { const fb = loadBatch(run, b.batchId); return `<tr><td>${b.batchId}</td><td>${fb ? 'frozen' : 'not frozen'}</td><td>${fb ? fb.trials.length : 0} of ${b.trialIds.length} trials${fb && fb.excluded.length ? ', ' + fb.excluded.length + ' excluded' : ''}</td><td><code>${esc(summaryJson.hashes.batchResultsSha256[b.batchId] ?? '—')}</code></td></tr>`; }).join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>PONR report — ${esc(run.info.runId)}</title><style>${CSS}</style></head><body>
<h1>PONR — Point of No Return</h1><div class="mut">Physics-Grounded Reasoning for World Models · Measure. Reason. Simulate. Verify.</div>
${banner}
<div class="card"><b>Run</b> <code>${esc(run.info.runId)}</code> · mode <b>${esc(run.info.mode)}</b> · protocol hash <code>${esc(protoSha)}</code> · authorized attempt cap ${summaryJson.attempts.authorizedCap} · counted attempts ${summaryJson.attempts.counted} of ${summaryJson.attempts.authorizedCap} cap</div>
<h2>Box and physical boundary</h2><div class="card">Box ${protocol.box.widthCm} × ${protocol.box.heightCm} cm (±${protocol.box.dimensionUncertaintyCm} cm), lean ${esc(protocol.box.leanDirection)}. Critical angle θc = atan(w/h) = <b>${protocol.thresholdDeg.toFixed(3)}°</b>, interval ${protocol.thresholdIntervalDeg.map((x) => x.toFixed(3)).join('–')}°. Delta ${protocol.deltaDeg}°. Duration ${protocol.clipDurationSec}s.
<div class="mut">${synthetic ? 'Angles are renderer inputs. References assume an ideal rigid, uniform rectangle with a fixed pivot and release from rest.' : 'Measured angles and references are shown under each REAL cell. Reference UNKNOWN means the measurement interval overlapped the threshold or an assumption was unsupported.'}</div></div>
<h2>Experiment matrix</h2>${matrix}
<h2>Counts — attempt level</h2><table><tr><th>Status</th><th>Count</th></tr>${attemptRows}</table>
<h2>Counts — trial level (primary group; each figure is n of N with the denominator named)</h2><table><tr><th>Measure</th><th>Value</th></tr>${countsRows}</table>
<h2>Counts by condition (primary)</h2><table><tr><th>Condition</th><th>Planned</th><th>Authorized</th><th>Attempted</th><th>Completed</th><th>Valid</th><th>Invalid</th><th>Validity unknown</th><th>Consistent</th><th>Contradiction</th><th>Verdict unknown</th><th>Flip pattern</th></tr>${condTable}</table>
<p class="mut">Groups are never added together. Early-frame jumps count as initial-condition failures (INVALID), not as physics contradictions.</p>
<h2>Batches</h2><table><tr><th>Batch</th><th>State</th><th>Trials</th><th>Results hash</th></tr>${batchRows}</table>
<p>Primary results hash <code>${esc(summaryJson.hashes.primaryResultsSha256)}</code></p>
${stretch}
<h2>Limitations</h2><ol>${LIMITATIONS.map((l) => `<li>${esc(l)}</li>`).join('')}</ol>
<h2>Prior art and attribution</h2><ul><li>FlipTest, arXiv:2611.19822 (Google DeepMind) — boundary minimal pairs and control group layout.</li><li>GeoFlip arXiv:2610.42002 · PhysResponse arXiv:2611.24419 · WorldTruth arXiv:2612.11851 · CureWM arXiv:2610.09134</li><li>PAN 2, arXiv:2611.38268 (IFM). Reasoner policy: Apache-2.0, github.com/ifm-ai/PAN2 (unchanged, pinned commit).</li></ul>
<p class="mut">Pilot experiment and developer toolkit. Not a benchmark, not a safety tool. Review is “reference-label withheld”, not blind.</p>
</body></html>`;
}

export function writeReport(run: Run): string {
  const { rows, summary } = writeLedger(run);
  const html = renderReport(run, rows, summary);
  writeFileAtomic(run.path('report.html'), html);
  return run.path('report.html');
}
