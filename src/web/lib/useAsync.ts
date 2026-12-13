import { useEffect, useState } from 'react';

export type Async<T> = { state: 'loading' } | { state: 'error'; error: string } | { state: 'ready'; data: T };

export function useAsync<T>(fn: () => Promise<T>, deps: ReadonlyArray<unknown>, keepPrevious = false): Async<T> {
  const [s, setS] = useState<Async<T>>({ state: 'loading' });
  useEffect(() => {
    let live = true;
    if (!keepPrevious) setS({ state: 'loading' });
    fn().then((data) => { if (live) setS({ state: 'ready', data }); }, (e: unknown) => { if (live) setS({ state: 'error', error: e instanceof Error ? e.message : String(e) }); });
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return s;
}
