import { describe, expect, it } from 'vitest';
import { emptyPlan, addDays } from '../../src/domain/planning';
import { weekReview, weekToReview, type WeekReviewInput } from '../../src/domain/week-review';
import type { Meal, MealTag, Session } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const MON = '2026-06-01';
const at = (n: number): string => addDays(MON, n);
const S = (id: string, date: string, ex: string[], weight = 60): Session => {
  const s = mkSession(id, date, ex);
  return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 8, weight })] })) };
};
const meals = (n: number, tags: MealTag[], from = 0): Meal[] => Array.from({ length: n }, (_, i) => ({ id: `m${from + i}`, date: at(i % 7), time: '12:00', tags, name: null, imageId: null, detail: null, product: null }));
const creatine = (...days: number[]) => days.map((d) => ({ id: `intake-${at(d)}`, date: at(d), creatine: true, whey: d === 0 }));
const input = (o: Partial<WeekReviewInput> = {}): WeekReviewInput => ({
  weekStart: MON,
  today: at(6),
  plan: { ...emptyPlan(), defaultDays: [0, 2] },
  sessions: [S('p', at(-5), ['bench', 'row']), S('a', at(0), ['bench', 'row'], 65), S('b', at(2), ['row'])],
  exercises: [mkExercise('bench'), mkExercise('row', 'Row', { muscle: 'lats' }), mkExercise('squat', 'Squat', { muscle: 'quads' })],
  playlists: [mkPlaylist('legs', [['squat']])],
  runs: [],
  body: [],
  meals: [],
  intakes: [],
  ...o,
});

describe('bilan de la semaine', () => {
  it('séances, records, poids et compléments', () => {
    const b = (date: string, weightKg: number) => ({ id: `body-${date}`, date, weightKg, parts: {} });
    const r = weekReview(input({ body: [b(at(-20), 81), b(at(-9), 80.5), b(at(3), 80)], intakes: creatine(0, 1, 4), meals: [...meals(3, ['protein']), ...meals(1, ['drink'], 9)] }));
    expect(r).toMatchObject({ empty: false, sessions: 2, sets: 3, quota: { done: 2, target: 2 }, vsPrevious: { sessions: 1 }, creatine: 3, whey: 1, days: 7, bodyWeight: { from: 80.5, to: 80 } });
    expect(r.meals).toMatchObject({ total: 3, byTag: { protein: 3 } });
    expect(r.progress.map((p) => p.exerciseId)).toEqual(['bench', 'row']);
  });
  it('dimanche et lundi seulement on propose de la relire', () => {
    expect([0, 1, 5, 6].map((d) => weekToReview(at(d), MON))).toEqual([addDays(MON, -7), null, null, MON]);
  });
  it('créatine : rien si elle n’est pas prise en ce moment, zéro si elle est oubliée', () => {
    expect(weekReview(input()).creatine).toBeNull();
    expect(weekReview(input({ intakes: creatine(-10) })).creatine).toBe(0);
  });
  it('semaine en cours : pas de conseil avant dimanche ; semaine vide : aucun reproche', () => {
    expect(weekReview(input({ today: at(3) }))).toMatchObject({ tip: null, days: 4 });
    expect(weekReview(input({ weekStart: at(-70), sessions: [] }))).toMatchObject({ empty: true, tip: null });
  });
  it('un exo d’une playlist hors planning n’est pas un oubli ; au planning, si', () => {
    expect(weekReview(input()).forgotten).toEqual([]);
    const plan = { ...emptyPlan(), defaultDays: [0, 2], overrides: { [at(4)]: ['legs'] } };
    expect(weekReview(input({ plan })).tip).toEqual({ kind: 'muscle', muscle: 'quads' });
  });
});

describe('une seule chose à améliorer', () => {
  const tip = (o: Partial<WeekReviewInput>) => weekReview(input(o)).tip;
  it('les séances manquées passent avant tout', () => {
    expect(tip({ plan: { ...emptyPlan(), defaultDays: [0, 2, 4] }, meals: meals(7, ['carbs']) })).toEqual({ kind: 'sessions', missing: 1 });
  });
  it('protéines, puis créatine, puis légumes, puis courses, puis rien', () => {
    const both = meals(8, ['protein', 'veg']);
    expect(tip({ meals: [...meals(4, ['protein']), ...meals(4, ['carbs'], 10)], intakes: creatine(1) })).toEqual({ kind: 'protein', done: 4, total: 8 });
    expect(tip({ meals: both, intakes: creatine(1, 2) })).toEqual({ kind: 'creatine', days: 2 });
    expect(tip({ meals: meals(6, ['protein']) })).toEqual({ kind: 'veg', done: 0, total: 6 });
    expect(tip({ meals: both, plan: { ...emptyPlan(), defaultDays: [0, 2], weeklyRuns: 2 } })).toEqual({ kind: 'runs', missing: 2 });
    expect(tip({ meals: both, intakes: creatine(0, 1, 2, 3, 4) })).toEqual({ kind: 'none' });
  });
  it('trop peu de repas notés : pas de conclusion', () => {
    expect(tip({ meals: meals(4, ['carbs']) })).toEqual({ kind: 'none' });
  });
  it('un exo bloqué de la semaine', () => {
    const sessions = [0, 7, 14, 21, 28].map((d) => S(`s${d}`, at(1 - d), ['bench']));
    expect(tip({ sessions: [...sessions, S('x', at(3), ['bench'])] })).toMatchObject({ kind: 'plateau', plateau: { exerciseId: 'bench', sessions: 5 } });
  });
});
