import { describe, it, expect } from 'vitest';
import { STACK_STEPS, DUMBBELL_STEPS, defaultSteps, capSteps, nextStep, prevStep, nearestStep, onLadder, validateSteps, setWeightSteps, splitStack, stackKg } from '../../src/domain/weights';
import { mkExercise } from '../helpers/factories';

describe('échelons de poids', () => {
  it('stack de poulie : 4,5 · 9 · 14 · 18 · 23 · 27… jusqu’à 91 (relevés sur les carnets)', () => {
    expect(STACK_STEPS.slice(0, 6)).toEqual([4.5, 9, 14, 18, 23, 27]);
    expect(STACK_STEPS.at(-1)).toBe(91);
    for (const w of [32, 36, 41, 45, 50, 54, 59, 64, 68, 73, 77, 82, 86]) expect(STACK_STEPS).toContain(w);
  });
  it('les échelons sont strictement croissants', () => {
    for (const ladder of [STACK_STEPS, DUMBBELL_STEPS]) for (let i = 1; i < ladder.length; i++) expect(ladder[i]!).toBeGreaterThan(ladder[i - 1]!);
  });
  it('cylindres de 2,3 kg : une charge se lit en plaque + cylindres, et revient au même poids', () => {
    for (const plate of STACK_STEPS) for (const addOns of [0, 1, 2]) expect(splitStack(STACK_STEPS, stackKg(plate, addOns))).toEqual({ plate, addOns });
    expect(stackKg(14, 1)).toBe(16.3);
    expect([splitStack(STACK_STEPS, 20), splitStack(STACK_STEPS, 14 + 3 * 2.3), splitStack([], 9)]).toEqual([null, null, null]);
  });
  it('haltères : de 2 en 2 kg', () => {
    expect(DUMBBELL_STEPS.slice(0, 3)).toEqual([10, 12, 14]);
    expect(DUMBBELL_STEPS.at(-1)).toBe(50);
    expect(DUMBBELL_STEPS).toHaveLength(21);
    expect(new Set(DUMBBELL_STEPS.slice(1).map((w, i) => w - DUMBBELL_STEPS[i]!))).toEqual(new Set([2]));
  });
  it('échelons par défaut selon le matériel : poulie = stack, haltères = haltères, le reste = libre (null)', () => {
    expect(defaultSteps('cable')).toEqual([...STACK_STEPS]);
    expect(defaultSteps('dumbbell')).toEqual([...DUMBBELL_STEPS]);
    for (const e of ['barbell', 'machine', 'smith', 'bodyweight', 'ez_bar', 'plate', 'other', null] as const) expect(defaultSteps(e)).toBeNull();
  });
  it('capSteps : garde les échelons jusqu’au poids max de la machine', () => {
    expect(capSteps(STACK_STEPS, 68).at(-1)).toBe(68);
    expect(capSteps(STACK_STEPS, 4)).toEqual([]);
    expect(capSteps(STACK_STEPS, 1000)).toEqual([...STACK_STEPS]);
  });
  it('nextStep / prevStep : échelon voisin, null aux extrémités, y compris pour un poids hors échelon', () => {
    expect(nextStep(STACK_STEPS, 23)).toBe(27);
    expect(nextStep(STACK_STEPS, 20)).toBe(23);
    expect(nextStep(STACK_STEPS, 91)).toBeNull();
    expect(nextStep(STACK_STEPS, 0)).toBe(4.5);
    expect(prevStep(STACK_STEPS, 23)).toBe(18);
    expect(prevStep(STACK_STEPS, 25)).toBe(23);
    expect(prevStep(STACK_STEPS, 4.5)).toBeNull();
  });
  it('nearestStep : le plus proche, le plus bas à égalité', () => {
    expect(nearestStep(STACK_STEPS, 24)).toBe(23);
    expect(nearestStep(STACK_STEPS, 26)).toBe(27);
    expect(nearestStep(STACK_STEPS, 25)).toBe(23);
    expect(nearestStep(STACK_STEPS, 500)).toBe(91);
    expect(nearestStep([], 20)).toBeNull();
  });
  it('onLadder : tolérance de 0,05 kg', () => {
    expect(onLadder(STACK_STEPS, 45)).toBe(true);
    expect(onLadder(STACK_STEPS, 45.04)).toBe(true);
    expect(onLadder(STACK_STEPS, 46)).toBe(false);
  });
});

describe('validateSteps', () => {
  it('accepte une liste croissante de poids positifs, arrondis au centième', () => {
    expect(validateSteps([10, 20.004, 30])).toEqual({ ok: true, steps: [10, 20, 30] });
  });
  it('refuse vide, décroissant, doublon, négatif, NaN, trop grand, trop long', () => {
    for (const bad of [[], [20, 10], [10, 10], [-1, 5], [Number.NaN], [1001], Array.from({ length: 61 }, (_, i) => i + 1)]) expect(validateSteps(bad)).toMatchObject({ ok: false });
  });
});

describe('setWeightSteps', () => {
  it('change l’échelle d’un exo ; null = poids libre', () => {
    const ex = mkExercise('c', 'Cable curl', { equipment: 'cable' });
    const r = setWeightSteps(ex, [5, 10, 15]);
    expect(r).toMatchObject({ ok: true, exercise: { weightSteps: [5, 10, 15] } });
    expect(setWeightSteps(ex, null)).toMatchObject({ ok: true, exercise: { weightSteps: null } });
  });
  it('refuse une échelle qui ne contient pas l’objectif en cours', () => {
    const ex = mkExercise('c', 'Cable curl', { equipment: 'cable', weightSteps: [...STACK_STEPS], goalKg: 50 });
    expect(setWeightSteps(ex, [5, 10, 15])).toMatchObject({ ok: false });
    expect(setWeightSteps(ex, null)).toMatchObject({ ok: true });
  });
});
