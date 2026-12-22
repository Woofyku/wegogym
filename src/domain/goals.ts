/** Objectif de charge par exercice et progression vers cet objectif. */
import { nearestStep, onLadder } from './weights';
import type { Exercise, Session } from './types';

export type GoalResult = { ok: true; exercise: Exercise } | { ok: false; error: string };

/**
 * Définit (ou retire avec null) l'objectif de charge d'un exo, en kg.
 * Un exo à échelons (poulie, haltères) n'accepte qu'un échelon ; un exo à poids libre, 0,1 à 1000 kg (arrondi à 0,1).
 */
export function setGoal(ex: Exercise, kg: number | null): GoalResult {
  if (kg === null) return { ok: true, exercise: { ...ex, goalKg: null } };
  if (!Number.isFinite(kg) || kg <= 0 || kg > 1000) return { ok: false, error: 'The goal must be between 0.1 and 1000 kg.' };
  if (ex.weightSteps) {
    const near = nearestStep(ex.weightSteps, kg);
    if (near === null || !onLadder(ex.weightSteps, kg)) return { ok: false, error: `The goal must be one of this exercise's weights (closest: ${near} kg).` };
    return { ok: true, exercise: { ...ex, goalKg: near } };
  }
  return { ok: true, exercise: { ...ex, goalKg: Math.round(kg * 10) / 10 } };
}

export interface GoalProgress {
  goalKg: number;
  /** Meilleure charge de travail réalisée (warm-up exclu). */
  bestKg: number | null;
  /** 0 à 100, une décimale. */
  pct: number;
  remainingKg: number;
  reached: boolean;
}

/** Meilleure charge de travail (warm-up exclu) et plus faible charge de travail jamais notées pour un exo. */
function workRange(exerciseId: string, sessions: readonly Session[]): { best: number | null; first: number | null } {
  let best: number | null = null;
  let first: number | null = null;
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      for (const x of e.sets) {
        if (x.kind !== 'work' || x.weight === null) continue;
        if (best === null || x.weight > best) best = x.weight;
        if (first === null || x.weight < first) first = x.weight;
      }
    }
  }
  return { best, first };
}

export function goalProgress(ex: Pick<Exercise, 'id' | 'goalKg'>, sessions: readonly Session[]): GoalProgress | null {
  if (ex.goalKg === null) return null;
  const { best } = workRange(ex.id, sessions);
  const reached = best !== null && best >= ex.goalKg;
  const pct = best === null ? 0 : Math.min(100, Math.round((best / ex.goalKg) * 1000) / 10);
  const remainingKg = reached ? 0 : Math.round((ex.goalKg - (best ?? 0)) * 100) / 100;
  return { goalKg: ex.goalKg, bestKg: best, pct, remainingKg, reached };
}

export interface GoalSteps {
  goalKg: number;
  /** Les échelons à franchir, du plus faible jamais travaillé jusqu'à l'objectif (inclus). */
  steps: number[];
  /** Combien sont déjà atteints (les premiers de la liste). */
  done: number;
  bestKg: number | null;
  reached: boolean;
}

/**
 * Objectif en petites barres : une par échelon de la machine, du point de départ à l'objectif.
 * null sans objectif ou pour un exo à poids libre (il garde une barre continue).
 */
export function goalSteps(ex: Pick<Exercise, 'id' | 'goalKg' | 'weightSteps'>, sessions: readonly Session[]): GoalSteps | null {
  if (ex.goalKg === null || ex.weightSteps === null) return null;
  const goal = ex.goalKg;
  const ladder = ex.weightSteps.filter((w) => w <= goal + 0.05);
  if (ladder.length === 0) return null;
  const { best, first } = workRange(ex.id, sessions);
  const start = first === null ? 0 : Math.max(0, ladder.findIndex((w) => w >= first - 0.05));
  const steps = ladder.slice(start === -1 ? 0 : start);
  const done = best === null ? 0 : steps.filter((w) => w <= best + 0.05).length;
  return { goalKg: goal, steps, done, bestKg: best, reached: best !== null && best >= goal - 0.05 };
}
