import { describe, it, expect } from 'vitest';
import { newRun, updateRun, runsInWeek, runProgress, paceSec, paceTrend, runRecords, weeklyKm } from '../../src/domain/runs';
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
    expect(paceSec(run({ distanceKm: 5, durationMin: 30 }))).toBe(360);
    expect(paceSec(run({ distanceKm: null }))).toBeNull();
    expect(paceSec(run({ durationMin: null }))).toBeNull();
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

describe('courses — allure, records, semaines', () => {
  const detail = (splits: number[]) => ({ startedAt: null, name: null, elevationM: null, avgHr: null, maxHr: null, cadence: null, calories: null, splits });
  it('tendance : temps total / distance totale des 4 dernières semaines, comparés aux 4 d’avant', () => {
    const runs = [run({ id: 'a', date: '2026-03-20', distanceKm: 10, durationMin: 50 }), run({ id: 'b', date: '2026-03-01', distanceKm: 2, durationMin: 16 }), run({ id: 'c', date: '2026-02-10', distanceKm: 5, durationMin: 30 }), run({ id: 'd', date: '2026-03-19', durationMin: null })];
    expect(paceTrend(runs, '2026-03-22')).toEqual({ pace: 330, change: -30 });
    expect(paceTrend(runs.slice(0, 1), '2026-03-22')).toEqual({ pace: 300, change: null });
    expect(paceTrend(runs, '2026-08-01')).toBeNull();
  });
  it('records : la plus longue, la meilleure allure dès 3 km, le meilleur kilomètre', () => {
    const sprint = run({ id: 's', distanceKm: 1, durationMin: 4 });
    const long = run({ id: 'l', distanceKm: 12, durationMin: 72, detail: detail([350, 340]) });
    const fast = run({ id: 'f', distanceKm: 5, durationMin: 25, detail: detail([310, 290, 300]) });
    const r = runRecords([sprint, long, fast]);
    expect([r.longest?.id, r.fastest?.id, r.bestKm?.run.id, r.bestKm?.seconds]).toEqual(['l', 'f', 'f', 290]);
    expect(runRecords([])).toEqual({ longest: null, fastest: null, bestKm: null });
  });
  it('kilomètres par semaine, semaines vides comprises', () => {
    const w = weeklyKm([run({ date: '2026-03-17' }), run({ id: 'x', date: '2026-03-22', distanceKm: 3.25 }), run({ id: 'y', date: '2026-03-02' })], '2026-03-22', 3);
    expect(w).toEqual([{ weekStart: '2026-03-02', km: 5, runs: 1 }, { weekStart: '2026-03-09', km: 0, runs: 0 }, { weekStart: '2026-03-16', km: 8.3, runs: 2 }]);
  });
  it('corriger une course garde ses détails', () => {
    const r = updateRun(run({ detail: detail([300]) }), { distanceKm: 6 });
    expect(r.ok && r.run).toMatchObject({ distanceKm: 6, detail: { splits: [300] } });
  });
});
