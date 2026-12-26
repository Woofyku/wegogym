/** Le vrai serveur d'amis, en mémoire, appelé par le vrai client de l'appli. */
import { request, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BODY_MAX, createFriendsServer, keyOf as serverKeyOf } from '../../server/friends.ts';
import { keyOf, leaveFriends, newSecret, syncFriends, type Outgoing } from '../../src/data/friends-server';
import { myCard } from '../../src/domain/friends';
import { myLog } from '../../src/domain/friends-live';
import { LIBRARY } from '../../src/domain/library';
import type { Session } from '../../src/domain/types';
import { mkSession } from '../helpers/factories';

const ORIGIN = 'https://woofyku.github.io';
let server: Server;
let base = '';
let clock = 1_800_000_000_000;

async function start(o: { peopleMax?: number; rateMax?: number } = {}) {
  server = createFriendsServer({ file: ':memory:', origin: ORIGIN, now: () => clock, ...o });
  await new Promise<void>((done) => server.listen(0, '127.0.0.1', done));
  base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  vi.stubEnv('VITE_FRIENDS_URL', base);
}
const stop = () => new Promise<void>((done) => { server.close(() => done()); server.closeAllConnections(); });
beforeEach(() => start());
afterEach(async () => {
  vi.unstubAllEnvs();
  await stop();
});

const BENCH = LIBRARY.find((e) => e.name === 'Bench press')!.id;
const session = (o: Partial<Session> = {}): Session => mkSession('push', '2026-12-26', [BENCH], { title: 'Push', startedAt: '2026-12-26T10:00:00.000Z', endedAt: '2026-12-26T11:00:00.000Z', ...o });

/** Un téléphone : son secret, sa clé, ce qu'il dépose. */
async function phone(name: string, history: Session[] = [session()]) {
  const secret = newSecret();
  const key = await keyOf(secret);
  const { at: _, ...card } = myCard({ profile: { id: `id-${name.replace('é', 'e')}`, name, scale: null }, rank: null, history, exercises: LIBRARY, today: '2026-12-26', now: '2026-12-26T12:00:00.000Z' });
  const sync = (friends: Outgoing['friends'] = {}, drop: string[] = [], more: Partial<Outgoing> = {}) => syncFriends(secret, { card, log: myLog(history, LIBRARY, '2026-12-26'), friends, drop, ...more });
  return { name, secret, key, sync };
}
const post = (path: string, body: string, headers: Record<string, string> = {}) => fetch(`${base}${path}`, { method: 'POST', body, headers });
const names = (r: Awaited<ReturnType<typeof syncFriends>>) => r!.changed.map((f) => f.card.name);

