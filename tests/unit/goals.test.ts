import { describe, it, expect } from 'vitest';
import { goalProgress, goalSteps, setGoal } from '../../src/domain/goals';
import { STACK_STEPS } from '../../src/domain/weights';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';
import type { Session } from '../../src/domain/types';

const sess = (id: string, date: string | null, weight: number): Session => {
  const s = mkSession(id, date, ['e']);
  s.exercises[0]!.sets = [mkSet({ kind: 'warmup', weight: 10, reps: 12 }), mkSet({ weight, reps: 10 })];
  return s;
};

describe('setGoal — objectif de charge par exercice', () => {
  const ex = mkExercise('e');
  it('définit, modifie et retire un objectif', () => {
    const a = setGoal(ex, 60);
    expect(a).toEqual({ ok: true, exercise: { ...ex, goalKg: 60 } });
    expect(ex.goalKg).toBeNull(); // l'exo d'origine n'est pas modifié
    if (!a.ok) return;
    expect(setGoal(a.exercise, 65)).toMatchObject({ ok: true, exercise: { goalKg: 65 } });
    expect(setGoal(a.exercise, null)).toMatchObject({ ok: true, exercise: { goalKg: null } });
  });
  it('arrondit à 0,1 kg', () => {
    expect(setGoal(ex, 47.34)).toMatchObject({ ok: true, exercise: { goalKg: 47.3 } });
  });
  it('refuse négatif, zéro, énorme, NaN, Infinity', () => {
    for (const v of [-5, 0, 1001, Number.NaN, Number.POSITIVE_INFINITY]) {
      expect(setGoal(ex, v)).toMatchObject({ ok: false });
    }
  });
});

describe('goalProgress — où j’en suis par rapport à l’objectif', () => {
  const ex = mkExercise('e', 'E', { goalKg: 60 });
  it('null sans objectif', () => {
    expect(goalProgress(mkExercise('e'), [sess('a', '2026-03-01', 40)])).toBeNull();
  });
  it('sans historique : 0 %, reste tout l’objectif', () => {
    expect(goalProgress(ex, [])).toEqual({ goalKg: 60, bestKg: null, pct: 0, remainingKg: 60, reached: false });
  });
  it('meilleure charge de travail (warm-up exclu)', () => {
    const p = goalProgress(ex, [sess('a', '2026-03-01', 40), sess('b', '2026-03-08', 45), sess('c', '2026-03-15', 42)]);
    expect(p).toEqual({ goalKg: 60, bestKg: 45, pct: 75, remainingKg: 15, reached: false });
  });
  it('objectif atteint ou dépassé : 100 % maximum, reste 0', () => {
    expect(goalProgress(ex, [sess('a', '2026-03-01', 62.5)])).toEqual({ goalKg: 60, bestKg: 62.5, pct: 100, remainingKg: 0, reached: true });
  });
  it('compte aussi les séances sans date', () => {
    expect(goalProgress(ex, [sess('old', null, 30)])?.bestKg).toBe(30);
  });
  it('ignore les autres exercices', () => {
    const other = mkSession('x', '2026-03-01', ['autre']);
    expect(goalProgress(ex, [other])?.bestKg).toBeNull();
  });
});

describe('setGoal — exo à échelons (poulie, haltères)', () => {
  const cable = mkExercise('c', 'Cable row', { equipment: 'cable', weightSteps: [...STACK_STEPS] });
  it('accepte un échelon de la machine', () => {
    expect(setGoal(cable, 50)).toMatchObject({ ok: true, exercise: { goalKg: 50 } });
    expect(setGoal(cable, 4.5)).toMatchObject({ ok: true, exercise: { goalKg: 4.5 } });
  });
  it('refuse un poids qui n’est pas un échelon et propose le plus proche', () => {
    const r = setGoal(cable, 48);
    expect(r).toMatchObject({ ok: false });
    if (!r.ok) expect(r.error).toMatch(/50 kg/);
  });
  it('un exo à poids libre garde l’arrondi à 0,1', () => {
    expect(setGoal(mkExercise('b', 'Bench', { equipment: 'barbell' }), 82.5)).toMatchObject({ ok: true, exercise: { goalKg: 82.5 } });
  });
});

describe('goalSteps — l’objectif en petites barres, une par échelon', () => {
  const cable = mkExercise('e', 'Cable row', { equipment: 'cable', weightSteps: [...STACK_STEPS], goalKg: 50 });
  it('des échelons du poids de départ jusqu’à l’objectif ; faits = ceux déjà atteints', () => {
    const g = goalSteps(cable, [sess('a', '2026-03-01', 32), sess('b', '2026-03-08', 41), sess('c', '2026-03-15', 36)]);
    expect(g).toEqual({ goalKg: 50, steps: [32, 36, 41, 45, 50], done: 3, bestKg: 41, reached: false });
  });
  it('sans historique : tous les échelons depuis le plus bas, aucun fait', () => {
    const g = goalSteps(cable, []);
    expect(g?.steps[0]).toBe(4.5);
    expect(g?.steps.at(-1)).toBe(50);
    expect(g?.done).toBe(0);
  });
  it('objectif atteint', () => {
    expect(goalSteps(cable, [sess('a', '2026-03-01', 50)])).toMatchObject({ reached: true, done: 1, steps: [50] });
  });
  it('null sans objectif ou pour un exo à poids libre', () => {
    expect(goalSteps({ ...cable, goalKg: null }, [])).toBeNull();
    expect(goalSteps({ ...cable, weightSteps: null }, [])).toBeNull();
  });
});
