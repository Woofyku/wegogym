/** Objectif de charge par exercice et progression vers cet objectif. */
import { effectiveWeight } from './stats';
import type { Exercise, Session } from './types';

export type GoalResult = { ok: true; exercise: Exercise } | { ok: false; error: string };

/** Définit (ou retire avec null) l'objectif de charge d'un exo, en kg, arrondi à 0,1. */
export function setGoal(ex: Exercise, kg: number | null): GoalResult {
  if (kg === null) return { ok: true, exercise: { ...ex, goalKg: null } };
  if (!Number.isFinite(kg) || kg <= 0 || kg > 1000) return { ok: false, error: "L'objectif doit être compris entre 0,1 et 1000 kg." };
  return { ok: true, exercise: { ...ex, goalKg: Math.round(kg * 10) / 10 } };
}

export interface GoalProgress {
  goalKg: number;
  /** Meilleure charge de travail réalisée (warm-up exclu, poids poulie inclus). */
  bestKg: number | null;
  /** 0 à 100, une décimale. */
  pct: number;
  remainingKg: number;
  reached: boolean;
}

export function goalProgress(ex: Pick<Exercise, 'id' | 'goalKg' | 'plusKg'>, sessions: readonly Session[]): GoalProgress | null {
  if (ex.goalKg === null) return null;
  let best: number | null = null;
  for (const s of sessions) {
    for (const e of s.exercises) {
      if (e.exerciseId !== ex.id) continue;
      for (const x of e.sets) {
        if (x.kind !== 'work') continue;
        const w = effectiveWeight(x, ex.plusKg);
        if (w !== null && (best === null || w > best)) best = w;
      }
    }
  }
  const reached = best !== null && best >= ex.goalKg;
  const pct = best === null ? 0 : Math.min(100, Math.round((best / ex.goalKg) * 1000) / 10);
  const remainingKg = reached ? 0 : Math.round((ex.goalKg - (best ?? 0)) * 100) / 100;
  return { goalKg: ex.goalKg, bestKg: best, pct, remainingKg, reached };
}
