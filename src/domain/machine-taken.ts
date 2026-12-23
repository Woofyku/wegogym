/** Machine prise : quoi faire à la place, pour le même muscle. Fonction pure. */
import { equipmentGroup } from './format';
import { compareSessions, lastHeavySets, type LastHeavySets } from './stats';
import type { Exercise, Session } from './types';

export interface Substitute {
  exercise: Exercise;
  /** Dernières séries lourdes sur cet exo, null s'il n'a jamais été fait. */
  last: LastHeavySets | null;
}

/**
 * Les `n` meilleurs remplaçants : même muscle principal, d'abord ceux déjà faits (on connaît son poids),
 * puis ceux qui n'occupent pas le même type de matériel, puis ceux qui sollicitent les mêmes muscles d'appui.
 */
export function substitutes(ex: Exercise, all: readonly Exercise[], history: readonly Session[], exclude: readonly string[] = [], n = 3): Substitute[] {
  if (ex.muscle === null) return [];
  const skip = new Set([ex.id, ...exclude]);
  // rang de la dernière séance de chaque exo : le plus récent passe devant à égalité
  const seen = new Map<string, number>();
  [...history].sort(compareSessions).forEach((s, i) => s.exercises.forEach((e) => e.sets.some((x) => x.kind === 'work' && (x.weight !== null || x.reps !== null)) && seen.set(e.exerciseId, i)));
  const score = (e: Exercise): number =>
    (seen.has(e.id) ? 4 : 0) + (equipmentGroup(e.equipment) !== equipmentGroup(ex.equipment) ? 2 : 0) + Math.min(2, e.secondary.filter((m) => ex.secondary.includes(m)).length);
  return all
    .filter((e) => e.muscle === ex.muscle && !skip.has(e.id))
    .map((e) => ({ e, score: score(e), at: seen.get(e.id) ?? -1 }))
    .sort((a, b) => b.score - a.score || b.at - a.at || a.e.name.localeCompare(b.e.name))
    .slice(0, n)
    .map(({ e }) => ({ exercise: e, last: lastHeavySets(history, e.id) }));
}
