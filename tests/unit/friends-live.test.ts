import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from '../../src/data/backup';
import { friendsOrigin } from '../../src/data/friends-url';
import { PARTNERS_MAX, setPartners, type Friend, type SharedSession } from '../../src/domain/friends';
import { commonLifts, LOG_LIFTS, LOG_MAX, mergeLive, myLog, type LiveFriend, type LogEntry } from '../../src/domain/friends-live';
import { LIBRARY } from '../../src/domain/library';
import type { Session } from '../../src/domain/types';
import { mkSession } from '../helpers/factories';

const NOW = '2026-12-26T20:00:00.000Z';
const ME = 'id-wolf';
const KEY = 'L'.repeat(43);
const KEY2 = 'M'.repeat(43);
const day = (id: string, date: string | null, o: Partial<Session> = {}): Session => mkSession(id, date, [LIBRARY[0]!.id], o);
const hours = (date: string, a: number, b: number) => ({ startedAt: `${date}T${String(a).padStart(2, '0')}:00:00.000Z`, endedAt: `${date}T${String(b).padStart(2, '0')}:00:00.000Z` });
const entry = (date: string, o: Partial<LogEntry> = {}): LogEntry => ({ title: 'Push', date, minutes: 60, sets: 12, volume: 5000, with: [], lifts: [], startedAt: null, endedAt: null, tags: [], ...o });
const card = (o: Partial<Friend> = {}): Friend => ({ id: 'id-leo', name: 'Léo', at: '2026-12-26T12:00:00.000Z', score: 2, steps: [6, 6, 6, 6, 6, 6], week: { start: '2026-12-21', sessions: 1, volume: 5000 }, session: null, key: KEY, ...o });
const live = (log: LogEntry[] = [], o: Partial<Friend> = {}): LiveFriend => ({ key: o.key ?? KEY, at: 5, card: card(o), log });
const merge = (o: { friends?: Friend[]; history?: Session[]; live?: LiveFriend[] }) => mergeLive({ meId: ME, friends: o.friends ?? [card()], history: o.history ?? [], live: o.live ?? [live()], now: NOW });
const withLeo = (s: Session, volume: number | null = null) => setPartners(s, [{ name: 'Léo', friendId: 'id-leo', volume }]);

describe('ce que je dépose', () => {
  it('mes séances datées des 45 derniers jours, sans mes notes ni la clé de personne', () => {
    const log = myLog([day('vieille', '2026-11-10'), day('sans date', null), day('demain', '2026-12-27'), withLeo(day('b', '2026-12-26', { notes: ['privé'], nextTime: 'secret' })), day('a', '2026-11-11')], LIBRARY, '2026-12-26');
    expect(log.map((e) => e.title)).toEqual(['a', 'b']);
    expect(log[1]).toMatchObject({ with: ['Léo'], tags: ['id-leo'], sets: 2, volume: 980 });
    expect(JSON.stringify(log)).not.toMatch(/privé|secret|LLL/);
  });
  it('au plus 40 séances, les plus récentes, et 20 exos chacune', () => {
    const many = Array.from({ length: 60 }, (_, i) => mkSession(`s${i}`, `2026-12-${String((i % 25) + 1).padStart(2, '0')}`, LIBRARY.slice(0, 30).map((e) => e.id)));
    const log = myLog(many, LIBRARY, '2026-12-26');
    expect(log).toHaveLength(LOG_MAX);
    expect(log.at(-1)!.date).toBe('2026-12-25');
    expect(log[0]!.lifts).toHaveLength(LOG_LIFTS);
  });
});

