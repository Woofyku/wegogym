/** Sécurité : le planning d'une sauvegarde est une entrée non fiable, comme le reste. */
import { describe, it, expect } from 'vitest';
import { createBackup, parseBackup } from '../../src/data/backup';
import { emptyPlan, setTemplateDay, setWeeklyQuota } from '../../src/domain/planning';
import { mkExercise, mkPlaylist, mkSession } from '../helpers/factories';

const plan = () => {
  const q = setWeeklyQuota(setTemplateDay(emptyPlan(), 0, ['p1']), 4);
  if (!q.ok) throw new Error('quota');
  return q.plan;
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
    const proto = parseBackup('{"app":"wegogym","version":3,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[],"media":[],"plan":{"template":[[],[],[],[],[],[],[]],"overrides":{"__proto__":["p"]},"weeklyQuota":null}}');
    if (proto.ok) {
      expect(Object.keys(proto.data.plan.overrides)).toEqual([]);
      expect(Object.getPrototypeOf(proto.data.plan.overrides)).toBe(Object.prototype);
    }
    rejects('{"app":"wegogym","version":3,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[],"media":[],"plan":{"template":[[],[],[],[],[],[],[]],"overrides":{"constructor":[]},"weeklyQuota":null}}');
    rejects(mutate((b) => (b.plan.overrides = Object.fromEntries(Array.from({ length: 801 }, (_, i) => [new Date(Date.UTC(2020, 0, 1 + i)).toISOString().slice(0, 10), []])))));
    expect(({} as any).p).toBeUndefined(); // aucune pollution
  });
  it('quota : entier de 1 à 14 ou null', () => {
    for (const v of [0, 15, -3, 2.5, '4']) rejects(mutate((b) => (b.plan.weeklyQuota = v)));
    expect(parseBackup(mutate((b) => (b.plan.weeklyQuota = null))).ok).toBe(true);
  });
  it('refuse une clé inconnue dans le planning', () => {
    rejects(mutate((b) => (b.plan.extra = 1)));
  });
  it('refuse une playlist inconnue dans le gabarit ou un ajustement', () => {
    rejects(mutate((b) => (b.plan.template[1] = ['fantome'])), /fantome/);
    rejects(mutate((b) => (b.plan.overrides = { '2026-03-18': ['fantome2'] })), /fantome2/);
  });
});
