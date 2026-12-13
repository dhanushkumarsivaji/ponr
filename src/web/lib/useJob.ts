import { useCallback, useState } from 'react';
import { getJob, postAction, type JobState, type RunRef } from './api';

/** Starts a server action and polls it until it finishes. One at a time per hook. */
export function useJob(run: Pick<RunRef, 'mode' | 'runId'>, onFinished?: () => void): { job: JobState | null; error: string | null; busy: boolean; start: (action: string, params: unknown, target?: Pick<RunRef, 'mode' | 'runId'>) => Promise<boolean> } {
  const [job, setJob] = useState<JobState | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const start = useCallback(async (action: string, params: unknown, target?: Pick<RunRef, 'mode' | 'runId'>) => {
    setBusy(true); setError(null); setJob(null);
    try {
      const id = await postAction(target ?? run, action, params);
      for (;;) {
        const j = await getJob(id);
        setJob(j);
        if (j.status !== 'running') return j.status === 'done';
        await new Promise((r) => setTimeout(r, 700));
      }
    } catch (e) { setError(e instanceof Error ? e.message : String(e)); return false; }
    finally { setBusy(false); onFinished?.(); }
  }, [run.mode, run.runId, onFinished]);
  return { job, error, busy, start };
}
