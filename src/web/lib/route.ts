import { useEffect, useState } from 'react';
import { RunMode } from '../../core/schemas/common';
import type { RunRef } from './api';

export const VIEWS = ['overview', 'experiment', 'run', 'physics', 'lab', 'review', 'results', 'explorer'] as const;
export type View = (typeof VIEWS)[number];
export interface Route { run: RunRef | null; view: View }

/** Hash routes: #/<mode>/<runId>/<view>. The mode is part of the URL and is sent to the API with every request. */
export function parseHash(h: string): Route {
  const [, mode, runId, view] = h.replace(/^#/, '').split('/');
  const m = RunMode.safeParse(mode);
  const v = (VIEWS as readonly string[]).includes(view ?? '') ? (view as View) : 'overview';
  return { run: m.success && runId ? { mode: m.data, runId } : null, view: v };
}
export const hashFor = (run: RunRef, view: View): string => `#/${run.mode}/${run.runId}/${view}`;

export function useRoute(): Route {
  const [r, setR] = useState<Route>(() => parseHash(window.location.hash));
  useEffect(() => {
    const f = (): void => setR(parseHash(window.location.hash));
    window.addEventListener('hashchange', f);
    return () => window.removeEventListener('hashchange', f);
  }, []);
  return r;
}
