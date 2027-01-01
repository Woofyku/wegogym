/** Régularité : une case par jour sur les dernières semaines, plus foncée quand la séance est plus longue. Fonctions pures. */
import { addDays } from './planning';
import { weekStartOf } from './stats';
import type { Run, Session } from './types';

export const CONSISTENCY_WEEKS = 12;
/** 0 = rien, puis de plus en plus de séries ; une course seule compte comme une petite séance. */
export type Level = 0 | 1 | 2 | 3 | 4;

export interface Consistency {
  /** De la plus ancienne à cette semaine ; lundi → dimanche. `level` null = pas encore arrivé. */
  weeks: { start: string; days: { date: string; level: Level | null }[] }[];
  /** Jours actifs sur la période. */
  active: number;
}

const levelOf = (sets: number): Level => (sets >= 20 ? 4 : sets >= 14 ? 3 : sets >= 8 ? 2 : 1);

export function consistency(sessions: readonly Session[], runs: readonly Run[], today: string, weeks = CONSISTENCY_WEEKS): Consistency {
  const sets = new Map<string, number>();
  for (const s of sessions) if (s.date) sets.set(s.date, (sets.get(s.date) ?? 0) + s.exercises.reduce((n, e) => n + e.sets.filter((x) => x.kind === 'work').length, 0));
  for (const r of runs) if (!sets.has(r.date)) sets.set(r.date, 0);
  const first = addDays(weekStartOf(today), -7 * (weeks - 1));
  let active = 0;
  const out = Array.from({ length: weeks }, (_, w) => {
    const start = addDays(first, 7 * w);
    return {
      start,
      days: Array.from({ length: 7 }, (_, d) => {
        const date = addDays(start, d);
        const n = sets.get(date);
        if (n !== undefined && date <= today) active++;
        return { date, level: date > today ? null : n === undefined ? (0 as const) : levelOf(n) };
      }),
    };
  });
  return { weeks: out, active };
}

/** Semaines d'affilée avec au moins une séance ou une course ; celle en cours ne casse rien tant qu'elle n'est pas finie. */
export function weekStreak(sessions: readonly Session[], runs: readonly Run[], today: string): number {
  const weeks = new Set([...sessions.flatMap((s) => (s.date && s.date <= today ? [s.date] : [])), ...runs.filter((r) => r.date <= today).map((r) => r.date)].map(weekStartOf));
  let at = weekStartOf(today);
  if (!weeks.has(at)) at = addDays(at, -7);
  let n = 0;
  for (; weeks.has(at); at = addDays(at, -7)) n++;
  return n;
}
