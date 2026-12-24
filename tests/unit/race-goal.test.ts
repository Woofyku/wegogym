import { describe, expect, it } from 'vitest';
import { addDays, emptyPlan } from '../../src/domain/planning';
import { parseRaceTime, raceProgress, setRaceGoal } from '../../src/domain/race-goal';
import type { RaceGoal, Run } from '../../src/domain/types';

const TODAY = '2026-12-24'; // un jeudi
const run = (ago: number, km: number, pace: number): Run => ({ id: `r${ago}`, date: addDays(TODAY, -ago), distanceKm: km, durationMin: (km * pace) / 60, note: null });
const goal: RaceGoal = { km: 10, seconds: 3000, date: '2027-03-15' };

describe('temps tapé', () => {
  it.each([
    ['50', 10, 3000], ['49:30', 10, 2970], ['1:45:00', 21.1, 6300], ['1:45', 21.1, 6300], ['1h45', 21.1, 6300], ['3:30', 42.2, 12600],
    [' 25:00 ', 5, 1500], ['59:59', 21.1, 3599], ['1h05', 10, 3900],
  ])('%s sur %s km = %s s', (text, km, s) => expect(parseRaceTime(text, km)).toBe(s));
  it.each(['', 'abc', '49:75', '1:60:00', '49:3', '-5', '1:2:3', '49.5', '9999'])('« %s » n’est pas un temps', (text) => expect(parseRaceTime(text, 10)).toBeNull());
});

describe('choisir l’objectif', () => {
  it('enregistre, remplace et retire sans toucher au reste du planning', () => {
    const plan = { ...emptyPlan(), weeklyRuns: 2 };
    const r = setRaceGoal(plan, goal, TODAY);
    expect(r).toEqual({ ok: true, plan: { ...plan, raceGoal: goal } });
    expect(plan).not.toHaveProperty('raceGoal');
    const off = setRaceGoal((r as { plan: typeof plan }).plan, null, TODAY);
    expect(off).toEqual({ ok: true, plan });
  });
  it.each<[string, Partial<RaceGoal>]>([['distance inconnue', { km: 7 }], ['trop rapide', { seconds: 600 }], ['trop lent', { seconds: 20000 }], ['temps vide', { seconds: 0 }], ['date impossible', { date: '2027-02-30' }], ['date passée', { date: '2026-12-23' }]])('refuse : %s', (_n, o) => {
    expect(setRaceGoal(emptyPlan(), { ...goal, ...o }, TODAY).ok).toBe(false);
  });
  it('accepte aujourd’hui et sans date', () => {
    expect(setRaceGoal(emptyPlan(), { ...goal, date: TODAY }, TODAY).ok).toBe(true);
    expect(setRaceGoal(emptyPlan(), { ...goal, date: null }, TODAY).ok).toBe(true);
  });
});

describe('où j’en suis', () => {
  it('temps du jour, secondes à gagner, allure à tenir, jours restants', () => {
    const p = raceProgress(goal, [run(3, 10, 312)], TODAY);
    expect(p).toMatchObject({ estimate: { seconds: 3120 }, gap: 120, pace: 300, daysLeft: 81 });
  });
  it('une estimation par semaine, seulement depuis la première course, et elle s’améliore', () => {
    const p = raceProgress(goal, [run(30, 10, 330), run(16, 10, 320), run(2, 10, 312)], TODAY);
    expect(p.points.map((x) => x.seconds)).toEqual([3300, 3300, 3200, 3200, 3120]);
    expect(p.points.at(-1)!.date).toBe(TODAY);
    expect(new Set(p.points.map((x) => x.date)).size).toBe(p.points.length);
  });
  it('objectif atteint : plus rien à gagner', () => {
    expect(raceProgress(goal, [run(3, 10, 298)], TODAY).gap).toBeLessThanOrEqual(0);
  });
  it('course trop courte pour la distance : pas d’estimation, et la distance qu’il faut', () => {
    const p = raceProgress({ ...goal, km: 42.2, seconds: 14400 }, [run(3, 10, 312)], TODAY);
    expect(p).toMatchObject({ estimate: null, gap: null, points: [], minKm: 16.9 });
    expect(raceProgress({ ...goal, km: 42.2, seconds: 14400 }, [run(3, 16.9, 312)], TODAY).estimate).not.toBeNull();
    expect(raceProgress({ ...goal, km: 5, seconds: 1500 }, [], TODAY).minKm).toBe(3);
  });
  it('semi : les temps au kilomètre ne sont pas additionnés comme 21,1', () => {
    const r = { ...run(3, 25, 300), detail: { startedAt: null, name: null, elevationM: null, avgHr: null, maxHr: null, cadence: null, calories: null, splits: Array.from({ length: 25 }, () => 300) } };
    const seconds = raceProgress({ km: 21.1, seconds: 6300, date: null }, [r], TODAY).estimate!.seconds;
    expect(seconds).toBeGreaterThan(6200);
    expect(seconds).toBeLessThan(6331);
  });
  it('course passée : jours négatifs, sans date : null', () => {
    expect(raceProgress({ ...goal, date: '2026-12-20' }, [], TODAY).daysLeft).toBe(-4);
    expect(raceProgress({ ...goal, date: null }, [], TODAY).daysLeft).toBeNull();
  });
});
