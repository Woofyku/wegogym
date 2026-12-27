import { defaultBar } from '../../domain/plates';
import type { Exercise } from '../../domain/types';

/** Poids de la barre pour cet exo (choix retenu par type de barre) ; null si l'exo n'utilise pas de barre. */
export function barOf(ex: Pick<Exercise, 'equipment'>, bars: Record<string, number>): number | null {
  const usual = defaultBar(ex.equipment);
  return usual === null ? null : (bars[ex.equipment!] ?? usual);
}
