import { useEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { move } from './lib/move';

/** Routage par hash (#/exercises/lib-bench-press) : marche hors ligne et dans un sous-dossier. */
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

/* Chaque page de l'historique du navigateur porte un numéro : on sait si on avance ou si on revient, et on retrouve la page comme on l'avait laissée. */
let page = 0;
const scrolls = new Map<number, number>();
const kept = new Map<string, unknown>();

const numberOf = (): number | null => {
  const n: unknown = (window.history.state as { page?: unknown } | null)?.page;
  return typeof n === 'number' ? n : null;
};
const mark = (n: number): void => {
  page = n;
  window.history.replaceState({ page: n }, '');
};

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => {
    scrolls.clear();
    kept.clear();
    mark(numberOf() ?? page + 1);
    return parse(window.location.hash);
  });
  const shown = useRef(route);
  useEffect(() => {
    window.history.scrollRestoration = 'manual';
    const on = () => {
      const from = page;
      const known = numberOf();
      scrolls.set(from, window.scrollY);
      mark(known ?? Math.max(from, page) + 1);
      const next = parse(window.location.hash);
      const before = shown.current;
      // d'un mois à l'autre, l'écran reste : seules les couleurs du corps changent
      const same = before.path[0] === 'month' && next.path[0] === 'month' && before.path.length === next.path.length;
      const show = () => {
        shown.current = next;
        flushSync(() => setRoute(next));
        if (!same) window.scrollTo(0, (known !== null && scrolls.get(known)) || 0);
      };
      if (same) show();
      else move(before.path, next.path, page < from, show);
    };
    window.addEventListener('hashchange', on);
    return () => window.removeEventListener('hashchange', on);
  }, []);
  return route;
}

/** Un état retrouvé en revenant sur la page (une recherche, un filtre) ; tout neuf quand on y arrive par un lien. Sans `name`, un état ordinaire. */
export function useKept<T>(name: string | undefined, initial: T | (() => T)): [T, (v: T) => void] {
  const [key] = useState(() => (name ? `${page}:${name}` : null));
  const [value, setValue] = useState<T>(() => (key !== null && kept.has(key) ? (kept.get(key) as T) : initial instanceof Function ? initial() : initial));
  return [value, (v) => {
    if (key !== null) kept.set(key, v);
    setValue(() => v);
  }];
}

export const href = (...path: string[]): string => `#/${path.map(encodeURIComponent).join('/')}`;
export const go = (...path: string[]): void => {
  window.location.hash = href(...path);
};
/** Comme `go`, sans laisser la page d'où l'on part dans l'historique. */
export const swap = (...path: string[]): void => window.location.replace(href(...path));
export const back = (fallback: string[] = []): void => {
  if (window.history.length > 1) window.history.back();
  else go(...fallback);
};
