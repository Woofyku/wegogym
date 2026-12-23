import { useEffect, useState, useSyncExternalStore } from 'react';

/** Chrono de repos : il continue quand on change d'exo ou d'écran. L'heure de fin fait foi, pas un compteur. */
interface Rest {
  endsAt: number;
  total: number;
}
let rest: Rest | null = null;
const listeners = new Set<() => void>();
const set = (r: Rest | null): void => {
  rest = r;
  listeners.forEach((l) => l());
};
const subscribe = (l: () => void): (() => void) => {
  listeners.add(l);
  return () => listeners.delete(l);
};

export const startRest = (seconds: number): void => set({ endsAt: Date.now() + seconds * 1000, total: seconds });
export const stopRest = (): void => set(null);
export const addRest = (seconds: number): void => {
  if (rest) set({ endsAt: Math.max(Date.now(), rest.endsAt) + seconds * 1000, total: Math.max(rest.total, Math.round((Math.max(Date.now(), rest.endsAt) - Date.now()) / 1000) + seconds) });
};

/** « 1:05 » */
export const clock = (s: number): string => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Temps restant en secondes (0 = repos fini), null si aucun chrono. Vibre une fois à la fin. */
export function useRest(): { left: number; total: number } | null {
  const r = useSyncExternalStore(subscribe, () => rest);
  const [, tick] = useState(0);
  useEffect(() => {
    if (!r) return;
    let done = r.endsAt <= Date.now();
    const t = setInterval(() => {
      tick((n) => n + 1);
      if (!done && r.endsAt <= Date.now()) {
        done = true;
        navigator.vibrate?.([200, 100, 200]);
      }
      // la fin reste affichée une minute, puis disparaît
      if (r.endsAt <= Date.now() - 60_000) stopRest();
    }, 250);
    return () => clearInterval(t);
  }, [r]);
  return r && { left: Math.max(0, Math.ceil((r.endsAt - Date.now()) / 1000)), total: r.total };
}
