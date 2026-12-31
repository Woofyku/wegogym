/**
 * Relais vers Lyfta : un navigateur n'a pas le droit d'appeler son API, ce serveur la lit à sa place.
 * Une seule adresse, en lecture seule. La clé ne fait que passer : ni gardée, ni écrite dans un journal.
 */
export const LYFTA = 'https://my.lyfta.app';
export const LYFTA_MAX = 12 * 1024 * 1024;
const PAGES = 200;

const PATHS: Record<string, (page: number, exercise: number) => string> = {
  workouts: (page) => `/api/v1/workouts?limit=50&page=${page}`,
  summary: (page) => `/api/v1/workouts/summary?limit=1000&page=${page}`,
  unit: (_, exercise) => `/api/v1/exercises/progress?exercise_id=${exercise}&duration=1`,
};

export type Relayed = { status: 200; body: Record<string, unknown> } | { status: 400 | 401 | 429 | 502; body: { error: string } };
const refuse = (status: 400 | 401 | 429 | 502, error: string): Relayed => ({ status, body: { error } });
const whole = (x: unknown, max: number): x is number => typeof x === 'number' && Number.isInteger(x) && x >= 1 && x <= max;

/** Lit au plus `LYFTA_MAX` octets : une réponse sans fin ne remplit pas la mémoire. */
async function readAll(r: Response): Promise<string | null> {
  const parts: Uint8Array[] = [];
  let size = 0;
  for await (const part of (r.body ?? []) as unknown as AsyncIterable<Uint8Array>) {
    size += part.length;
    if (size > LYFTA_MAX) return null;
    parts.push(part);
  }
  return Buffer.concat(parts).toString('utf8');
}

export async function relayLyfta(authorization: string | undefined, ask: unknown, base = LYFTA): Promise<Relayed> {
  const key = /^Bearer ([\x21-\x7e]{8,512})$/.exec(authorization ?? '')?.[1];
  if (!key) return refuse(401, 'key');
  const { what, page = 1, exercise = 1 } = (typeof ask === 'object' && ask !== null ? ask : {}) as Record<string, unknown>;
  const path = typeof what === 'string' && Object.hasOwn(PATHS, what) ? PATHS[what] : undefined;
  if (!path || !whole(page, PAGES) || !whole(exercise, Number.MAX_SAFE_INTEGER)) return refuse(400, 'ask');
  try {
    // une redirection emporterait la clé ailleurs
    const r = await fetch(`${base}${path(page, exercise)}`, { headers: { Authorization: `Bearer ${key}`, Accept: 'application/json' }, redirect: 'error', signal: AbortSignal.timeout(20_000) });
    if (r.status === 401 || r.status === 403) return refuse(401, 'key');
    if (r.status === 429) return refuse(429, 'slow down');
    const text = r.ok ? await readAll(r) : null;
    const body: unknown = text === null ? null : JSON.parse(text);
    if (typeof body !== 'object' || body === null || Array.isArray(body)) return refuse(502, 'lyfta');
    // une mauvaise clé peut revenir avec un code 200
    if ((body as { status?: unknown }).status === false) return refuse(/key|token|auth/i.test(String((body as { message?: unknown }).message)) ? 401 : 502, 'lyfta');
    return { status: 200, body: body as Record<string, unknown> };
  } catch {
    return refuse(502, 'lyfta');
  }
}
