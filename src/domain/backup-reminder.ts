/** Rappel de sauvegarde : tout est sur le téléphone, on propose un fichier de temps en temps. Fonctions pures. */
import { addDays } from './planning';
import type { Session } from './types';

/** Horodatages ISO ; null = jamais. */
export interface BackupState {
  lastAt: string | null;
  snoozedAt: string | null;
}

export const REMIND_AFTER_WORKOUTS = 3;
export const REMIND_AFTER_DAYS = 14;
export const SNOOZE_DAYS = 7;

const day = (iso: string): string => iso.slice(0, 10);

/** Séances faites dans l'appli depuis la dernière sauvegarde (les carnets embarqués ne risquent rien). */
export const unsavedWorkouts = (sessions: readonly Session[], lastAt: string | null): number =>
  sessions.filter((s) => s.source === 'app' && s.endedAt !== null && (lastAt === null || s.endedAt > lastAt)).length;

/** Nombre de séances non sauvegardées s'il faut le rappeler maintenant, sinon 0. */
export function backupDue(sessions: readonly Session[], b: BackupState, now: string): number {
  const n = unsavedWorkouts(sessions, b.lastAt);
  if (n < REMIND_AFTER_WORKOUTS) return 0;
  if (b.snoozedAt !== null && day(now) < addDays(day(b.snoozedAt), SNOOZE_DAYS)) return 0;
  if (b.lastAt !== null && day(now) < addDays(day(b.lastAt), REMIND_AFTER_DAYS)) return 0;
  return n;
}
