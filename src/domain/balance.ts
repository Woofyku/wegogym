/** Équilibre pousser / tirer : séries de travail par sens, sur les quatre dernières semaines. Fonctions pures. */
import { addDays } from './planning';
import type { Exercise, Muscle, Session } from './types';

export const BALANCE_WEEKS = 4;
const PUSH: ReadonlySet<Muscle> = new Set<Muscle>(['chest', 'front_delts', 'side_delts', 'triceps']);
/** L'arrière d'épaule tire : il travaille avec le dos. */
const PULL: ReadonlySet<Muscle> = new Set<Muscle>(['lats', 'upper_back', 'traps', 'rear_delts', 'biceps']);

export interface Balance {
  push: number;
  pull: number;
}

/** Seul le muscle principal compte. null si rien n'a été poussé ni tiré. */
export function pushPull(sessions: readonly Session[], exercises: readonly Exercise[], today: string): Balance | null {
  const muscle = new Map(exercises.map((e) => [e.id, e.muscle]));
  const from = addDays(today, 1 - 7 * BALANCE_WEEKS);
  const out: Balance = { push: 0, pull: 0 };
  for (const s of sessions) {
    if (s.date === null || s.date < from || s.date > today) continue;
    for (const e of s.exercises) {
      const m = muscle.get(e.exerciseId);
      if (!m) continue;
      const side = PUSH.has(m) ? 'push' : PULL.has(m) ? 'pull' : null;
      if (side) out[side] += e.sets.filter((x) => x.kind === 'work').length;
    }
  }
  return out.push + out.pull > 0 ? out : null;
}
