/** Mise à jour de l'appli : une nouvelle version s'affiche seule, sans jamais couper une saisie. */

/** Vrai si recharger maintenant ferait perdre quelque chose : séance ouverte, profil en cours de saisie, partage en train d'arriver, sauvegarde en cours d'envoi, feuille ouverte, champ en cours. */
export function isBusy(): boolean {
  return /^#\/(workout|shared|profile\/edit)/.test(location.hash) || !!document.documentElement.dataset.busy || !!document.querySelector('[role="dialog"]') || !!document.activeElement?.matches('input, textarea, select');
}

/** Recharge tout de suite, ou au prochain changement d'écran où rien n'est en cours. */
export function reloadWhenIdle(reload: () => void = () => location.reload()): void {
  if (!isBusy()) return reload();
  const retry = () => {
    // laisse l'écran suivant s'afficher avant de regarder s'il est libre
    setTimeout(() => {
      if (isBusy()) return;
      removeEventListener('hashchange', retry);
      reload();
    }, 300);
  };
  addEventListener('hashchange', retry);
}

/**
 * Cherche une nouvelle version à l'ouverture (le navigateur ne le fait pas toujours de lui-même),
 * puis à chaque retour : une appli installée reste ouverte des jours en arrière-plan.
 */
export function checkForUpdates(r: { update(): Promise<unknown> }): void {
  const check = () => void r.update().catch(() => undefined); // hors ligne : tant pis
  check();
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') check();
  });
}