describe('ce que je reçois', () => {
  it('rien de neuf : rien à enregistrer', () => {
    expect(merge({ history: [day('a', '2026-12-26')], live: [live([entry('2026-12-26')])] })).toEqual({ friends: [], added: [], sessions: [], joined: [] });
  });
  it('l’ami ajouté à ma séance y apporte ses stats du jour, et rien d’autre', () => {
    const m = merge({ history: [withLeo(day('a', '2026-12-26'), 100), day('b', '2026-12-25')], live: [live([entry('2026-12-25', { title: 'Legs' }), entry('2026-12-26')])] });
    expect(m.sessions).toHaveLength(1);
    const p = m.sessions[0]!.partners![0]!;
    expect(p).toMatchObject({ name: 'Léo', friendId: 'id-leo', volume: 5000, workout: { title: 'Push', minutes: 60, sets: 12 } });
    expect(Object.keys(p.workout!)).not.toContain('tags');
    expect(m.joined).toEqual([]);
    // une deuxième fois : déjà rangé
    expect(merge({ history: m.sessions, live: [live([entry('2026-12-26')])] }).sessions).toEqual([]);
    // il corrige sa séance : la mienne suit
    expect(merge({ history: m.sessions, live: [live([entry('2026-12-26', { sets: 13 })])] }).sessions[0]!.partners![0]!.workout!.sets).toBe(13);
    // elle sort de ses 45 jours : je garde ce que j'ai
    expect(merge({ history: m.sessions, live: [live([])] }).sessions).toEqual([]);
  });
  it('il m’a mis dans sa séance : il rejoint la mienne du même jour', () => {
    const tagged = [live([entry('2026-12-26', { tags: [ME] })])];
    const m = merge({ history: [day('a', '2026-12-26'), day('b', '2026-12-24')], live: tagged });
    expect(m.joined).toEqual(['Léo']);
    expect(m.sessions.map((s) => [s.id, s.partners!.length])).toEqual([['a', 1]]);
    expect(merge({ history: m.sessions, live: tagged })).toMatchObject({ sessions: [], joined: [] });
  });
  it('retiré à la main, il ne revient pas ; remis à la main, il compte de nouveau', () => {
    const out = setPartners(withLeo(day('a', '2026-12-26')), [], ['id-leo']);
    expect(out).toMatchObject({ without: ['id-leo'] });
    expect(out.partners).toBeUndefined();
    const tagged = [live([entry('2026-12-26', { tags: [ME] })])];
    expect(merge({ history: [out], live: tagged }).sessions).toEqual([]);
    expect(withLeo(out).without).toBeUndefined();
  });
  it('déjà noté par son prénom : c’est lui, pas une deuxième personne', () => {
    const m = merge({ history: [setPartners(day('a', '2026-12-26'), [{ name: 'léo', volume: 4000 }, { name: 'Sam', volume: 1 }])], live: [live([entry('2026-12-26', { tags: [ME] })])] });
    expect(m.sessions[0]!.partners!.map((p) => [p.name, p.volume])).toEqual([['Sam', 1], ['Léo', 5000]]);
    expect(m.joined).toEqual([]);
  });
  it('deux séances le même jour : les heures décident', () => {
    const [am, pm] = [day('matin', '2026-12-26', hours('2026-12-26', 8, 9)), day('soir', '2026-12-26', hours('2026-12-26', 18, 19))];
    const [his, late] = [entry('2026-12-26', { title: 'A', tags: [ME], ...hours('2026-12-26', 8, 10) }), entry('2026-12-26', { title: 'B', ...hours('2026-12-26', 20, 21) })];
    const m = merge({ history: [am, pm], live: [live([his, late])] });
    expect(m.sessions.map((s) => s.id)).toEqual(['matin']);
    expect(merge({ history: [withLeo(am)], live: [live([his, late])] }).sessions[0]!.partners![0]!.workout!.title).toBe('A');
  });
  it('une séance pleine reste comme elle est', () => {
    const full = setPartners(day('a', '2026-12-26'), Array.from({ length: PARTNERS_MAX }, (_, i) => ({ name: `P${i}`, volume: null })));
    expect(merge({ history: [full], live: [live([entry('2026-12-26', { tags: [ME] })])] }).sessions).toEqual([]);
  });
  it('invité par mon lien, il arrive tout seul ; connu par un ancien lien, il est complété', () => {
    expect(merge({ friends: [] })).toMatchObject({ added: [{ id: 'id-leo', key: KEY }], friends: [{ id: 'id-leo' }] });
    const { key: _, ...old } = card({ at: '2026-01-01T00:00:00.000Z' });
    expect(merge({ friends: [old] })).toMatchObject({ added: [], friends: [{ id: 'id-leo', key: KEY, at: '2026-12-26T12:00:00.000Z' }] });
  });
  it('nouveau téléphone, nouvelle clé : la même personne ; mais personne ne prend la place d’un ami présent', () => {
    expect(merge({ live: [live([], { key: KEY2 })] })).toMatchObject({ added: [], friends: [{ id: 'id-leo', key: KEY2 }] });
    expect(merge({ live: [live(), live([], { key: KEY2, name: 'Faux' })] }).friends).toEqual([]);
  });
  it('quelqu’un qui se fait passer pour moi est ignoré', () => {
    expect(merge({ friends: [], live: [live([], { id: ME })] }).friends).toEqual([]);
  });
  it('tout ce qui est rangé passe dans une sauvegarde, et en revient', () => {
    const m = merge({ friends: [], history: [day('a', '2026-12-26'), setPartners(day('b', '2026-12-25'), [], ['id-leo'])], live: [live([entry('2026-12-26', { tags: [ME], lifts: [{ name: 'Squat', reps: 5, weight: 100 }] })])] });
    const back = parseBackup(JSON.stringify(createBackup({ exercises: LIBRARY.slice(0, 1), playlists: [], sessions: m.sessions, friends: m.friends, profile: { id: ME, name: 'Wolf', scale: null, secret: KEY2 } })));
    expect(back.ok && [back.data.sessions, back.data.friends, back.data.profile!.secret]).toEqual([m.sessions, m.friends, KEY2]);
  });
});

it('les exos en commun, dans mon ordre, avec la série de chacun', () => {
  const w = (...lifts: [string, number][]): SharedSession => ({ ...entry('2026-12-26'), lifts: lifts.map(([name, weight]) => ({ name, reps: 5, weight })) });
  const rows = commonLifts(w(['Squat', 100], ['Bench press', 80], ['Curl', 20]), [w(['bench press', 90]), undefined, w(['Squat', 120], ['Dips', 0])]);
  expect(rows.map((r) => [r.name, ...r.sets.map((s) => s?.weight ?? null)])).toEqual([['Squat', 100, null, null, 120], ['Bench press', 80, 90, null, null]]);
});

it('l’adresse du serveur : HTTPS, sans rien derrière', () => {
  expect(friendsOrigin('https://amis.example.fr')).toBe('https://amis.example.fr');
  expect(friendsOrigin('http://127.0.0.1:8788')).toBe('http://127.0.0.1:8788');
  for (const bad of ['', undefined, 'http://amis.example.fr', 'https://amis.example.fr/', 'https://a.fr/x', 'https://a.fr; script-src *', 'https://*', 'javascript:alert(1)', 'amis.example.fr']) expect(friendsOrigin(bad), String(bad)).toBeNull();
});
