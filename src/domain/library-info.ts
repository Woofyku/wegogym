/**
 * Descriptions d'exécution des exercices de la bibliothèque (anglais) et
 * description personnelle de l'utilisateur, qui prime quand elle existe.
 */
import { lang } from '../i18n';
import { STEPS_FR } from './library-info.fr';
import { INFO_BY_NAME, type ExerciseInfoData } from './library-info.data';
import { LIBRARY } from './library';
import type { Exercise } from './types';

export type { ExerciseInfoData };

const NAME_BY_LIB_ID: ReadonlyMap<string, string> = new Map(LIBRARY.map((e) => [e.id, e.name]));

/** Infos de bibliothèque d'un exo (undefined pour un exo perso ou sans fiche). */
export function exerciseInfo(ex: Pick<Exercise, 'libraryId'>): ExerciseInfoData | undefined {
  if (!ex.libraryId) return undefined;
  const name = NAME_BY_LIB_ID.get(ex.libraryId);
  return name ? INFO_BY_NAME[name] : undefined;
}

/** Étapes à afficher : description de l'utilisateur, sinon celle de la bibliothèque, sinon vide. */
export function exerciseDescription(ex: Pick<Exercise, 'libraryId' | 'description'>): readonly string[] {
  const own = ex.description?.split(/\r?\n/).map((l) => l.trim()).filter(Boolean) ?? [];
  if (own.length) return own;
  const french = lang() === 'fr' ? STEPS_FR[NAME_BY_LIB_ID.get(ex.libraryId ?? '') ?? ''] : undefined;
  return french ?? exerciseInfo(ex)?.steps ?? [];
}
