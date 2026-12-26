/** Seul endroit qui parle au serveur d'amis. Ce qu'il renvoie vient d'autres gens : tout est revérifié, une fiche illisible est ignorée. */
import type { Card } from '../domain/friends';
import type { LiveFriend, LogEntry } from '../domain/friends-live';
import { FriendLogSchema, FriendSchema, friendToken } from './backup';
import { FRIENDS_URL, friendsOrigin } from './friends-url';

export const friendsUrl = (): string | null => friendsOrigin(import.meta.env.VITE_FRIENDS_URL || FRIENDS_URL);

const base64url = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

export const newSecret = (): string => base64url(crypto.getRandomValues(new Uint8Array(32)));
/** Ma clé publique : l'empreinte de mon secret, comme le serveur la calcule. */
export const keyOf = async (secret: string): Promise<string> => base64url(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(secret))));

export interface Outgoing {
  /** Sans date : le serveur note lui-même quand elle a changé. */
  card: Omit<Card, 'at' | 'key'>;
  log: LogEntry[];
  /** Amis que j'accepte, et la version que j'ai déjà d'eux (0 = aucune). */
  friends: Record<string, number>;
  /** Amis retirés. */
  drop: string[];
}

export interface Incoming {
  /** Fiches nouvelles ou changées. */
  changed: LiveFriend[];
  /** Tous mes amis du moment. */
  keys: string[];
}

async function post(path: string, secret: string, body: unknown): Promise<unknown | null> {
  const url = friendsUrl();
  if (!url) return null;
  try {
    const r = await fetch(`${url}${path}`, { method: 'POST', headers: { Authorization: `Bearer ${secret}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(15_000) });
    return r.ok ? await r.json() : null;
  } catch {
    return null;
  }
}

const isObject = (x: unknown): x is Record<string, unknown> => typeof x === 'object' && x !== null;

function readFriend(x: Record<string, unknown>): LiveFriend | null {
  const { key, at } = x;
  if (typeof at !== 'number' || !Number.isSafeInteger(at) || at <= 0 || at > 8e15) return null;
  const card = FriendSchema.safeParse({ ...(isObject(x.card) ? x.card : {}), at: new Date(at).toISOString(), key });
  const log = FriendLogSchema.safeParse(x.log);
  return card.success && log.success ? { key: key as string, at, card: card.data as Card, log: log.data } : null;
}

/** Dépose mes stats et rapporte celles de mes amis ; null si le serveur ne répond pas. */
export async function syncFriends(secret: string, out: Outgoing): Promise<Incoming | null> {
  const r = await post('/v1/sync', secret, out);
  if (!isObject(r) || !Array.isArray(r.friends)) return null;
  const list = r.friends.filter((f): f is Record<string, unknown> => isObject(f) && friendToken.safeParse(f.key).success);
  return { keys: list.map((f) => f.key as string), changed: list.filter((f) => f.card !== undefined).flatMap((f) => readFriend(f) ?? []) };
}

/** Efface du serveur tout ce qui me concerne. */
export const leaveFriends = async (secret: string): Promise<boolean> => (await post('/v1/leave', secret, {})) !== null;
