import { effectiveWeight } from './stats';
import type { Equipment, SetEntry } from './types';

export type ProgressionAction = 'start' | 'increase' | 'add_reps' | 'hold';

export interface Suggestion {
  action: ProgressionAction;
  /** Charge conseillée en kg (micro-disques inclus), null si inconnue. */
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
  /** Douleur ressentie à la dernière séance (0..5). */
  pain?: number | undefined;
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
  const { lastSets, plusKg, step, pain } = input;
  const work = lastSets.filter((s) => s.kind === 'work' && !s.drop && s.weight !== null);
  if (work.length === 0) {
    return { action: 'start', weight: null, reps: null, reason: 'Première fois : choisis une charge de départ.' };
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

  if (pain !== undefined && pain >= 4) {
    return {
      action: 'hold',
      weight: r2(W),
      reps: null,
      reason: `Douleur élevée (${pain}/5) à la dernière séance : garde ${fmt(W)} kg et reste sur le muscle ciblé.`,
    };
  }

  const flagged = lastSets.some((s) => s.tags.includes('to_increase'));
  if (flagged && step > 0) {
    return {
      action: 'increase',
      weight: r2(W + step),
      reps: range.min,
      reason: `Tu avais noté A MONTER : passe à ${fmt(W + step)} kg.`,
    };
  }

  if (repsList.length === 0) {
    return { action: 'hold', weight: r2(W), reps: null, reason: 'Pas de reps notées : garde la même charge.' };
  }

  const best = Math.max(...repsList);
  const allAtMax = repsList.length === top.length && repsList.every((n) => n >= range.max);

  if (allAtMax && step > 0) {
    return {
      action: 'increase',
      weight: r2(W + step),
      reps: range.min,
      reason: `Haut de fourchette (${range.max} reps) atteint partout : monte à ${fmt(W + step)} kg.`,
    };
  }
  if (best < range.min) {
    return {
      action: 'hold',
      weight: r2(W),
      reps: range.min,
      reason: `Sous ${range.min} reps : garde ${fmt(W)} kg jusqu'à les atteindre.`,
    };
  }
  const target = step > 0 ? Math.min(range.max, best + 1) : best + 1;
  return {
    action: 'add_reps',
    weight: r2(W),
    reps: target,
    reason: `Garde ${fmt(W)} kg et vise ${target} reps (record de la dernière séance : ${best}).`,
  };
}
