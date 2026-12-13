import { StrictMode, type JSX } from 'react';
import { createRoot } from 'react-dom/client';
import { Shell } from './organisms/Shell';
import { useRoute } from './lib/route';
import { ExperimentView } from './views/Experiment';
import { GuidedView } from './views/Guided';
import { Landing } from './views/Landing';
import { ExplorerView } from './views/Explorer';
import { LabView } from './views/Lab';
import { OverviewView } from './views/Overview';
import { PhysicsView } from './views/Physics';
import { ResultsView } from './views/Results';
import { ReviewView } from './views/Review';
import { applyTheme, initialTheme } from './lib/theme';
import './styles.css';

applyTheme(initialTheme());

function App(): JSX.Element {
  const { run, view } = useRoute();
  return (
    <Shell key={run ? `${run.mode}/${run.runId}/${view === 'review'}` : 'home'} run={run} view={view}>
      {!run ? <Landing /> : view === 'overview' ? <OverviewView run={run} />
        : view === 'experiment' ? <ExperimentView run={run} />
        : view === 'run' ? <GuidedView run={run} />
        : view === 'physics' ? <PhysicsView run={run} />
        : view === 'lab' ? <LabView run={run} />
        : view === 'review' ? <ReviewView run={run} />
        : view === 'results' ? <ResultsView run={run} />
        : <ExplorerView run={run} />}
    </Shell>
  );
}

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);
