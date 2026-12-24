/** Sauvegarde dans le Google Drive de l'utilisateur : adresse de connexion, réponse de Google, choix des versions. Fonctions pures. */
import { unsavedMeals, unsavedWorkouts, REMIND_AFTER_MEALS } from './backup-reminder';
import type { Meal, Session } from './types';

/** Accès au seul dossier privé de l'appli : le reste du Drive est invisible pour elle. */
export const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.appdata';
const LOGIN = 'https://accounts.google.com/o/oauth2/v2/auth';
const ISSUER = new URL(LOGIN).origin;

/** Réglage de l'appareil. `device` distingue ce téléphone d'un autre ; `seenId` : la dernière version venue d'ailleurs qu'on a acceptée. */
export interface DriveState {
  device: string;
  email: string | null;
  lastAt: string | null;
  seenId: string | null;
}

const str = (x: unknown, max: number): string | null => (typeof x === 'string' && x.length > 0 && x.length <= max ? x : null);

export function readDrive(x: unknown): DriveState | null {
  const d = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  const device = str(d.device, 64);
  if (!device) return null;
  const lastAt = str(d.lastAt, 40);
  return { device, email: str(d.email, 254), lastAt: lastAt && !Number.isNaN(Date.parse(lastAt)) ? lastAt : null, seenId: str(d.seenId, 200) };
}

/** Un identifiant Google de type « application Web » ; il est public. */
export const isClientId = (s: string): boolean => /^\d+-[a-z0-9]+\.apps\.googleusercontent\.com$/.test(s);

export function loginUrl(p: { clientId: string; redirect: string; state: string; email: string | null }): string {
  const q = new URLSearchParams({ client_id: p.clientId, redirect_uri: p.redirect, response_type: 'token', scope: DRIVE_SCOPE, state: p.state });
  if (p.email) q.set('login_hint', p.email); // évite de rechoisir le compte
  return `${LOGIN}?${q.toString()}`;
}

export type LoginAnswer = { ok: true; token: string; seconds: number } | { ok: false; why: 'cancelled' | 'failed' };

/** Google répond après le # de l'adresse. null : ce n'est pas une réponse de Google. */
export function readLogin(hash: string, state: string | null): LoginAnswer | null {
  if (!hash.startsWith('#') || hash.startsWith('#/')) return null; // nos écrans commencent tous par #/
  const q = new URLSearchParams(hash.slice(1));
  if (!q.has('access_token') && !q.has('error')) return null;
  // une réponse qu'on n'a pas demandée est refusée : elle pourrait connecter l'appli au Drive de quelqu'un d'autre
  if (!state || q.get('state') !== state) return { ok: false, why: 'failed' };
  if (q.has('iss') && q.get('iss') !== ISSUER) return { ok: false, why: 'failed' };
  if (q.get('error')) return { ok: false, why: q.get('error') === 'access_denied' ? 'cancelled' : 'failed' };
  const token = q.get('access_token') ?? '';
  const seconds = Number(q.get('expires_in'));
  if (!/^[\w.~+/=-]{10,4096}$/.test(token) || !(seconds > 0)) return { ok: false, why: 'failed' };
  if (!(q.get('scope') ?? '').split(' ').includes(DRIVE_SCOPE)) return { ok: false, why: 'cancelled' };
  return { ok: true, token, seconds };
}

/** Une sauvegarde rangée dans le Drive. */
export interface DriveCopy {
  id: string;
  at: string;
  workouts: number | null;
  device: string | null;
}

/** Réponse de Google (non fiable) → versions, de la plus récente à la plus ancienne. */
export function readCopies(x: unknown): DriveCopy[] {
  const files = (x as { files?: unknown } | null)?.files;
  if (!Array.isArray(files)) return [];
  return files
    .flatMap((raw: unknown): DriveCopy[] => {
      const f = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>;
      const p = (typeof f.appProperties === 'object' && f.appProperties !== null ? f.appProperties : {}) as Record<string, unknown>;
      const id = str(f.id, 200);
      const at = str(f.createdTime, 40);
      if (!id || !/^[\w-]+$/.test(id) || !at || Number.isNaN(Date.parse(at))) return [];
      const n = Number(p.workouts);
      return [{ id, at, workouts: typeof p.workouts === 'string' && Number.isInteger(n) && n >= 0 ? n : null, device: str(p.device, 64) }];
    })
    .sort((a, b) => Date.parse(b.at) - Date.parse(a.at));
}

export const KEEP_COPIES = 5;

/** La dernière version vient d'un autre téléphone (ou d'avant une réinstallation) et on ne l'a pas encore vue : on demande avant d'écrire par-dessus. */
export function foreignCopy(copies: readonly DriveCopy[], d: Pick<DriveState, 'device' | 'seenId'>): DriveCopy | null {
  const last = copies[0];
  return last && last.device !== d.device && last.id !== d.seenId ? last : null;
}

/** Ce qui n'est pas encore dans le Drive et mérite un envoi : une séance finie, ou plusieurs repas. */
export function driveDue(sessions: readonly Session[], meals: readonly Meal[], lastAt: string | null): { workouts: number; meals: number } | null {
  const n = { workouts: unsavedWorkouts(sessions, lastAt), meals: unsavedMeals(meals, lastAt) };
  return n.workouts > 0 || n.meals >= REMIND_AFTER_MEALS ? n : null;
}
