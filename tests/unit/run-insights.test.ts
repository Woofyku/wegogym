import { describe, expect, it } from 'vitest';
import { fitness, legDays, legsEffect, pacing, pacingSummary, raceTimes } from '../../src/domain/run-insights';
import { addDays } from '../../src/domain/planning';
import type { Run, RunDetail } from '../../src/domain/types';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const TODAY = '2026-12-20';
const detail = (o: Partial<RunDetail> = {}): RunDetail => ({ startedAt: null, name: null, elevationM: null, avgHr: null, maxHr: null, cadence: null, calories: null, splits: [], ...o });
/** Course il y a `ago` jours, à `pace` s/km. */
const run = (ago: number, km: number | null, pace: number, d?: Partial<RunDetail>): Run => ({ id: `r${ago}-${pace}`, date: addDays(TODAY, -ago), distanceKm: km, durationMin: km === null ? null : (km * pace) / 60, note: null, ...(d && { detail: detail(d) }) });

describe('allure à cardio égal', () => {
  it('même allure avec un cœur plus bas = progrès', () => {
    const f = fitness([run(40, 5, 330, { avgHr: 160 }), run(35, 5, 330, { avgHr: 160 }), run(10, 5, 330, { avgHr: 150 }), run(3, 5, 330, { avgHr: 150 })], TODAY)!;
    expect(f.hr).toBe(160);
    expect(f.points.map((p) => p.pace)).toEqual([330, 330, 309, 309]);
    expect(f.change).toBe(-21);
  });
  it('écarte les courses sans cœur, trop courtes, impossibles, ou à un cœur trop différent', () => {
    const ok = [run(9, 5, 330, { avgHr: 150 }), run(5, 5, 330, { avgHr: 150 }), run(4, 5, 330, { avgHr: 152 })];
    const f = fitness([...ok, run(3, 5, 330), run(2, 2, 330, { avgHr: 150 }), run(1, 10, 60, { avgHr: 150 }), run(0, 5, 330, { avgHr: 190 })], TODAY)!;
    expect(f.points.map((p) => p.run.id)).toEqual(ok.map((r) => r.id));
    expect(f.change).toBeNull(); // rien à comparer avant
  });
  it('null avec moins de 2 courses', () => {
    expect(fitness([], TODAY)).toBeNull();
    expect(fitness([run(1, 5, 330, { avgHr: 150 })], TODAY)).toBeNull();
  });
});

describe('temps sur 5 et 10 km', () => {
  it('5 km en 25 min : 10 km estimés à 52 min 07 (Riegel)', () => {
    const [five, ten] = raceTimes([run(10, 5, 300)], TODAY);
    expect(five).toMatchObject({ km: 5, estimate: { seconds: 1500 }, best: { seconds: 1500 } });
    expect(ten).toMatchObject({ km: 10, estimate: { seconds: 3127 }, best: null });
  });
  it('les 5 km les plus rapides d’affilée dans une course plus longue comptent', () => {
    const r = run(10, 8, 330, { splits: [360, 360, 300, 300, 300, 300, 300, 420] });
    expect(raceTimes([r], TODAY)[0]!.best).toMatchObject({ seconds: 1500 });
  });
  it('vieux de plus de 3 mois : reste un record, plus une estimation', () => {
    const t = raceTimes([run(200, 5, 280), run(5, 5, 330)], TODAY);
    expect(t[0]).toMatchObject({ best: { seconds: 1400 }, estimate: { seconds: 1650 } });
    expect(raceTimes([run(200, 5, 280)], TODAY)).toMatchObject([{ km: 5, estimate: null }]);
  });
  it('pas de 10 km estimé à partir de 3 km, ni de temps impossible', () => {
    expect(raceTimes([run(1, 3, 330)], TODAY).map((x) => x.km)).toEqual([5]);
    expect(raceTimes([run(1, 5, 100)], TODAY)).toEqual([]);
    expect(raceTimes([run(1, 6, 330, { splits: [1, 1, 1, 1, 1, 1] })], TODAY)[0]!.best).toBeNull();
  });
});

describe('régularité', () => {
  const p = (splits: number[], elevationM: number | null = null) => pacing(run(1, splits.length, 330, { splits, elevationM }));
  it('régulière, partie trop vite, finie plus fort', () => {
    expect(p([330, 332, 328, 334])).toEqual({ kind: 'steady', seconds: 0 });
    expect(p([300, 310, 400, 340, 350])).toEqual({ kind: 'fade', seconds: 40 }); // le km du milieu ne compte pas
    expect(p([350, 340, 320, 310])).toEqual({ kind: 'strong', seconds: 30 });
  });
  it('trop court, sans temps par km ou en côte : pas d’avis', () => {
    expect(p([300, 400])).toBeNull();
    expect(pacing(run(1, 5, 330))).toBeNull();
    expect(p([300, 310, 400, 420], 200)).toBeNull();
  });
  it('résumé des 10 dernières, dès 3 courses', () => {
    const many = Array.from({ length: 12 }, (_, i) => run(i, 4, 330, { splits: i < 4 ? [300, 300, 350, 350] : [330, 330, 330, 330] }));
    expect(pacingSummary(many)).toEqual({ steady: 6, fade: 4, strong: 0 });
    expect(pacingSummary(many.slice(0, 2))).toBeNull();
  });
});

describe('lendemain de jambes', () => {
  const ex = [mkExercise('squat', 'Squat', { muscle: 'quads' }), mkExercise('bench')];
  const leg = (ago: number, n = 3) => { const s = mkSession(`s${ago}`, addDays(TODAY, -ago), ['squat', 'bench']); s.exercises[0]!.sets = Array.from({ length: n }, () => mkSet()); return s; };
  it('un jour compte dès 3 vraies séries de jambes', () => {
    const warm = leg(3);
    warm.exercises[0]!.sets = Array.from({ length: 5 }, () => mkSet({ kind: 'warmup' }));
    expect([...legDays([leg(1), leg(2, 2), warm, mkSession('x', null, ['squat'])], ex)]).toEqual([addDays(TODAY, -1)]);
  });
  it('compare le lendemain aux jours reposés, dès 3 courses de chaque', () => {
    const days = legDays([leg(11), leg(21), leg(31)], ex);
    const runs = [run(10, 5, 360), run(20, 5, 360), run(30, 5, 360), run(5, 5, 330), run(15, 5, 330), run(25, 5, 330), run(9, 5, 600)];
    expect(legsEffect(runs, days, TODAY)).toEqual({ after: 360, rested: 330, runs: 3 }); // il y a 9 jours : ni l'un ni l'autre
    expect(legsEffect(runs.slice(1), days, TODAY)).toBeNull();
  });
});
