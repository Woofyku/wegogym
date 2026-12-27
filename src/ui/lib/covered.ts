import { useSyncExternalStore } from 'react';

/** Les feuilles ouvertes : tant qu'une figure 3D est derrière l'une d'elles, rien ne sert de la dessiner. */
let sheets = 0;
const listeners = new Set<() => void>();
const change = (by: number): void => { sheets += by; listeners.forEach((f) => f()); };

/** À l'ouverture d'une feuille ; rend de quoi la refermer. */
export function cover(): () => void {
  change(1);
  return () => change(-1);
}

const subscribe = (f: () => void): (() => void) => { listeners.add(f); return () => { listeners.delete(f); }; };
export const isCovered = (): boolean => sheets > 0;
export const useCovered = (): boolean => useSyncExternalStore(subscribe, isCovered);
