import { useEffect, useState } from 'react';

/** Routage par hash (#/exercises/lib-bench-press) : marche hors ligne et dans un sous-dossier GitHub Pages. */
export interface Route {
  path: string[];
}

/** Un morceau d'adresse mal écrit (lien reçu, abîmé) reste tel quel au lieu de bloquer l'appli. */
const decoded = (s: string): string => {
  try {
    return decodeURIComponent(s);
  } catch {
    return s;
  }
};
const parse = (hash: string): Route => ({ path: hash.replace(/^#\/?/, '').split('/').filter(Boolean).map(decoded) });

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parse(window.location.hash));
  useEffect(() => {
    const on = () => setRoute(parse(window.location.hash));
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

export const href = (...path: string[]): string => `#/${path.map(encodeURIComponent).join('/')}`;
export const go = (...path: string[]): void => {
  window.location.hash = href(...path);
};
export const back = (fallback: string[] = []): void => {
  if (window.history.length > 1) window.history.back();
  else go(...fallback);
};
