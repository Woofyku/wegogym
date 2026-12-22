import { describe, it, expect } from 'vitest';
import { goalProgress, setGoal } from '../../src/domain/goals';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';
import type { Session } from '../../src/domain/types';

const sess = (id: string, date: string | null, weight: number, plus = 0): Session => {
  const s = mkSession(id, date, ['e']);
  s.exercises[0]!.sets = [mkSet({ kind: 'warmup', weight: 10, reps: 12 }), mkSet({ weight, plus, reps: 10 })];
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
  const ex = mkExercise('e', 'E', { goalKg: 60, plusKg: 2.3 });
  it('null sans objectif', () => {
    expect(goalProgress(mkExercise('e'), [sess('a', '2026-03-01', 40)])).toBeNull();
  });
  it('sans historique : 0 %, reste tout l’objectif', () => {
    expect(goalProgress(ex, [])).toEqual({ goalKg: 60, bestKg: null, pct: 0, remainingKg: 60, reached: false });
  });
  it('meilleure charge de travail (warm-up exclu, poids poulie inclus)', () => {
    const p = goalProgress(ex, [sess('a', '2026-03-01', 40), sess('b', '2026-03-08', 45, 1), sess('c', '2026-03-15', 42)]);
    expect(p).toEqual({ goalKg: 60, bestKg: 47.3, pct: 78.8, remainingKg: 12.7, reached: false });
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
