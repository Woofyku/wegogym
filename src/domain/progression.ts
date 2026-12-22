import { nextStep } from './weights';
import type { Equipment, SetEntry } from './types';

export type ProgressionAction = 'start' | 'increase' | 'add_reps' | 'hold';

export interface Suggestion {
  action: ProgressionAction;
  /** Charge conseillée en kg, null si inconnue. */
  weight: number | null;
  reps: number | null;
  reason: string;
}

export interface SuggestInput {
  /** Séries de la dernière séance de cet exo. */
  lastSets: SetEntry[];
  /** Échelons de la machine ou des haltères (null = poids libre : on monte de `step`). */
  steps: readonly number[] | null;
  /** Incrément de charge en kg pour le poids libre (0 = poids du corps). */
  step: number;
  /** Fourchette de reps visée. Sans elle : déduite des séries, sinon 8-12. */
  range?: { min: number; max: number } | undefined;
}

export const DEFAULT_RANGE = { min: 8, max: 12 } as const;

export function defaultStep(equipment: Equipment | null): number {
  switch (equipment) {
    case 'cable':
    case 'machine':
      return 2.5;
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
  const { lastSets, steps } = input;
  const work = lastSets.filter((s) => s.kind === 'work' && !s.drop && s.weight !== null);
  if (work.length === 0) {
    return { action: 'start', weight: null, reps: null, reason: 'First time: pick a starting weight.' };
  }

  const eff = (s: SetEntry): number => s.weight as number;
  const W = Math.max(...work.map(eff));
  const top = work.filter((s) => Math.abs(eff(s) - W) < 0.01);

  const repsList = top.map((s) => s.reps).filter((n): n is number => n !== null);
  const derivedMax = top.map((s) => s.repsMax).filter((n): n is number => n !== null);
  const range =
    input.range ??
    (derivedMax.length
      ? { min: Math.min(...repsList, DEFAULT_RANGE.min), max: Math.max(...derivedMax) }
      : DEFAULT_RANGE);

  // charge suivante : échelon suivant de la machine ; sans échelle, un pas fixe ; null = on ne peut plus monter
  const up: number | null = steps ? nextStep(steps, W) : input.step > 0 ? r2(W + input.step) : null;

  const flagged = lastSets.some((s) => s.tags.includes('to_increase'));
  if (flagged && up !== null) {
    return {
      action: 'increase',
      weight: up,
      reps: range.min,
      reason: `You marked it to increase: go to ${fmt(up)} kg.`,
    };
  }

  if (repsList.length === 0) {
    return { action: 'hold', weight: r2(W), reps: null, reason: 'No reps logged: keep the same weight.' };
  }

  const best = Math.max(...repsList);
  const allAtMax = repsList.length === top.length && repsList.every((n) => n >= range.max);

  if (allAtMax && up !== null) {
    return {
      action: 'increase',
      weight: up,
      reps: range.min,
      reason: `Top of the range (${range.max} reps) hit on every set: go to ${fmt(up)} kg.`,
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
  const target = up !== null ? Math.min(range.max, best + 1) : best + 1;
  return {
    action: 'add_reps',
    weight: r2(W),
    reps: target,
    reason: `Keep ${fmt(W)} kg and aim for ${target} reps (last workout's best: ${best}).`,
  };
}
