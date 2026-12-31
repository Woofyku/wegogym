/** Lit les séances de Lyfta par le relais du serveur (`server/lyfta.ts`). La clé ne va nulle part ailleurs. */
import { readLyftaApi, readLyftaUnit, type LyftaWorkout, type Unit } from '../domain/lyfta';
import { friendsUrl } from './friends-server';

export type LyftaFailure = 'key' | 'busy' | 'offline' | 'lyfta';
export type LyftaAnswer = { ok: true; workouts: LyftaWorkout[]; unit: Unit | null } | { ok: false; why: LyftaFailure };

export const looksLikeLyftaKey = (s: string): boolean => /^[\x21-\x7e]{8,512}$/.test(s);

type Json = Record<string, unknown>;
class Failed extends Error {
  constructor(readonly why: LyftaFailure) {
    super(why);
  }
}
const PAGES = 100;

async function ask(key: string, body: Json): Promise<Json> {
  let r: Response;
  try {
    r = await fetch(`${friendsUrl()}/v1/lyfta`, { method: 'POST', headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' }, body: JSON.stringify(body), credentials: 'omit', referrerPolicy: 'no-referrer', cache: 'no-store', signal: AbortSignal.timeout(30_000) });
  } catch {
    throw new Failed('offline');
  }
  if (!r.ok) throw new Failed(r.status === 401 ? 'key' : r.status === 429 ? 'busy' : 'lyfta');
  const x: unknown = await r.json().catch(() => null);
  if (typeof x !== 'object' || x === null) throw new Failed('lyfta');
  return x as Json;
}

async function pages(key: string, what: string): Promise<Json[]> {
  const out = [await ask(key, { what, page: 1 })];
  const total = Math.min(Number(out[0]!.total_pages) || 1, PAGES);
  for (let page = 2; page <= total; page++) out.push(await ask(key, { what, page }));
  return out;
}

export async function fetchLyfta(key: string): Promise<LyftaAnswer> {
  if (!friendsUrl()) return { ok: false, why: 'offline' };
  try {
    const found = await pages(key, 'workouts');
    // les durées et l'unité sont un plus : sans elles, l'import se fait quand même
    const summaries = await pages(key, 'summary').catch(() => []);
    const exercise = Number(/"exercise_id":"?(\d{1,15})/.exec(JSON.stringify(found[0]))?.[1]);
    const unit = exercise ? await ask(key, { what: 'unit', exercise }).then(readLyftaUnit).catch(() => null) : null;
    return { ok: true, workouts: readLyftaApi(found, summaries), unit };
  } catch (e) {
    return { ok: false, why: e instanceof Failed ? e.why : 'lyfta' };
  }
}
