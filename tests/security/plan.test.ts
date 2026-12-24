/** Sécurité : le planning d'une sauvegarde est une entrée non fiable, comme le reste. */
import { describe, it, expect } from 'vitest';
import { createBackup, parseBackup } from '../../src/data/backup';
import { emptyPlan, setTemplateDay, setWeekDays, setWeeklyRuns } from '../../src/domain/planning';
import { mkExercise, mkPlaylist, mkSession } from '../helpers/factories';

const plan = () => {
  const a = setWeekDays(setTemplateDay(emptyPlan(), 0, ['p1']), '2026-03-16', [0, 2, 4], true);
  if (!a.ok) throw new Error('days');
  const b = setWeekDays(a.plan, '2026-03-23', [1, 3], false);
  if (!b.ok) throw new Error('week');
  const c = setWeeklyRuns(b.plan, 2);
  if (!c.ok) throw new Error('runs');
  return c.plan;
};
const valid = () =>
  createBackup({ exercises: [mkExercise('e1')], playlists: [mkPlaylist('p1', [['e1']])], sessions: [mkSession('s1', '2026-03-16', ['e1'])], plan: plan() });
const mutate = (fn: (b: any) => void): string => {
  const b = JSON.parse(JSON.stringify(valid()));
  fn(b);
  return JSON.stringify(b);
};
const rejects = (t: string, re?: RegExp) => {
  const r = parseBackup(t);
  expect(r.ok).toBe(false);
  if (re && !r.ok) expect(r.error).toMatch(re);
};

describe('sauvegarde — planning', () => {
  it('accepte un planning valide et le restitue', () => {
    const r = parseBackup(JSON.stringify(valid()));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.plan).toEqual(plan());
  });
  it('un planning est obligatoire (v3)', () => {
    rejects(mutate((b) => delete b.plan));
  });
  it('gabarit : exactement 7 jours, listes bornées, identifiants valides', () => {
    rejects(mutate((b) => (b.plan.template = [[], []])));
    rejects(mutate((b) => (b.plan.template = Array.from({ length: 8 }, () => []))));
    rejects(mutate((b) => (b.plan.template[0] = Array.from({ length: 11 }, () => 'p1'))));
    rejects(mutate((b) => (b.plan.template[0] = ['../x'])));
    rejects(mutate((b) => (b.plan.template[0] = [42])));
  });
  it('ajustements : dates réelles seulement, nombre borné, pas de clés piégées', () => {
    rejects(mutate((b) => (b.plan.overrides = { '2026-02-30': [] })));
    rejects(mutate((b) => (b.plan.overrides = { demain: [] })));
    // une clé « __proto__ » est neutralisée : elle n'apparaît pas dans le résultat et ne pollue rien
    const proto = parseBackup('{"app":"wegogym","version":3,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[],"media":[],"plan":{"template":[[],[],[],[],[],[],[]],"overrides":{"__proto__":["p"]},"defaultDays":null,"weekDays":{},"weeklyRuns":null}}');
    if (proto.ok) {
      expect(Object.keys(proto.data.plan.overrides)).toEqual([]);
      expect(Object.getPrototypeOf(proto.data.plan.overrides)).toBe(Object.prototype);
    }
    rejects('{"app":"wegogym","version":3,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[],"media":[],"plan":{"template":[[],[],[],[],[],[],[]],"overrides":{"constructor":[]},"defaultDays":null,"weekDays":{},"weeklyRuns":null}}');
    rejects(mutate((b) => (b.plan.overrides = Object.fromEntries(Array.from({ length: 801 }, (_, i) => [new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), []])))));
    expect(({} as any).p).toBeUndefined(); // aucune pollution
  });
  it('jours par défaut : entiers 0-6, triés, sans doublon, 7 au plus', () => {
    for (const v of [[7], [-1], [1.5], [2, 1], [1, 1], '1', [0, 1, 2, 3, 4, 5, 6, 6]]) rejects(mutate((b) => (b.plan.defaultDays = v)));
    expect(parseBackup(mutate((b) => (b.plan.defaultDays = null))).ok).toBe(true);
    expect(parseBackup(mutate((b) => (b.plan.defaultDays = [0, 6]))).ok).toBe(true);
  });
  it('jours d’une semaine : la clé doit être un vrai lundi, valeurs validées, nombre borné', () => {
    rejects(mutate((b) => (b.plan.weekDays = { '2026-03-18': [1] })), /Monday/); // un mercredi
    rejects(mutate((b) => (b.plan.weekDays = { '2026-02-30': [1] })));
    rejects(mutate((b) => (b.plan.weekDays = { demain: [1] })));
    rejects(mutate((b) => (b.plan.weekDays = { '2026-03-16': [9] })));
    rejects(mutate((b) => (b.plan.weekDays = Object.fromEntries(Array.from({ length: 201 }, (_, i) => [new Date(Date.UTC(2020, 0, 6 + 7 * i)).toISOString().slice(0, 10), []])))));
    expect(parseBackup(mutate((b) => (b.plan.weekDays = { '2026-03-16': [] }))).ok).toBe(true);
  });
  it('objectif de courses : entier de 1 à 7 ou null', () => {
    for (const v of [0, 8, -3, 2.5, '2']) rejects(mutate((b) => (b.plan.weeklyRuns = v)));
    expect(parseBackup(mutate((b) => (b.plan.weeklyRuns = null))).ok).toBe(true);
  });
  it('objectif de course : distance connue, temps et date réels, rien d’autre', () => {
    const goal = { km: 10, seconds: 3000, date: '2027-03-15' };
    expect(parseBackup(mutate((b) => (b.plan.raceGoal = goal))).ok).toBe(true);
    expect(parseBackup(mutate((b) => (b.plan.raceGoal = { ...goal, date: null }))).ok).toBe(true);
    for (const bad of [{ ...goal, km: 11 }, { ...goal, seconds: 1 }, { ...goal, seconds: 1e9 }, { ...goal, seconds: 12.5 }, { ...goal, date: '2027-02-30' }, { ...goal, x: 1 }, null, '10 km']) rejects(mutate((b) => (b.plan.raceGoal = bad)));
  });
  it('semaines légères : de vrais lundis, nombre borné', () => {
    expect(parseBackup(mutate((b) => (b.plan.lightWeeks = ['2026-03-16']))).ok).toBe(true);
    for (const bad of [['2026-03-18'], ['demain'], [1], 'x', Array.from({ length: 201 }, () => '2026-03-16')]) rejects(mutate((b) => (b.plan.lightWeeks = bad)));
  });
  it('refuse une clé inconnue dans le planning', () => {
    rejects(mutate((b) => (b.plan.extra = 1)));
  });
  it('refuse une playlist inconnue dans le gabarit ou un ajustement', () => {
    rejects(mutate((b) => (b.plan.template[1] = ['fantome'])), /fantome/);
    rejects(mutate((b) => (b.plan.overrides = { '2026-03-18': ['fantome2'] })), /fantome2/);
  });
});

