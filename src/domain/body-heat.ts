/** Combien chaque muscle a travaillé, de 0 à 1, avec la même échelle pour tous les mois : deux mois se comparent d'un coup d'œil. */
import type { Muscle } from './types';

/** Séries par semaine qui colorent un muscle à fond. */
export const FULL_WEEK = 10;
/** Un muscle travaillé une seule fois se voit quand même. */
const LEAST = 0.18;

export type Heat = Partial<Record<Muscle, number>>;

/** `days` : la durée comptée ; en dessous d'une semaine, on compte une semaine. */
export function muscleHeat(muscles: readonly { muscle: Muscle; sets: number }[], days: number): Heat {
  const weeks = Math.max(1, days / 7);
  return Object.fromEntries(muscles.filter((m) => m.sets > 0).map((m) => [m.muscle, Math.min(1, Math.max(LEAST, m.sets / weeks / FULL_WEEK))]));
}

/** Les jours d'un mois ; pour le mois en cours, ceux déjà passés, aujourd'hui compris. */
export function daysIn(month: string, today: string): number {
  if (month === today.slice(0, 7)) return Number(today.slice(8, 10));
  const [y, m] = month.split('-').map(Number) as [number, number];
  return new Date(Date.UTC(y, m, 0)).getUTCDate();
}
