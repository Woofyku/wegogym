/** Échauffement calculé : des séries qui montent vers le poids de travail. Fonctions pures. */
import { defaultStep } from './progression';
import type { Exercise, Session } from './types';
import { nearestStep } from './weights';

export interface WarmupSet {
  weight: number;
  reps: number;
}

/** Part du poids de travail, et reps : de moins en moins, pour ne pas se fatiguer. */
const RAMP: readonly (readonly [number, number])[] = [[0.35, 12], [0.65, 8], [0.83, 4]];
/** Muscle déjà chaud : une seule série pour retrouver le geste. */
const ONE: readonly (readonly [number, number])[] = [[0.65, 8]];

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** `bar` : poids de la barre, null si l'exo n'en utilise pas. Vide si le poids est trop léger pour s'échauffer dessous. */
export function warmupSets(ex: Pick<Exercise, 'equipment' | 'weightSteps' | 'bodyweight'>, workKg: number | null, bar: number | null, warm = false): WarmupSet[] {
  if (workKg === null || !(workKg > 0) || ex.bodyweight) return [];
  // à la barre, des disques faciles à mettre : de 5 en 5 kg dès que la barre est chargée
  const step = bar !== null && workKg >= 40 ? 5 : defaultStep(ex.equipment) || 2.5;
  const out: WarmupSet[] = [];
  for (const [part, reps] of warm ? ONE : RAMP) {
    const want = Math.max(workKg * part, bar ?? 0);
    const weight = r2(ex.weightSteps ? (nearestStep(ex.weightSteps, want) ?? 0) : Math.round(want / step) * step);
    if (weight <= (out.at(-1)?.weight ?? 0) || weight > workKg * 0.92 || weight < (bar ?? 0)) continue;
    out.push({ weight, reps });
  }
  return out;
}

/** Le muscle de cet exo a-t-il déjà travaillé dans la séance (séries de travail remplies d'un autre exo) ? */
export function alreadyWarm(s: Session, index: number, exercises: readonly Exercise[]): boolean {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const muscle = byId.get(s.exercises[index]?.exerciseId ?? '')?.muscle ?? null;
  if (muscle === null) return false;
  return s.exercises.some((e, i) => {
    const ex = byId.get(e.exerciseId);
    return i !== index && !!ex && (ex.muscle === muscle || ex.secondary.includes(muscle)) && e.sets.some((x) => x.kind === 'work' && (x.reps ?? 0) > 0);
  });
}