describe('serveur d’amis', () => {
  it('l’appli et le serveur tirent la même clé du même secret', async () => {
    const secret = newSecret();
    expect(secret).toMatch(/^[\w-]{43}$/);
    expect(await keyOf(secret)).toBe(serverKeyOf(secret));
    expect(newSecret()).not.toBe(secret);
  });
  it('ouvrir le lien suffit : chacun reçoit la carte et les séances de l’autre', async () => {
    const [wolf, leo] = [await phone('Wolf'), await phone('Léo', [session({ partners: [{ name: 'Wolf', friendId: 'id-Wolf', volume: null }] })])];
    expect(await wolf.sync()).toEqual({ changed: [], keys: [] });
    const got = (await leo.sync({ [wolf.key]: 0 }))!;
    expect(got.keys).toEqual([wolf.key]);
    expect(got.changed[0]).toMatchObject({ key: wolf.key, at: clock, card: { id: 'id-Wolf', name: 'Wolf', at: new Date(clock).toISOString(), key: wolf.key }, log: [{ title: 'Push', date: '2026-12-26', minutes: 60, sets: 2, volume: 980, lifts: [{ name: 'Bench press', reps: 8, weight: 60 }] }] });
    // Wolf n'a rien fait : Léo est là, et l'a mis dans sa séance
    const back = (await wolf.sync())!;
    expect(names(back)).toEqual(['Léo']);
    expect(back.changed[0]!.log[0]).toMatchObject({ with: ['Wolf'], tags: ['id-Wolf'] });
  });
  it('ce qu’on a déjà n’est pas renvoyé, un changement l’est', async () => {
    const [wolf, leo] = [await phone('Wolf'), await phone('Léo')];
    await wolf.sync();
    const at = (await leo.sync({ [wolf.key]: 0 }))!.changed[0]!.at;
    clock += 60_000;
    await wolf.sync();
    expect(await leo.sync({ [wolf.key]: at })).toEqual({ changed: [], keys: [wolf.key] });
    await wolf.sync({}, [], { log: [] });
    expect((await leo.sync({ [wolf.key]: at }))!.changed[0]).toMatchObject({ at: clock, log: [] });
  });
  it('deux changements dans la même milliseconde ont deux versions', async () => {
    const [wolf, leo] = [await phone('Wolf'), await phone('Léo')];
    await wolf.sync();
    const at = (await leo.sync({ [wolf.key]: 0 }))!.changed[0]!.at;
    await wolf.sync({}, [], { log: [] });
    expect((await leo.sync({ [wolf.key]: at }))!.changed[0]!.at).toBe(at + 1);
  });
  it('sans invitation, on ne voit personne : ni un inconnu, ni l’ami d’un ami', async () => {
    const [wolf, leo, eve] = [await phone('Wolf'), await phone('Léo'), await phone('Eve')];
    await wolf.sync();
    await leo.sync({ [wolf.key]: 0 });
    await eve.sync({ [leo.key]: 0 });
    const seen = (await eve.sync({ [leo.key]: 0, [await keyOf(newSecret())]: 0 }))!;
    expect(names(seen)).toEqual(['Léo']);
    // rien de ce que Léo montre ne permet d'atteindre Wolf
    expect(JSON.stringify(seen)).not.toContain(wolf.key);
    expect(names(await wolf.sync())).toEqual(['Léo']);
  });
  it('un ami retiré ne revient pas avec l’ancien lien, sauf si je le rajoute', async () => {
    const [wolf, leo] = [await phone('Wolf'), await phone('Léo')];
    await wolf.sync();
    await leo.sync({ [wolf.key]: 0 });
    expect((await wolf.sync({ [leo.key]: 0 }, [leo.key]))!.keys).toEqual([]);
    expect((await leo.sync({ [wolf.key]: 0 }))!.keys).toEqual([]);
    expect((await wolf.sync())!.keys).toEqual([]);
    expect((await wolf.sync({ [leo.key]: 0 }))!.keys).toEqual([leo.key]);
  });
  it('arrêter le partage efface tout', async () => {
    const [wolf, leo] = [await phone('Wolf'), await phone('Léo')];
    await wolf.sync();
    await leo.sync({ [wolf.key]: 0 });
    expect(await leaveFriends(wolf.secret)).toBe(true);
    expect(await leo.sync({ [wolf.key]: 0 })).toEqual({ changed: [], keys: [] });
  });
  it('s’inviter soi-même ne fait rien', async () => {
    const wolf = await phone('Wolf');
    expect(await wolf.sync({ [wolf.key]: 0 })).toEqual({ changed: [], keys: [] });
  });
  it('serveur éteint ou plein : l’appli continue sans lui', async () => {
    const wolf = await phone('Wolf');
    await stop();
    expect(await wolf.sync()).toBeNull();
    expect(await leaveFriends(wolf.secret)).toBe(false);
    await start({ peopleMax: 1 });
    expect(await wolf.sync()).not.toBeNull();
    expect(await (await phone('Léo')).sync()).toBeNull();
    expect(await wolf.sync()).not.toBeNull();
  });
  it('une fiche illisible est ignorée, les autres passent', async () => {
    const [wolf, leo, eve] = [await phone('Wolf'), await phone('Léo'), await phone('Eve')];
    await wolf.sync();
    await leo.sync({ [wolf.key]: 0 });
    for (const bad of [{ card: { name: '<b>' } }, { log: [{ title: 'x' }] }] as unknown as Partial<Outgoing>[]) {
      await eve.sync({ [wolf.key]: 0 }, [], bad);
      expect(names(await wolf.sync())).toEqual(['Léo']);
    }
  });
});

