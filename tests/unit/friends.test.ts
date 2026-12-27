import { describe, expect, it } from 'vitest';
import { decodeCard, encodeCard, findPayload } from '../../src/data/friend-link';
import { addFriendTo, cleanName, knownPartners, leaderboard, myCard, NAME_MAX, PARTNERS_MAX, receive, setPartners, SHARED_LIFTS, together, withFriend, type Card, type Profile } from '../../src/domain/friends';
import { LIBRARY } from '../../src/domain/library';
import { gradeAt, rank, stepOf } from '../../src/domain/rank';
import type { Session } from '../../src/domain/types';
import { mkSession } from '../helpers/factories';

const ME: Profile = { id: 'moi-12345678', name: 'Wolf', scale: 'men' };
const NOW = '2026-12-26T10:00:00.000Z';
const BENCH = LIBRARY.find((e) => e.name === 'Bench press')!;
const SQUAT = LIBRARY.find((e) => e.name === 'Squat')!;
const day = (id: string, date: string | null, o: Partial<Session> = {}): Session => mkSession(id, date, [BENCH.id, SQUAT.id], o);
const BODY = [{ id: 'body-2026-12-01', date: '2026-12-01', weightKg: 83.7, parts: { waist: 91.3 } }];
const cardOf = (history: Session[], session?: Session): Card =>
  myCard({ profile: ME, rank: rank({ sessions: history, exercises: LIBRARY, body: BODY, scale: 'men' }), history, exercises: LIBRARY, today: '2026-12-26', now: NOW, session });
const friend = (o: Partial<Card> = {}): Card => ({ id: 'leo-12345678', name: 'Léo', at: NOW, score: 2.5, steps: [7, 6, null, 5, 4, 3], week: { start: '2026-12-21', sessions: 2, volume: 9000 }, session: null, ...o });

describe('ma carte', () => {
  it('compte la semaine en cours et montre la dernière séance', () => {
    const c = cardOf([day('a', '2026-12-18'), day('b', '2026-12-22'), day('c', '2026-12-24', { partners: [{ name: 'Léo', volume: 900 }] }), day('d', null), day('e', '2026-12-30')]);
    expect(c.week).toEqual({ start: '2026-12-21', sessions: 2, volume: 2 * 2 * (50 * 10 + 60 * 8) });
    expect(c.session).toMatchObject({ title: 'c', date: '2026-12-24', sets: 4, with: ['Léo'], lifts: [{ name: 'Bench press', reps: 8, weight: 60 }, { name: 'Squat', reps: 8, weight: 60 }] });
  });
  it('partage la séance demandée, avec six exos au plus', () => {
    const long = mkSession('z', '2026-12-10', LIBRARY.slice(0, 12).map((e) => e.id));
    const c = cardOf([day('a', '2026-12-24'), long], long);
    expect(c.session!.title).toBe('z');
    expect(c.session!.lifts).toHaveLength(SHARED_LIFTS);
  });
  it('sans séance ni grade, une carte vide mais valable', async () => {
    const c = myCard({ profile: ME, rank: null, history: [], exercises: LIBRARY, today: '2026-12-26', now: NOW });
    expect(c).toMatchObject({ score: null, session: null, week: { sessions: 0, volume: 0 }, steps: [null, null, null, null, null, null] });
    expect(await decodeCard(await encodeCard(c))).toEqual(c);
  });
  it('le poids du corps et les mensurations ne partent jamais', async () => {
    const c = cardOf([day('a', '2026-12-24')]);
    const s = JSON.stringify([c, await decodeCard(await encodeCard(c))]);
    for (const secret of ['83.7', '83,7', '91.3', 'weightKg', 'body']) expect(s).not.toContain(secret);
  });
  it('le score envoyé est arrondi à la demi-marche, sans jamais changer le grade', () => {
    const base = rank({ sessions: [day('a', '2026-12-24')], exercises: LIBRARY, body: BODY, scale: 'men' })!;
    for (let score = 0; score <= 6; score = Math.round((score + 0.01) * 100) / 100) {
      const c = myCard({ profile: ME, rank: { ...base, score }, history: [], exercises: LIBRARY, today: '2026-12-26', now: NOW });
      expect(gradeAt(stepOf(c.score!)), String(score)).toEqual(gradeAt(stepOf(score)));
      expect(Math.abs(c.score! - score)).toBeLessThan(1 / 6 + 0.002);
    }
  });
  it('une séance oubliée ouverte trois jours n’annonce pas de durée', async () => {
    const s = day('a', '2026-12-20', { startedAt: '2026-12-20T10:00:00.000Z', endedAt: '2026-12-23T10:00:00.000Z' });
    const c = cardOf([s]);
    expect(c.session!.minutes).toBeNull();
    expect(await decodeCard(await encodeCard(c))).toEqual(c);
  });
});

