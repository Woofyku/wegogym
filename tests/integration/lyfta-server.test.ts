/** Le vrai relais, appelé par le vrai client de l'appli ; seul Lyfta est remplacé par un petit serveur local. */
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFriendsServer } from '../../server/friends.ts';
import { fetchLyfta } from '../../src/data/lyfta-server';
import { PULL, PUSH, SUMMARY, page } from '../helpers/lyfta';

const KEY = 'lyfta_test-key.123';
const servers: Server[] = [];
let calls: { url: string; method: string; auth: string | undefined }[] = [];
let lyfta: (req: IncomingMessage, res: ServerResponse) => void;
let base = '';

const open = async (s: Server): Promise<string> => {
  servers.push(s);
  await new Promise<void>((done) => s.listen(0, '127.0.0.1', done));
  return `http://127.0.0.1:${(s.address() as AddressInfo).port}`;
};
const json = (res: ServerResponse, body: unknown, status = 200) => { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); };
const normal = (req: IncomingMessage, res: ServerResponse) => {
  const u = new URL(req.url!, 'http://x');
  if (u.pathname.endsWith('/summary')) return json(res, SUMMARY);
  if (u.pathname.endsWith('/progress')) return json(res, { status: true, weight_unit: 'kg' });
  const n = Number(u.searchParams.get('page'));
  json(res, page([n === 1 ? PUSH : PULL], n, 2));
};

beforeEach(async () => {
  calls = [];
  lyfta = normal;
  const up = await open(createServer((req, res) => { calls.push({ url: req.url!, method: req.method!, auth: req.headers.authorization }); lyfta(req, res); }));
  base = await open(createFriendsServer({ file: ':memory:', origin: 'https://gym.woofyku.wf', lyfta: up }));
  vi.stubEnv('VITE_FRIENDS_URL', base);
});
afterEach(async () => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
  await Promise.all(servers.splice(0).map((s) => new Promise<void>((done) => { s.close(() => done()); s.closeAllConnections(); })));
});
const post = (body: string, headers: Record<string, string> = { Authorization: `Bearer ${KEY}` }) => fetch(`${base}/v1/lyfta`, { method: 'POST', body, headers });

describe('relais Lyfta', () => {
  it('toutes les pages, les durées et l’unité ; en lecture seule, avec la clé', async () => {
    const r = await fetchLyfta(KEY);
    if (!r.ok) throw new Error(r.why);
    expect(r.unit).toBe('kg');
    expect(r.workouts.map((w) => [w.title, w.minutes])).toEqual([['Push day', 66], ['Pull day', null]]);
    expect(calls.map((c) => c.url)).toEqual(['/api/v1/workouts?limit=50&page=1', '/api/v1/workouts?limit=50&page=2', '/api/v1/workouts/summary?limit=1000&page=1', '/api/v1/exercises/progress?exercise_id=2&duration=1']);
    expect(calls.every((c) => c.method === 'GET' && c.auth === `Bearer ${KEY}`)).toBe(true);
  });
  it('mauvaise clé : dite en 401, en 403 ou dans une réponse 200', async () => {
    for (const answer of [(res: ServerResponse) => json(res, {}, 401), (res: ServerResponse) => json(res, {}, 403), (res: ServerResponse) => json(res, { status: false, message: 'Invalid API key' })]) {
      lyfta = (_, res) => answer(res);
      expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'key' });
    }
  });
  it('trop de demandes, panne, page HTML, réponse coupée : un échec propre', async () => {
    lyfta = (_, res) => json(res, {}, 429);
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'busy' });
    lyfta = (_, res) => json(res, {}, 500);
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'lyfta' });
    lyfta = (_, res) => res.end('<html>');
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'lyfta' });
    lyfta = (_, res) => { res.writeHead(200); res.write('{"a":'); res.destroy(); };
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'lyfta' });
  });
  it('sans les durées ni l’unité, l’import reste possible', async () => {
    lyfta = (req, res) => (/summary|progress/.test(req.url!) ? json(res, {}, 500) : json(res, page([PUSH])));
    expect(await fetchLyfta(KEY)).toMatchObject({ ok: true, unit: null, workouts: [{ minutes: null }] });
  });
  it('une redirection n’emporte pas la clé', async () => {
    const seen: (string | undefined)[] = [];
    const other = await open(createServer((req, res) => { seen.push(req.headers.authorization); json(res, page([PUSH])); }));
    lyfta = (_, res) => { res.writeHead(302, { Location: `${other}/steal` }); res.end(); };
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'lyfta' });
    expect(seen).toEqual([]);
  });
  it('une réponse sans fin est coupée', async () => {
    lyfta = (_, res) => { res.writeHead(200); const chunk = Buffer.alloc(1024 * 1024, 32); const more = (): void => { if (!res.destroyed) res.write(chunk, () => setImmediate(more)); }; more(); };
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'lyfta' });
  });
  it('ne va nulle part ailleurs : ni autre chemin, ni page folle, ni demande sans clé', async () => {
    for (const body of ['{}', '[]', 'null', '{"what":"../../secret"}', '{"what":"constructor"}', '{"what":"workouts","page":0}', '{"what":"workouts","page":"1&x=2"}', '{"what":"unit","exercise":"1/../../x"}', '{"what":"workouts","page":1e9}']) expect((await post(body)).status, body).toBe(400);
    expect((await post('{"what":"workouts"}', {})).status).toBe(401);
    expect((await post('{"what":"workouts"}', { Authorization: 'Bearer a b' })).status).toBe(401);
    expect((await fetch(`${base}/v1/lyfta`)).status).toBe(405);
    expect(calls).toEqual([]);
  });
  it('la clé n’est écrite dans aucun journal, même en panne', async () => {
    const out = [vi.spyOn(process.stderr, 'write').mockReturnValue(true), vi.spyOn(process.stdout, 'write').mockReturnValue(true)];
    lyfta = (_, res) => res.destroy();
    await fetchLyfta(KEY);
    const said = out.flatMap((s) => s.mock.calls.map((c) => String(c[0])));
    vi.restoreAllMocks();
    expect(said.join()).not.toContain(KEY);
  });
  it('serveur injoignable : dit tel quel', async () => {
    vi.stubEnv('VITE_FRIENDS_URL', 'http://127.0.0.1:1');
    expect(await fetchLyfta(KEY)).toEqual({ ok: false, why: 'offline' });
  });
});
