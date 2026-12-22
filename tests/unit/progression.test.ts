import { describe, it, expect } from 'vitest';
import { suggestNext, defaultStep } from '../../src/domain/progression';
import { DUMBBELL_STEPS, STACK_STEPS } from '../../src/domain/weights';
import type { SetEntry } from '../../src/domain/types';

const w = (weight: number, reps: number | null, o: Partial<SetEntry> = {}): SetEntry => ({
  kind: 'work', weight, reps, repsMax: null, approx: false, drop: false, tags: [], note: null, ...o,
});
const range = { min: 8, max: 12 };

describe('defaultStep', () => {
  it('pas par défaut du poids libre : 2,5 (barre, machine, poulie sans échelle), 2 (haltères), 0 (poids du corps)', () => {
    expect(defaultStep('cable')).toBe(2.5); // sans échelle connue seulement
    expect(defaultStep('machine')).toBe(2.5);
    expect(defaultStep('barbell')).toBe(2.5);
    expect(defaultStep('dumbbell')).toBe(2);
    expect(defaultStep('bodyweight')).toBe(0);
    expect(defaultStep(null)).toBe(2.5);
  });
});

describe('suggestNext (double progression)', () => {
  const base = { steps: null, step: 2.5, range };

  it('pas d’historique : rien à suggérer', () => {
    expect(suggestNext({ ...base, lastSets: [] })).toEqual({ action: 'start', weight: null, reps: null, reason: expect.any(String) });
  });

  it('augmente la charge quand toutes les séries touchent le haut de la fourchette', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, 12), w(100, 12), w(100, 12)] });
    expect(s).toMatchObject({ action: 'increase', weight: 102.5, reps: 8 });
  });

  it('ajoute des reps tant que le haut de fourchette n’est pas atteint', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, 10), w(100, 9), w(100, 8)] });
    expect(s).toMatchObject({ action: 'add_reps', weight: 100, reps: 11 });
  });

  it('garde la charge si on est sous le bas de fourchette', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, 6), w(100, 5)] });
    expect(s).toMatchObject({ action: 'hold', weight: 100 });
  });

  it('respecte le tag A MONTER', () => {
    const s = suggestNext({ ...base, lastSets: [w(17, 14, { tags: ['to_increase'] })], range: { min: 12, max: 15 } });
    expect(s).toMatchObject({ action: 'increase', weight: 19.5 });
    expect(s.reason).toMatch(/to increase/i);
  });

  it('ignore chauffes et dégressives pour décider', () => {
    const s = suggestNext({
      ...base,
      lastSets: [w(40, 15, { kind: 'warmup' }), w(100, 12), w(100, 12), w(60, 6, { drop: true })],
    });
    expect(s).toMatchObject({ action: 'increase', weight: 102.5 });
  });

  it('poulie : monte à l’échelon suivant du stack (23 → 27, pas de +2,5)', () => {
    const s = suggestNext({ steps: STACK_STEPS, step: 2.5, range, lastSets: [w(23, 12), w(23, 12)] });
    expect(s).toMatchObject({ action: 'increase', weight: 27 });
  });
  it('poulie : le tag « to increase » passe aussi à l’échelon suivant', () => {
    const s = suggestNext({ steps: STACK_STEPS, step: 2.5, range, lastSets: [w(45, 10, { tags: ['to_increase'] })] });
    expect(s).toMatchObject({ action: 'increase', weight: 50 });
  });
  it('tout en haut du stack : on ne peut plus monter, on ajoute des reps', () => {
    const s = suggestNext({ steps: STACK_STEPS, step: 2.5, range, lastSets: [w(91, 12), w(91, 12)] });
    expect(s).toMatchObject({ action: 'add_reps', weight: 91 });
  });
  it('haltères : échelon de 2 kg', () => {
    const s = suggestNext({ steps: DUMBBELL_STEPS, step: 2, range, lastSets: [w(16, 12), w(16, 12)] });
    expect(s).toMatchObject({ action: 'increase', weight: 18 });
  });

  it('sans reps connues : garde la charge', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, null)] });
    expect(s).toMatchObject({ action: 'hold', weight: 100 });
  });

  it('poids du corps (pas de 0) : ajoute des reps puis reste', () => {
    const s = suggestNext({ steps: null, step: 0, range, lastSets: [w(0, 12), w(0, 12)] });
    expect(s).toMatchObject({ action: 'add_reps' });
  });

  it('utilise le haut de fourchette saisi dans la série quand il existe', () => {
    const s = suggestNext({
      ...base,
      range: undefined,
      lastSets: [w(86, 10, { repsMax: 12 }), w(86, 10, { repsMax: 12 })],
    });
    expect(s).toMatchObject({ action: 'add_reps', weight: 86, reps: 11 });
  });
});