describe('lien', () => {
  it('fait l’aller-retour, et reste assez court pour un QR code', async () => {
    const s = day('Push — été 💪', '2026-12-24', { partners: [{ name: 'Léo', volume: null }, { name: 'Zoé', volume: 4000 }] });
    const c = cardOf([s]);
    const code = await encodeCard(c);
    expect(code).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(code.length).toBeLessThan(700);
    expect(await decodeCard(code)).toEqual(c);
  });
  it('se retrouve dans un message collé', () => {
    expect(findPayload('Push · 4,2 t\nhttps://x.github.io/wegogym/#/friend/AbC_-9 à plus')).toBe('AbC_-9');
    for (const x of ['', 'bonjour', 'https://x.github.io/wegogym/#/friends', 'https://x/#/friend/']) expect(findPayload(x)).toBeNull();
  });
});

describe('réception et classement', () => {
  it('garde la carte la plus récente ; une date future devient maintenant', () => {
    const old = friend({ at: '2026-12-20T00:00:00.000Z', score: 1 });
    expect(receive(undefined, old, NOW)).toEqual(old);
    expect(receive(friend(), old, NOW).score).toBe(2.5);
    expect(receive(old, friend(), NOW).score).toBe(2.5);
    expect(receive(undefined, friend({ at: '2030-01-01T00:00:00.000Z' }), NOW).at).toBe(NOW);
  });
  it('classe sur un muscle, ou par volume de la semaine en cours', () => {
    const none = [null, null, null, null, null, null];
    const cards = [friend({ id: 'a', name: 'A', score: null, steps: none }), friend({ id: 'b', name: 'B', score: 1, steps: [2, 8, null, null, 1, 9] }), friend({ id: 'c', name: 'C', score: 4, steps: [3, 8, null, null, 7, null], week: { start: '2026-12-07', sessions: 9, volume: 99_999 } })];
    const order = (by: Parameters<typeof leaderboard>[1]) => leaderboard(cards, by, '2026-12-21').map((c) => c.id);
    expect(order('chest')).toEqual(['c', 'b', 'a']);
    expect(order('legs')).toEqual(['b', 'c', 'a']); // quadriceps ou ischios : le meilleur des deux
    expect(order('back')).toEqual(['c', 'b', 'a']); // même badge : le score d'ensemble départage
    expect(leaderboard(cards, 'week', '2026-12-21').map((c) => c.id)).toEqual(['a', 'b', 'c']);
  });
});

describe('séance à plusieurs', () => {
  const s = day('a', '2026-12-24');
  const mine = 2 * (50 * 10 + 60 * 8);
  it('additionne seulement quand tout le monde a son poids', () => {
    expect(together(s)).toEqual({ mine, total: mine });
    expect(together(setPartners(s, [{ name: 'Léo', volume: 1000 }, { name: 'Sam', volume: null }]))).toEqual({ mine, total: null });
    expect(together(setPartners(s, [{ name: 'Léo', volume: 1000 }, { name: 'Sam', volume: 500 }])).total).toBe(mine + 1500);
  });
  it('nettoie les noms, retire vides et doublons, et redevient solo quand la liste est vide', () => {
    const two = setPartners(s, [{ name: '  Léo \n ', volume: 0 }, { name: 'LÉO', volume: 5 }, { name: ' ', volume: 5 }, { name: 'x'.repeat(80), volume: 1e9 }]);
    expect(two.partners).toEqual([{ name: 'Léo', volume: null }, { name: 'x'.repeat(NAME_MAX), volume: 200_000 }]);
    expect('partners' in setPartners(two, [])).toBe(false);
    expect(setPartners(s, Array.from({ length: 30 }, (_, i) => ({ name: `P${i}`, volume: null }))).partners).toHaveLength(PARTNERS_MAX);
  });
  it('la carte d’un ami complète son poids, sans doublon avec le prénom déjà noté', () => {
    const noted = setPartners(s, [{ name: 'léo', volume: null }, { name: 'Sam', volume: 300 }]);
    const shared = { title: 'Push', date: '2026-12-24', minutes: 60, sets: 12, volume: 4200, with: [], lifts: [] };
    expect(addFriendTo(noted, friend({ session: shared })).partners![0]!.workout).toEqual(shared);
    expect(addFriendTo(noted, friend({ session: shared })).partners!.map(({ workout: _, ...p }) => p)).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: 4200 }, { name: 'Sam', volume: 300 }]);
    expect(addFriendTo(s, friend({ session: { ...shared, date: '2026-12-23' } })).partners).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: null }]);
  });
  it('compte les séances ensemble et retient les habitués qui ne sont pas des amis', () => {
    const history = [setPartners(day('a', '2026-12-01'), [{ name: 'Léo', friendId: 'leo-12345678', volume: 1000 }, { name: 'Sam', volume: null }]), setPartners(day('b', '2026-12-08'), [{ name: 'Léo', friendId: 'leo-12345678', volume: null }, { name: 'Zoé', volume: null }]), day('c', '2026-12-09')];
    expect(withFriend('leo-12345678', history)).toEqual({ sessions: 2, volume: mine + 1000 });
    expect(knownPartners(history)).toEqual(['Zoé', 'Sam']);
  });
  it('un prénom perd ses espaces, ses caractères cachés, et reste court', () => {
    expect(cleanName('  Jean\u202E \n  Paul\u0007 ')).toBe('Jean Paul');
    expect(cleanName('💪'.repeat(50))).toBe('💪'.repeat(NAME_MAX));
    expect(cleanName(' \t ')).toBe('');
  });
});

