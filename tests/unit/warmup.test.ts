import { describe, expect, it } from 'vitest';
import { addWarmups } from '../../src/domain/session-builder';
import { alreadyWarm, warmupSets } from '../../src/domain/warmup';
import { DUMBBELL_STEPS, STACK_STEPS } from '../../src/domain/weights';
import type { Equipment } from '../../src/domain/types';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const of = (equipment: Equipment, kg: number | null, bar: number | null = null, steps: readonly number[] | null = null, warm = false) =>
  warmupSets(mkExercise('e', 'E', { equipment, weightSteps: steps ? [...steps] : null, bodyweight: equipment === 'bodyweight' }), kg, bar, warm).map((s) => [s.reps, s.weight]);

describe('séries d’échauffement', () => {
  it('barre à 60 kg : 20, 40 puis 50', () => {
    expect(of('barbell', 60, 20)).toEqual([[12, 20], [8, 40], [4, 50]]);
  });
  it('barre à 100 kg : des disques faciles', () => {
    expect(of('barbell', 100, 20)).toEqual([[12, 35], [8, 65], [4, 85]]);
  });
  it('sur les échelons de la poulie et des haltères', () => {
    expect(of('cable', 45, null, STACK_STEPS)).toEqual([[12, 14], [8, 27], [4, 36]]);
    expect(of('dumbbell', 24, null, DUMBBELL_STEPS)).toEqual([[12, 10], [8, 16], [4, 20]]);
  });
  it('poids léger : moins de séries, jamais deux fois le même poids ni le poids de travail', () => {
    expect(of('dumbbell', 14, null, DUMBBELL_STEPS)).toEqual([[12, 10], [4, 12]]);
    expect(of('dumbbell', 10, null, DUMBBELL_STEPS)).toEqual([]);
    expect(of('barbell', 20, 20)).toEqual([]);
    for (const kg of [22.5, 30, 42.5, 55, 77.5, 140]) for (const bar of [20, 10, 0]) {
      const w = of('barbell', kg, bar).map((x) => x[1]!);
      expect(w).toEqual([...new Set(w)].sort((a, b) => a - b));
      for (const x of w) { expect(x).toBeLessThan(kg); expect(x).toBeGreaterThanOrEqual(bar); expect(x).toBeGreaterThan(0); }
    }
  });
  it('muscle déjà chaud : une seule série', () => {
    expect(of('barbell', 60, 20, null, true)).toEqual([[8, 40]]);
  });
  it('sans poids, ou au poids du corps : rien', () => {
    expect(of('machine', null)).toEqual([]);
    expect(of('machine', 0)).toEqual([]);
    expect(of('bodyweight', 20)).toEqual([]);
  });
});

describe('muscle déjà chaud', () => {
  const list = [mkExercise('bench', 'B', { secondary: ['triceps'] }), mkExercise('dips', 'D', { muscle: 'triceps' }), mkExercise('row', 'R', { muscle: 'lats' })];
  const s = mkSession('s', '2026-12-24', ['bench', 'dips', 'row']);
  it('muscle principal ou secondaire d’un exo déjà fait', () => {
    expect(alreadyWarm(s, 1, list)).toBe(true);
    expect(alreadyWarm(s, 2, list)).toBe(false);
  });
  it('un exo pas commencé, ou seulement échauffé, ne compte pas', () => {
    const only = (sets: ReturnType<typeof mkSet>[]) => ({ ...s, exercises: s.exercises.map((e, i) => (i === 0 ? { ...e, sets } : e)) });
    expect(alreadyWarm(only([]), 1, list)).toBe(false);
    expect(alreadyWarm(only([mkSet({ kind: 'warmup' })]), 1, list)).toBe(false);
    expect(alreadyWarm(only([mkSet({ reps: null, weight: null })]), 1, list)).toBe(false);
  });
});

describe('ajoutées à la séance', () => {
  it('avant les séries de travail, et à la place d’un échauffement resté vide', () => {
    const s = mkSession('s', '2026-12-24', ['bench']);
    s.exercises[0]!.sets = [mkSet({ kind: 'warmup', weight: null, reps: null }), mkSet({ weight: null, reps: null })];
    const r = addWarmups(s, 0, [{ weight: 20, reps: 12 }, { weight: 40, reps: 8 }]);
    expect(r.ok && r.session.exercises[0]!.sets.map((x) => [x.kind, x.weight, x.reps])).toEqual([['warmup', 20, 12], ['warmup', 40, 8], ['work', null, null]]);
    expect(s.exercises[0]!.sets).toHaveLength(2);
  });
  it('refuse un exo absent, un poids impossible, trop de séries', () => {
    const s = mkSession('s', '2026-12-24', ['bench']);
    expect(addWarmups(s, 3, []).ok).toBe(false);
    expect(addWarmups(s, 0, [{ weight: -1, reps: 5 }]).ok).toBe(false);
    expect(addWarmups(s, 0, Array.from({ length: 60 }, () => ({ weight: 20, reps: 5 }))).ok).toBe(false);
  });
});
