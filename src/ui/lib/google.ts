/** Connexion Google sans serveur : on quitte l'appli un instant, Google renvoie ici un accès d'une heure. */
import { isClientId, loginUrl, readLogin } from '../../domain/cloud';

/** Identifiant public de l'appli chez Google (console Google Cloud, « application Web »). Son adresse de retour autorisée est celle du site en ligne. */
const CLIENT_ID = '855210100975-rjvf99rcrb14gpa274fet8a7e3p2nalr.apps.googleusercontent.com';
export const clientId = (): string | null => {
  const id = import.meta.env.VITE_GOOGLE_CLIENT_ID || CLIENT_ID;
  return isClientId(id) ? id : null;
};

/** Ce qu'on était en train de faire avant de partir chez Google. */
export type Errand = 'connect' | 'save' | 'restore';
export type Arrival = { errand: Errand; ok: true } | { errand: Errand; ok: false; why: 'cancelled' | 'failed' };

const TRIP = 'wegogym-google-trip';
const TOKEN = 'wegogym-google-token';
const TRIP_MAX = 15 * 60_000;

function read<T>(store: () => Storage, key: string): Partial<T> {
  try {
    const x: unknown = JSON.parse(store().getItem(key) ?? 'null');
    return typeof x === 'object' && x !== null ? (x as Partial<T>) : {};
  } catch {
    return {};
  }
}
const local = () => localStorage;
const session = () => sessionStorage;

/** L'accès ne vit que le temps de l'onglet, une heure au plus. */
export function getToken(): string | null {
  const x = read<{ token: string; until: number }>(session, TOKEN);
  return typeof x.token === 'string' && typeof x.until === 'number' && x.until > Date.now() ? x.token : null;
}
export function dropToken(): void {
  try {
    sessionStorage.removeItem(TOKEN);
  } catch {
    // stockage refusé : rien à oublier
  }
}

/** Remplaçable dans les tests : changer de page n'y existe pas. */
export const page = { leave: (url: string): void => location.assign(url) };

/** Part chez Google ; faux si le téléphone refuse de retenir le trajet (navigation privée stricte). */
export function visitGoogle(errand: Errand, email: string | null): boolean {
  const id = clientId();
  if (!id) return false;
  const state = crypto.randomUUID();
  try {
    localStorage.setItem(TRIP, JSON.stringify({ state, errand, hash: location.hash, at: Date.now() }));
  } catch {
    return false;
  }
  page.leave(loginUrl({ clientId: id, redirect: new URL('.', location.href).href, state, email }));
  return true;
}

let arrival: Arrival | null = null;

/** À appeler avant le premier affichage, et si l'adresse change : lit la réponse, l'efface de l'adresse et revient à l'écran quitté. Vrai s'il y en avait une. */
export function welcomeBack(): boolean {
  const trip = read<{ state: string; errand: Errand; hash: string; at: number }>(local, TRIP);
  const fresh = typeof trip.at === 'number' && Math.abs(Date.now() - trip.at) < TRIP_MAX;
  const answer = readLogin(location.hash, fresh && typeof trip.state === 'string' ? trip.state : null);
  if (!answer) return false;
  const errand: Errand = trip.errand === 'save' || trip.errand === 'restore' ? trip.errand : 'connect';
  history.replaceState(null, '', typeof trip.hash === 'string' && /^#\//.test(trip.hash) ? trip.hash : '#/');
  try {
    localStorage.removeItem(TRIP);
    // une minute de marge : jamais un accès qui expire en plein envoi
    if (answer.ok) sessionStorage.setItem(TOKEN, JSON.stringify({ token: answer.token, until: Date.now() + (answer.seconds - 60) * 1000 }));
    if (answer.ok) document.documentElement.dataset.busy = 'drive'; // une mise à jour de l'appli ne doit pas recharger la page avant l'envoi
    arrival = answer.ok ? { errand, ok: true } : { errand, ok: false, why: answer.why };
  } catch {
    arrival = { errand, ok: false, why: 'failed' };
  }
  return true;
}

/** La réponse ne se lit qu'une fois. */
export function takeArrival(): Arrival | null {
  const a = arrival;
  arrival = null;
  return a;
}
