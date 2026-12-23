/** Aides pendant la séance : reprendre les valeurs de la dernière fois, détecter un record. Fonctions pures. */
import { setPrefix } from './format';
import { compareSessions, estimate1RM } from './stats';
import type { Session, SetEntry } from './types';

const filled = (s: SetEntry): boolean => s.weight !== null || s.reps !== null;
const r1 = (n: number): number => Math.round(n * 10) / 10;
const setsOf = (s: Session, exerciseId: string): SetEntry[] => s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets);

/**
 * La même série la dernière fois : la n-ième du même type (warm-up, travail, drop, excentrique) dans la dernière
 * séance qui contient cet exo ; à défaut, la dernière de ce type. null s'il n'y en a pas.
 */
export function sameAsLast(history: readonly Session[], exerciseId: string, sets: readonly SetEntry[], setIndex: number): SetEntry | null {
  const cur = sets[setIndex];
  if (!cur) return null;
  const type = setPrefix(cur);
  const nth = sets.slice(0, setIndex).filter((s) => setPrefix(s) === type).length;
  const last = [...history].sort(compareSessions).reverse().find((s) => setsOf(s, exerciseId).some(filled));
  if (!last) return null;
  const same = setsOf(last, exerciseId).filter((s) => filled(s) && setPrefix(s) === type);
  return same[nth] ?? same.at(-1) ?? null;
}

export interface LiveRecord {
  /** weight = jamais soulevé aussi lourd ; e1rm = meilleur 1RM estimé (plus de reps à charge proche). */
  kind: 'weight' | 'e1rm';
  value: number;
  previous: number;
  /** 1RM estimé de la série, arrondi à 0,5 kg ; null au-delà de 12 reps (trop imprécis). */
  oneRepMax: number | null;
}

const MAX_REPS_1RM = 12;
const e1 = (s: SetEntry): number | null => (s.weight !== null && s.weight > 0 && s.reps !== null && s.reps <= MAX_REPS_1RM ? estimate1RM(s.weight, s.reps) : null);
export const roundHalf = (n: number): number => Math.round(n * 2) / 2;

/** Meilleurs poids et 1RM estimé parmi des séries de travail réellement faites (au moins 1 rep notée ou poids seul). */
export function bests(sets: readonly SetEntry[]): { weight: number; oneRepMax: number } {
  let weight = 0;
  let oneRepMax = 0;
  for (const s of sets) {
    if (s.kind !== 'work' || s.reps === 0) continue;
    weight = Math.max(weight, s.weight ?? 0);
    oneRepMax = Math.max(oneRepMax, e1(s) ?? 0);
  }
  return { weight, oneRepMax };
}

/**
 * La série `setIndex` qu'on vient de valider bat-elle le meilleur de tout l'historique (carnets compris) et des
 * autres séries de la séance ? Jamais de record la première fois qu'on fait un exo.
 */
export function liveRecord(history: readonly Session[], session: Session, exerciseIndex: number, setIndex: number): LiveRecord | null {
  const ex = session.exercises[exerciseIndex];
  const s = ex?.sets[setIndex];
  if (!ex || !s || s.kind !== 'work' || s.weight === null || s.weight <= 0 || !s.reps) return null;
  const past = bests(history.filter((h) => h.id !== session.id).flatMap((h) => setsOf(h, ex.exerciseId)));
  if (past.weight === 0) return null;
  const others = bests(session.exercises.flatMap((e, i) => (e.exerciseId === ex.exerciseId ? e.sets.filter((_, k) => i !== exerciseIndex || k !== setIndex) : [])));
  const top = Math.max(past.weight, others.weight);
  const est = e1(s);
  const oneRepMax = est === null ? null : roundHalf(est);
  if (s.weight > top + 1e-9) return { kind: 'weight', value: s.weight, previous: top, oneRepMax };
  const topE1 = Math.max(past.oneRepMax, others.oneRepMax);
  if (est !== null && past.oneRepMax > 0 && est > topE1 + 0.25) return { kind: 'e1rm', value: r1(est), previous: r1(topE1), oneRepMax };
  return null;
}