describe('demandes hostiles', () => {
  const auth = { Authorization: `Bearer ${'a'.repeat(43)}` };
  const ok = { card: {}, log: [], friends: {}, drop: [] };
  it.each<[string, number, () => Promise<Response>]>([
    ['sans secret', 401, () => post('/v1/sync', JSON.stringify(ok))],
    ['secret trop court', 401, () => post('/v1/sync', JSON.stringify(ok), { Authorization: 'Bearer abc' })],
    ['adresse inconnue', 404, () => post('/v1/people', '{}', auth)],
    ['mauvaise méthode', 405, () => fetch(`${base}/v1/sync`, { headers: auth })],
    ['pas du JSON', 400, () => post('/v1/sync', '{"card":', auth)],
    ['null', 400, () => post('/v1/sync', 'null', auth)],
    ['sans carte', 400, () => post('/v1/sync', JSON.stringify({ ...ok, card: null }), auth)],
    ['carte en liste', 400, () => post('/v1/sync', JSON.stringify({ ...ok, card: [] }), auth)],
    ['trop de séances', 400, () => post('/v1/sync', JSON.stringify({ ...ok, log: Array.from({ length: 61 }, () => ({})) }), auth)],
    ['clé malformée', 400, () => post('/v1/sync', JSON.stringify({ ...ok, friends: { "x' OR 1=1 --": 0 } }), auth)],
    ['retrait malformé', 400, () => post('/v1/sync', JSON.stringify({ ...ok, drop: [{}] }), auth)],
    ['trop gros', 413, () => post('/v1/sync', JSON.stringify({ ...ok, card: { x: 'x'.repeat(BODY_MAX) } }), auth)],
  ])('%s : %i', async (_name, status, send) => {
    expect((await send()).status).toBe(status);
  });
  it('trop de demandes d’une adresse : 429, puis ça repart à la minute suivante', async () => {
    await stop();
    await start({ rateMax: 3 });
    const go = (who: string) => post('/v1/sync', JSON.stringify(ok), { ...auth, 'X-Forwarded-For': `9.9.9.9, ${who}` }).then((r) => r.status);
    expect([await go('1.1.1.1'), await go('1.1.1.1'), await go('1.1.1.1'), await go('1.1.1.1')]).toEqual([200, 200, 200, 429]);
    expect(await go('2.2.2.2')).toBe(200);
    clock += 60_000;
    expect(await go('1.1.1.1')).toBe(200);
  });
  it('seul le site de l’appli peut l’appeler depuis un navigateur', async () => {
    const r = await fetch(`${base}/v1/sync`, { method: 'OPTIONS', headers: { Origin: 'https://ailleurs.example' } });
    expect(r.status).toBe(204);
    expect(r.headers.get('access-control-allow-origin')).toBe(ORIGIN);
    expect(r.headers.get('access-control-allow-headers')).toBe('Authorization, Content-Type');
  });
  it('un envoi coupé en route ne fait pas tomber le serveur', async () => {
    await new Promise<void>((done) => {
      const r = request(`${base}/v1/sync`, { method: 'POST', headers: { ...auth, 'Content-Length': '5000' } });
      r.on('error', () => done());
      r.write('{"card"');
      setTimeout(() => r.destroy(), 30);
    });
    expect(await (await fetch(`${base}/health`)).json()).toEqual({ ok: true });
  });
});
