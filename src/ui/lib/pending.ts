import type { Session } from '../../domain/types';

/**
 * La séance en train de s'écrire, copiée d'un coup : la base met jusqu'à une seconde, et fermer l'appli dans cet
 * intervalle perdait la dernière série. La copie s'efface dès que la base a confirmé.
 */
const KEY = 'wegogym-pending';

/** Garde la copie ; rend de quoi l'effacer, sauf si une version plus récente a pris sa place. */
export function holdSession(s: Session): () => void {
  const text = JSON.stringify(s);
  try {
    localStorage.setItem(KEY, text);
  } catch {
    return () => {}; // stockage plein ou refusé : la base reste seule
  }
  return () => {
    if (localStorage.getItem(KEY) === text) dropHeld();
  };
}

export function dropHeld(): void {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // stockage refusé : il n'y a rien à effacer
  }
}

/** Au démarrage : ce que la base n'a pas eu le temps de recevoir. `save` vérifie la séance ; illisible, elle est oubliée. */
export async function restoreHeld(save: (s: Session) => Promise<void>): Promise<void> {
  try {
    const text = localStorage.getItem(KEY);
    if (text) await save(JSON.parse(text) as Session);
  } catch {
    // abîmée, ou d'un exo supprimé depuis
  }
  dropHeld();
}