describe('sauvegarde — courses', () => {
  const withRuns = (runs: unknown) => mutate((b) => (b.runs = runs));
  const r = (o: Record<string, unknown> = {}) => ({ id: 'r1', date: '2026-03-17', distanceKm: 5, durationMin: 30, note: null, ...o });
  it('accepte des courses valides, et le champ est obligatoire', () => {
    expect(parseBackup(withRuns([r()])).ok).toBe(true);
    rejects(mutate((b) => delete b.runs));
  });
  it('refuse date inventée, distance / durée hors bornes, texte trop long, clé inconnue, identifiant en double', () => {
    rejects(withRuns([r({ date: '2026-02-30' })]));
    for (const distanceKm of [0, -1, 301, '5', 1e9]) rejects(withRuns([r({ distanceKm })]));
    for (const durationMin of [0, 1441, -4, '30']) rejects(withRuns([r({ durationMin })]));
    rejects(withRuns([r({ note: 'x'.repeat(201) })]));
    rejects(withRuns([{ ...r(), extra: 1 }]));
    rejects(withRuns([r(), r()]), /double|duplicate|courses/i);
  });
  it('détails venus de Strava : bornés, sans clé inconnue ni caractère caché', () => {
    const d = (o: Record<string, unknown> = {}) => [r({ detail: { startedAt: '2026-03-17T09:00:00.000Z', name: 'Footing', elevationM: 40, avgHr: 150, maxHr: 170, cadence: 168, calories: 300, splits: [300, 310], ...o } })];
    expect(parseBackup(withRuns(d())).ok).toBe(true);
    for (const o of [{ startedAt: 'hier' }, { name: 'x'.repeat(101) }, { name: 'a\u202Eb' }, { avgHr: 9999 }, { elevationM: -1 }, { splits: [0] }, { splits: Array(301).fill(300) }, { splits: '300' }, { trace: [45, 5] }]) rejects(withRuns(d(o)));
  });
  it('chaussures : bornées, sans doublon, et une course ne cite qu’une paire connue', () => {
    const shoe = (o: Record<string, unknown> = {}) => ({ id: 's1', name: 'Pegasus', startKm: 0, maxKm: 700, retired: false, gear: null, ...o });
    const withShoes = (shoes: unknown, shoeId: unknown = 's1') => mutate((b) => { b.shoes = shoes; b.runs = [r({ shoeId })]; });
    expect(parseBackup(withShoes([shoe()])).ok).toBe(true);
    rejects(withShoes([]), /pair of shoes/);
    rejects(withShoes([shoe()], '../x'));
    rejects(withShoes([shoe(), shoe()]), /duplicate/i);
    for (const o of [{ name: '' }, { name: 'x'.repeat(61) }, { name: 'a\u202Eb' }, { startKm: -1 }, { maxKm: 1e9 }, { retired: 'non' }, { gear: 3 }, { extra: 1 }]) rejects(withShoes([shoe(o)]));
    rejects(withShoes(Array.from({ length: 101 }, (_, i) => shoe({ id: `s${i}` }))));
  });
  it('nombre de courses borné', () => {
    rejects(withRuns(Array.from({ length: 10001 }, (_, i) => r({ id: `r${i}` }))));
  });
});

describe('sauvegarde — tags de muscles d’une playlist', () => {
  const withMuscles = (v: unknown) => mutate((b) => (b.playlists[0].muscles = v));
  it('accepte null (automatique), [] et des muscles valides (dont les trois deltoïdes)', () => {
    for (const v of [null, [], ['front_delts', 'side_delts', 'rear_delts']]) expect(parseBackup(withMuscles(v)).ok).toBe(true);
  });
  it('refuse muscle inconnu, doublon, mauvais type, trop de tags, champ absent', () => {
    for (const v of [['nope'], ['lats', 'lats'], 'lats', [1], Array.from({ length: 19 }, () => 'lats')]) rejects(withMuscles(v));
    rejects(mutate((b) => delete b.playlists[0].muscles));
  });
});
