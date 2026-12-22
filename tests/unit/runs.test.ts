import { describe, it, expect } from 'vitest';
import { newRun, updateRun, runsInWeek, runProgress, paceMinPerKm } from '../../src/domain/runs';
import { emptyPlan, setWeeklyRuns } from '../../src/domain/planning';
import type { Run } from '../../src/domain/types';

const run = (o: Partial<Run> = {}): Run => ({ id: 'r1', date: '2026-03-17', distanceKm: 5, durationMin: 30, note: null, ...o });
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};
const plan2 = (() => {
  const p = setWeeklyRuns(emptyPlan(), 2);
  if (!p.ok) throw new Error('runs');
  return p.plan;
})();

describe('courses — enregistrer une course', () => {
  it('une course : date obligatoire, distance et durée facultatives', () => {
    expect(ok(newRun('r1', '2026-03-17', {})).run).toEqual({ id: 'r1', date: '2026-03-17', distanceKm: null, durationMin: null, note: null });
    expect(ok(newRun('r2', '2026-03-17', { distanceKm: 5.123, durationMin: 31.4, note: '  easy  ' })).run).toMatchObject({ distanceKm: 5.12, durationMin: 31.4, note: 'easy' });
  });
  it('refuse une date invalide, une distance ou une durée absurde, une note trop longue', () => {
    expect(newRun('r', '2026-02-30', {})).toMatchObject({ ok: false });
    expect(newRun('r', 'hier', {})).toMatchObject({ ok: false });
    for (const distanceKm of [0, -1, 301, Number.NaN, Number.POSITIVE_INFINITY]) expect(newRun('r', '2026-03-17', { distanceKm })).toMatchObject({ ok: false });
    for (const durationMin of [0, -5, 1441, Number.NaN]) expect(newRun('r', '2026-03-17', { durationMin })).toMatchObject({ ok: false });
    expect(newRun('r', '2026-03-17', { note: 'x'.repeat(201) })).toMatchObject({ ok: false });
    expect(newRun('', '2026-03-17', {})).toMatchObject({ ok: false });
  });
  it('modifier : seuls les champs fournis changent, null efface', () => {
    const r = ok(updateRun(run(), { distanceKm: 6 })).run;
    expect(r).toMatchObject({ distanceKm: 6, durationMin: 30, date: '2026-03-17' });
    expect(ok(updateRun(run(), { durationMin: null })).run.durationMin).toBeNull();
    expect(updateRun(run(), { distanceKm: -2 })).toMatchObject({ ok: false });
    expect(updateRun(run(), { date: 'x' })).toMatchObject({ ok: false });
  });
  it('allure min/km', () => {
    expect(paceMinPerKm(run({ distanceKm: 5, durationMin: 30 }))).toBe(6);
    expect(paceMinPerKm(run({ distanceKm: null }))).toBeNull();
    expect(paceMinPerKm(run({ durationMin: null }))).toBeNull();
  });
});

describe('courses — la semaine', () => {
  const runs = [run({ id: 'a', date: '2026-03-16' }), run({ id: 'b', date: '2026-03-22', distanceKm: 8, durationMin: 45 }), run({ id: 'c', date: '2026-03-23' }), run({ id: 'd', date: '2026-03-15' })];
  it('runsInWeek : du lundi au dimanche, triées par date', () => {
    expect(runsInWeek(runs, '2026-03-16').map((r) => r.id)).toEqual(['a', 'b']);
    expect(runsInWeek(runs, '2026-03-23').map((r) => r.id)).toEqual(['c']);
  });
  it('runProgress : fait / objectif, km et minutes de la semaine', () => {
    expect(runProgress(plan2, runs, '2026-03-16')).toEqual({ target: 2, done: 2, remaining: 0, reached: true, km: 13, minutes: 75 });
    expect(runProgress(plan2, runs, '2026-03-23')).toEqual({ target: 2, done: 1, remaining: 1, reached: false, km: 5, minutes: 30 });
  });
  it('sans objectif : on compte quand même ; sans objectif ni course : null', () => {
    expect(runProgress(emptyPlan(), runs, '2026-03-16')).toEqual({ target: null, done: 2, remaining: null, reached: false, km: 13, minutes: 75 });
    expect(runProgress(emptyPlan(), [], '2026-03-16')).toBeNull();
  });
  it('avec objectif mais aucune course cette semaine : 0 fait', () => {
    expect(runProgress(plan2, [], '2026-03-16')).toEqual({ target: 2, done: 0, remaining: 2, reached: false, km: 0, minutes: 0 });
  });
});
