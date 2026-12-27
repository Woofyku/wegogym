/** Adresse du serveur d'amis (dossier `server/`), sans barre à la fin. Vide = pas de serveur : les amis passent par les liens. Lue aussi par `vite.config.ts`, qui l'ouvre dans la CSP. */
export const FRIENDS_URL = 'https://gym.woofyku.wf';

/** Une adresse sûre : HTTPS, ou ce téléphone (tests). null sinon. */
export function friendsOrigin(url: string | undefined): string | null {
  if (!url) return null;
  try {
    const u = new URL(url);
    return u.origin === url && /^[a-z0-9.-]+$/.test(u.hostname) && (u.protocol === 'https:' || u.hostname === '127.0.0.1') ? url : null;
  } catch {
    return null;
  }
}
