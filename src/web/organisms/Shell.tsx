import type { JSX, ReactNode } from 'react';
import { hashFor, type View } from '../lib/route';
import { useTheme } from '../lib/theme';
import { api, type RunRef } from '../lib/api';
import { useAsync } from '../lib/useAsync';

const STEPS: Array<{ v: View; label: string; icon: string }> = [
  { v: 'overview', label: 'Setup', icon: '◈' }, { v: 'physics', label: 'Measure', icon: '⌁' },
  { v: 'run', label: 'Reason', icon: '✳' }, { v: 'experiment', label: 'Simulate', icon: '▦' },
  { v: 'review', label: 'Verify', icon: '◉' }, { v: 'results', label: 'Results', icon: '↗' },
];

export function Shell({ run, view, children }: { run: RunRef | null; view: View; children: ReactNode }): JSX.Element {
  const [theme, toggle] = useTheme();
  const reviewOnly = view === 'review' && run !== null;
  const runs = useAsync(() => reviewOnly ? Promise.resolve([]) : api.runs(), [run?.mode, run?.runId, reviewOnly]);
  const readiness = useAsync(() => reviewOnly ? Promise.resolve(null) : api.readiness(), [reviewOnly]);
  const advanced = view === 'lab' || view === 'explorer';
  const readinessLabel = readiness.state === 'ready'
    ? readiness.data?.reactorConfigured && readiness.data?.llmConfigured ? 'Providers ready' : 'Provider setup'
    : 'Checking providers';
  return (
    <div className={`app-frame${reviewOnly ? ' review-frame' : ''}`} data-theme={theme}>
      {!reviewOnly ? <aside className="app-sidebar">
        <a className="app-brand" href="#/"><span className="brand-mark">P</span><span><b>ponr<span>.</span></b><small>PHYSICS RESEARCH LAB</small></span></a>
        <div className="side-divider" />
        {run ? <>
          <label className="side-label" htmlFor="run-select">ACTIVE EXPERIMENT</label>
          <select id="run-select" className="run-select" value={`${run.mode}/${run.runId}`} onChange={(e) => { const [mode, ...rest] = e.target.value.split('/'); if (mode && rest.length) window.location.hash = hashFor({ mode: mode as RunRef['mode'], runId: rest.join('/') }, 'overview'); }}>
            {runs.state === 'ready' ? runs.data.map((r) => <option key={`${r.mode}/${r.runId}`} value={`${r.mode}/${r.runId}`}>{r.runId} · {r.mode}</option>) : <option value={`${run.mode}/${run.runId}`}>{run.runId}</option>}
          </select>
          <div className="side-run-meta"><span className={`mode-dot mode-${run.mode}`} />{run.mode === 'mock' ? 'Demo mode' : run.mode === 'live' ? 'Real experiment' : 'Replay'}<a href="#/" aria-label="All experiments">⌂</a></div>
          <nav className="side-nav" aria-label="Experiment workflow"><span className="side-label">WORKSPACE</span>
            {STEPS.map((s, i) => <a key={s.v} href={hashFor(run, s.v)} className={`side-link${s.v === view ? ' side-current' : ''}`} aria-current={s.v === view ? 'page' : undefined}><span className="side-icon">{s.icon}</span><span>{s.label}</span>{s.v === view ? <span className="side-step">{i + 1}/6</span> : null}</a>)}
          </nav>
          <div className="side-advanced"><span className="side-label">ADVANCED</span><a className={`side-link${view === 'explorer' ? ' side-current' : ''}`} href={hashFor(run, 'explorer')}><span className="side-icon">⌘</span>Evidence ledger</a><a className={`side-link${view === 'lab' ? ' side-current' : ''}`} href={hashFor(run, 'lab')}><span className="side-icon">▤</span>Comparison lab</a></div>
        </> : <>
          <span className="side-label">YOUR WORKSPACE</span><a className="side-link side-current" href="#/"><span className="side-icon">⌂</span>Experiments</a>
          <div className="side-note"><span className="side-label">PROVIDER READINESS</span><div className="readiness-mini"><i className={readiness.state === 'ready' && readiness.data?.reactorConfigured ? 'ready' : ''} />Reactor</div><div className="readiness-mini"><i className={readiness.state === 'ready' && readiness.data?.llmConfigured ? 'ready' : ''} />Reasoning model</div><small>Keys are checked on the server. Values are never displayed.</small></div>
        </>}
        <div className="sidebar-bottom"><div className="local-badge"><span className="local-pulse" />LOCAL WORKSPACE</div><button type="button" onClick={toggle} className="theme-switch">{theme === 'dark' ? '☀' : '☾'} <span>{theme === 'dark' ? 'Light appearance' : 'Dark appearance'}</span></button></div>
      </aside> : null}
      <div className="app-main-column">
        <header className="app-header">
          <div className="header-crumb">{run ? <><span>EXPERIMENT</span><b>{reviewOnly ? 'Evidence review' : run.runId}</b><span className={`header-mode mode-text-${run.mode}`}>{run.mode === 'mock' ? 'DEMO' : run.mode.toUpperCase()}</span></> : <><span>POINT OF NO RETURN</span><b>Experiment workspace</b></>}</div>
          <div className="header-actions">{run && !reviewOnly ? <span className={`provider-pill ${readiness.state === 'ready' && readiness.data?.reactorConfigured ? 'provider-ok' : 'provider-info'}`}><i />{readinessLabel}</span> : null}{reviewOnly ? <span className="review-protect">◉ Reference-withheld review</span> : null}<button type="button" onClick={toggle} className="icon-button" aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}>{theme === 'dark' ? '☀' : '☾'}</button></div>
        </header>
        {run && !reviewOnly ? <div className="mobile-step-nav" aria-label="Experiment steps">{STEPS.map((s) => <a key={s.v} href={hashFor(run, s.v)} className={view === s.v ? 'active' : ''}>{s.label}</a>)}</div> : null}
        {reviewOnly ? <div className="review-top"><a href={hashFor(run, 'experiment')}>← Exit review</a><span>Private observation workspace · Clip labels are withheld</span></div> : null}
        <main id="main" className={`workspace-content${advanced ? ' advanced-page' : ''}${run ? ' has-run' : ''}`}>{children}</main>
      </div>
    </div>
  );
}
