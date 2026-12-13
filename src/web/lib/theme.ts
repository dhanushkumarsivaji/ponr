import { useEffect, useState } from 'react';

export type Theme = 'light' | 'dark';
const KEY = 'ponr-theme';

export function initialTheme(): Theme {
  const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(KEY) : null;
  if (saved === 'light' || saved === 'dark') return saved;
  return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}
export function applyTheme(t: Theme): void {
  document.documentElement.setAttribute('data-theme', t);
}
export function useTheme(): [Theme, () => void] {
  const [t, setT] = useState<Theme>(() => initialTheme());
  useEffect(() => { applyTheme(t); localStorage.setItem(KEY, t); }, [t]);
  return [t, () => setT((x) => (x === 'dark' ? 'light' : 'dark'))];
}
