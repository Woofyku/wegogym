/**
 * Carte d'ami dans une adresse web : tout tient après le « # », que le navigateur n'envoie à aucun serveur.
 * Un lien reçu est une entrée NON FIABLE : longueur et décompression bornées, puis validation stricte. null plutôt qu'une exception.
 */
import type { Card } from '../domain/friends';
import { FriendSchema } from './backup';
import { inflate } from './zip';

const VERSION = 1;
const LINK_MAX = 6000;
const JSON_MAX = 32 * 1024;

const toUrl = (b: Uint8Array): string => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const fromUrl = (s: string): Uint8Array => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));

async function deflate(data: Uint8Array): Promise<Uint8Array> {
  return new Uint8Array(await new Response(new Blob([data as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
}

/** Les valeurs sans leurs noms, pour un lien (et un QR code) deux fois plus court. */
const pack = (c: Card): unknown[] => [
  VERSION, c.id, c.name, Math.floor(Date.parse(c.at) / 1000), c.score, c.steps, [c.week.start, c.week.sessions, c.week.volume],
  c.session && [c.session.title, c.session.date, c.session.minutes, c.session.sets, c.session.volume, c.session.with, c.session.lifts.map((l) => [l.name, l.reps, l.weight])],
  // les versions sans serveur d'amis ignorent ce dernier morceau
  ...(c.key !== undefined ? [c.key] : []),
];

const list = (x: unknown): unknown[] => (Array.isArray(x) ? x : []);

function unpack(x: unknown): Card | null {
  const [version, id, name, at, score, steps, week, session, key] = list(x);
  if (version !== VERSION || typeof at !== 'number' || !(at >= 0 && at < 1e11)) return null;
  const [start, sessions, volume] = list(week);
  const [title, date, minutes, sets, total, others, lifts] = list(session);
  const r = FriendSchema.safeParse({
    id, name, at: new Date(at * 1000).toISOString(), score, steps,
    week: { start, sessions, volume },
    session: session === null ? null : { title, date, minutes, sets, volume: total, with: others, lifts: list(lifts).map((l) => { const [n, reps, weight] = list(l); return { name: n, reps, weight }; }) },
    ...(key !== undefined && { key }),
  });
  return r.success ? (r.data as Card) : null;
}

export async function encodeCard(card: Card): Promise<string> {
  return toUrl(await deflate(new TextEncoder().encode(JSON.stringify(pack(card)))));
}

export async function decodeCard(payload: string): Promise<Card | null> {
  if (payload.length > LINK_MAX || !/^[A-Za-z0-9_-]+$/.test(payload)) return null;
  try {
    const bytes = await inflate(fromUrl(payload), 'deflate-raw', JSON_MAX);
    return bytes && unpack(JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)));
  } catch {
    return null;
  }
}

/** Le code d'un lien collé, même au milieu d'un message ; null s'il n'y en a pas. */
export const findPayload = (pasted: string): string | null => /#\/friend\/([A-Za-z0-9_-]+)/.exec(pasted.slice(0, LINK_MAX * 2))?.[1] ?? null;
