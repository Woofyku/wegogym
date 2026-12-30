/** Rappel de sauvegarde : tout est sur le téléphone, on propose un fichier de temps en temps. Fonctions pures. */
import { addDays } from './planning';
import type { Meal, Session } from './types';

/** Horodatages ISO ; null = jamais. */
export interface BackupState {
  lastAt: string | null;
  snoozedAt: string | null;
}

export const REMIND_AFTER_WORKOUTS = 3;
export const REMIND_AFTER_MEALS = 10;
export const REMIND_AFTER_DAYS = 14;
export const SNOOZE_DAYS = 7;

const day = (iso: string): string => iso.slice(0, 10);

/** Séances faites dans l'appli, ou corrigées, depuis la dernière sauvegarde (les carnets embarqués ne risquent rien). */
export const unsavedWorkouts = (sessions: readonly Session[], lastAt: string | null): number =>
  sessions.filter((s) => {
    const at = s.editedAt ?? (s.source === 'app' ? s.endedAt : null);
    return at !== null && (lastAt === null || at > lastAt);
  }).length;

/** Repas notés depuis la dernière sauvegarde (date et heure du téléphone). */
export const unsavedMeals = (meals: readonly Meal[], lastAt: string | null): number =>
  meals.filter((m) => lastAt === null || new Date(`${m.date}T${m.time}:59`).getTime() > Date.parse(lastAt)).length;

/** Ce qui n'est pas sauvegardé s'il faut le rappeler maintenant, sinon null. */
export function backupDue(sessions: readonly Session[], meals: readonly Meal[], b: BackupState, now: string): { workouts: number; meals: number } | null {
  const n = { workouts: unsavedWorkouts(sessions, b.lastAt), meals: unsavedMeals(meals, b.lastAt) };
  if (n.workouts < REMIND_AFTER_WORKOUTS && n.meals < REMIND_AFTER_MEALS) return null;
  if (b.snoozedAt !== null && day(now) < addDays(day(b.snoozedAt), SNOOZE_DAYS)) return null;
  if (b.lastAt !== null && day(now) < addDays(day(b.lastAt), REMIND_AFTER_DAYS)) return null;
  return n;
}
