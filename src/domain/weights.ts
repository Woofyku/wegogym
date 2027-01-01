/**
 * Échelons de poids : une poulie ou une machine ne se règle pas au kilo près, elle a un stack de plaques
 * (4,5 · 9 · 14 · 18 · 23 · 27…) ; des haltères se prennent de 2 en 2 kg (10 → 50). Objectifs, progression et
 * graphiques raisonnent en échelons. Sans échelle (barre, machine à disques…) : poids libre (null).
 * Fonctions pures, jamais d'exception.
 */
import type { Equipment, Exercise } from './types';

/** Stack de poulie (plaques de 10 lb ≈ 4,5 kg), 4,5 → 91 kg : relevé sur les carnets (14, 18, 23, 27, 32, 36, 41, 45…). */
export const STACK_STEPS: readonly number[] = [4.5, 9, 14, 18, 23, 27, 32, 36, 41, 45, 50, 54, 59, 64, 68, 73, 77, 82, 86, 91];

const byTwo = (from: number, to: number): number[] => Array.from({ length: (to - from) / 2 + 1 }, (_, i) => from + 2 * i);
/** Haltères de Basic-Fit : de 2 en 2 kg, de 10 à 50 kg (confirmé par l'utilisateur). */
export const DUMBBELL_STEPS: readonly number[] = byTwo(10, 50);
/** Ceux des autres salles montent à 60 kg (confirmé aussi). */
export const DUMBBELL_STEPS_AWAY: readonly number[] = byTwo(10, 60);

/** Le petit cylindre qu'on pose sur la pile d'une poulie à Basic-Fit (le « + » des carnets) : une demi-plaque. */
export const ADD_ON = 2.3;
export const ADD_ONS_MAX = 2;

const TOL = 0.05;
const MAX_STEPS = 60;
const MAX_KG = 1000;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Échelons par défaut selon le matériel ; null = poids libre. */
export function defaultSteps(equipment: Equipment | null): number[] | null {
  if (equipment === 'cable') return [...STACK_STEPS];
  if (equipment === 'dumbbell') return [...DUMBBELL_STEPS];
  return null;
}

/** Garde les échelons jusqu'au poids max de la machine (inclus). */
export const capSteps = (steps: readonly number[], maxKg: number): number[] => steps.filter((w) => w <= maxKg + TOL);

export const onLadder = (steps: readonly number[], kg: number): boolean => steps.some((w) => Math.abs(w - kg) <= TOL);

/** Plus petit échelon strictement supérieur à `kg` ; null si on est déjà tout en haut. */
export function nextStep(steps: readonly number[], kg: number): number | null {
  return steps.find((w) => w > kg + TOL) ?? null;
}

/** Plus grand échelon strictement inférieur à `kg` ; null si on est déjà tout en bas. */
export function prevStep(steps: readonly number[], kg: number): number | null {
  for (let i = steps.length - 1; i >= 0; i--) if (steps[i]! < kg - TOL) return steps[i]!;
  return null;
}

/** Échelon le plus proche (le plus bas à égalité) ; null si l'échelle est vide. */
export function nearestStep(steps: readonly number[], kg: number): number | null {
  let best: number | null = null;
  for (const w of steps) if (best === null || Math.abs(w - kg) < Math.abs(best - kg) - 1e-9) best = w;
  return best;
}

export interface Stacked { plate: number; addOns: number }

/** Une charge en plaque et cylindres : 16,3 = 14 + un cylindre. null si aucune plaque n'y mène. */
export function splitStack(steps: readonly number[], kg: number): Stacked | null {
  for (let addOns = 0; addOns <= ADD_ONS_MAX; addOns++) {
    const plate = steps.find((w) => Math.abs(w + addOns * ADD_ON - kg) <= TOL);
    if (plate !== undefined) return { plate, addOns };
  }
  return null;
}

export const stackKg = (plate: number, addOns: number): number => r2(plate + addOns * ADD_ON);

export type StepsResult = { ok: true; steps: number[] } | { ok: false; error: string };

/** Une échelle valide : 1 à 60 poids positifs, strictement croissants, arrondis au centième. */
export function validateSteps(steps: readonly number[]): StepsResult {
  if (!Array.isArray(steps) || steps.length === 0) return { ok: false, error: 'Add at least one weight.' };
  if (steps.length > MAX_STEPS) return { ok: false, error: `Too many weights (${MAX_STEPS} maximum).` };
  const out: number[] = [];
  for (const w of steps) {
    if (typeof w !== 'number' || !Number.isFinite(w) || w <= 0 || w > MAX_KG) return { ok: false, error: `Weights must be between 0 and ${MAX_KG} kg.` };
    const v = r2(w);
    if (out.length > 0 && v <= out[out.length - 1]!) return { ok: false, error: 'Weights must be in increasing order, without duplicates.' };
    out.push(v);
  }
  return { ok: true, steps: out };
}

export type StepsEditResult = { ok: true; exercise: Exercise } | { ok: false; error: string };

/** Change l'échelle d'un exo (null = poids libre). L'objectif en cours doit rester un échelon. */
export function setWeightSteps(ex: Exercise, steps: readonly number[] | null): StepsEditResult {
  if (steps === null) return { ok: true, exercise: { ...ex, weightSteps: null } };
  const v = validateSteps(steps);
  if (!v.ok) return v;
  if (ex.goalKg !== null && !onLadder(v.steps, ex.goalKg)) return { ok: false, error: `The goal (${ex.goalKg} kg) is not on this scale: change the goal first.` };
  return { ok: true, exercise: { ...ex, weightSteps: v.steps } };
}
