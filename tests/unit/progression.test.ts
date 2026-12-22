import { describe, it, expect } from 'vitest';
import { suggestNext, defaultStep } from '../../src/domain/progression';
import type { SetEntry } from '../../src/domain/types';

const w = (weight: number, reps: number | null, o: Partial<SetEntry> = {}): SetEntry => ({
  kind: 'work', weight, plus: 0, reps, repsMax: null, approx: false, drop: false, tags: [], note: null, ...o,
});
const range = { min: 8, max: 12 };

describe('defaultStep', () => {
  it('poulie/machine : un micro-disque ; barre et haltères : 2,5 ; poids du corps : 0', () => {
    expect(defaultStep('cable', 2.3)).toBe(2.3);
    expect(defaultStep('machine', 2.3)).toBe(2.3);
    expect(defaultStep('barbell', 2.3)).toBe(2.5);
    expect(defaultStep('dumbbell', 2.3)).toBe(2);
    expect(defaultStep('bodyweight', 2.3)).toBe(0);
    expect(defaultStep(null, 2.3)).toBe(2.5);
  });
});

describe('suggestNext (double progression)', () => {
  const base = { plusKg: 2.3, step: 2.5, range };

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
    expect(s.reason).toMatch(/A MONTER/i);
  });

  it('ne monte pas si la douleur est élevée, même en haut de fourchette', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, 12), w(100, 12)], pain: 4 });
    expect(s).toMatchObject({ action: 'hold', weight: 100 });
    expect(s.reason).toMatch(/douleur/i);
  });

  it('ignore chauffes et dégressives pour décider', () => {
    const s = suggestNext({
      ...base,
      lastSets: [w(40, 15, { kind: 'warmup' }), w(100, 12), w(100, 12), w(60, 6, { drop: true })],
    });
    expect(s).toMatchObject({ action: 'increase', weight: 102.5 });
  });

  it('compte les micro-disques dans la charge de référence', () => {
    const s = suggestNext({
      plusKg: 2.3, step: 2.3, range,
      lastSets: [w(25, 12, { plus: 1 }), w(25, 12, { plus: 1 })],
    });
    expect(s.weight).toBeCloseTo(25 + 2.3 + 2.3, 5);
  });

  it('sans reps connues : garde la charge', () => {
    const s = suggestNext({ ...base, lastSets: [w(100, null)] });
    expect(s).toMatchObject({ action: 'hold', weight: 100 });
  });

  it('poids du corps (pas de 0) : ajoute des reps puis reste', () => {
    const s = suggestNext({ plusKg: 2.3, step: 0, range, lastSets: [w(0, 12), w(0, 12)] });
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
