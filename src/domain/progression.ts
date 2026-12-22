import { effectiveWeight } from './stats';
import type { Equipment, SetEntry } from './types';

export type ProgressionAction = 'start' | 'increase' | 'add_reps' | 'hold';

export interface Suggestion {
  action: ProgressionAction;
  /** Charge conseillée en kg (poids poulie inclus), null si inconnue. */
  weight: number | null;
  reps: number | null;
  reason: string;
}

export interface SuggestInput {
  /** Séries de la dernière séance de cet exo. */
  lastSets: SetEntry[];
  plusKg: number;
  /** Incrément de charge en kg (0 = poids du corps). */
  step: number;
  /** Fourchette de reps visée. Sans elle : déduite des séries, sinon 8-12. */
  range?: { min: number; max: number } | undefined;
}

export const DEFAULT_RANGE = { min: 8, max: 12 } as const;

export function defaultStep(equipment: Equipment | null, plusKg: number): number {
  switch (equipment) {
    case 'cable':
    case 'machine':
      return plusKg;
    case 'dumbbell':
      return 2;
    case 'bodyweight':
      return 0;
    default:
      return 2.5;
  }
}

const r2 = (n: number): number => Math.round(n * 100) / 100;
const fmt = (n: number): string => String(r2(n)).replace('.', ',');

/** Double progression : d'abord les reps jusqu'en haut de fourchette, puis la charge. */
export function suggestNext(input: SuggestInput): Suggestion {
  const { lastSets, plusKg, step } = input;
  const work = lastSets.filter((s) => s.kind === 'work' && !s.drop && s.weight !== null);
  if (work.length === 0) {
    return { action: 'start', weight: null, reps: null, reason: 'First time: pick a starting weight.' };
  }

  const eff = (s: SetEntry): number => effectiveWeight(s, plusKg) as number;
  const W = Math.max(...work.map(eff));
  const top = work.filter((s) => Math.abs(eff(s) - W) < 0.01);

  const repsList = top.map((s) => s.reps).filter((n): n is number => n !== null);
  const derivedMax = top.map((s) => s.repsMax).filter((n): n is number => n !== null);
  const range =
    input.range ??
    (derivedMax.length
      ? { min: Math.min(...repsList, DEFAULT_RANGE.min), max: Math.max(...derivedMax) }
      : DEFAULT_RANGE);

  const flagged = lastSets.some((s) => s.tags.includes('to_increase'));
  if (flagged && step > 0) {
    return {
      action: 'increase',
      weight: r2(W + step),
      reps: range.min,
      reason: `You marked it to increase: go to ${fmt(W + step)} kg.`,
    };
  }

  if (repsList.length === 0) {
    return { action: 'hold', weight: r2(W), reps: null, reason: 'No reps logged: keep the same weight.' };
  }

  const best = Math.max(...repsList);
  const allAtMax = repsList.length === top.length && repsList.every((n) => n >= range.max);

  if (allAtMax && step > 0) {
    return {
      action: 'increase',
      weight: r2(W + step),
      reps: range.min,
      reason: `Top of the range (${range.max} reps) hit on every set: go to ${fmt(W + step)} kg.`,
    };
  }
  if (best < range.min) {
    return {
      action: 'hold',
      weight: r2(W),
      reps: range.min,
      reason: `Under ${range.min} reps: keep ${fmt(W)} kg until you reach them.`,
    };
  }
  const target = step > 0 ? Math.min(range.max, best + 1) : best + 1;
  return {
    action: 'add_reps',
    weight: r2(W),
    reps: target,
    reason: `Keep ${fmt(W)} kg and aim for ${target} reps (last workout's best: ${best}).`,
  };
}
