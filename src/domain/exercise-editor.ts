/** Modifications d'un exercice par l'utilisateur : réglage machine par défaut. */
import type { Exercise } from './types';

export const MAX_SETUP_LENGTH = 80;
// caractères de contrôle et de direction de texte : refusés comme dans la sauvegarde
const FORBIDDEN = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u200B-\u200F\u202A-\u202E\u2066-\u2069]/;

export type SetupResult = { ok: true; exercise: Exercise } | { ok: false; error: string };

/**
 * Réglage machine par défaut d'un exercice (siège, dossier, hauteur de poulie… : un champ texte libre,
 * vide tant que l'utilisateur n'en a pas besoin). Texte vide ou null = effacer.
 */
/** Ajoute l'exo aux favoris, ou l'en retire. */
export function toggleFavorite({ favorite, ...rest }: Exercise): Exercise {
  return favorite ? rest : { ...rest, favorite: true };
}

export function setDefaultSetup(ex: Exercise, setup: string | null): SetupResult {
  const t = setup?.replace(/\s+/g, ' ').trim() ?? '';
  if (t.length > MAX_SETUP_LENGTH) return { ok: false, error: 'Setting too long.' };
  if (FORBIDDEN.test(t)) return { ok: false, error: 'Setting contains forbidden characters.' };
  return { ok: true, exercise: { ...ex, defaultSetup: t || null } };
}
