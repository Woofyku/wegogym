import { describe, it, expect } from 'vitest';
import { MAX_SETUP_LENGTH, setDefaultSetup } from '../../src/domain/exercise-editor';
import { mkExercise } from '../helpers/factories';

describe('setDefaultSetup — réglage machine, vide par défaut', () => {
  const ex = mkExercise('e', 'Leg extension');
  it('un exo neuf n’a aucun réglage', () => {
    expect(ex.defaultSetup).toBeNull();
  });
  it('enregistre un texte libre (ex. deux réglages d’une machine jambes)', () => {
    const r = setDefaultSetup(ex, '  seat 4 · back 3 ');
    expect(r).toEqual({ ok: true, exercise: { ...ex, defaultSetup: 'seat 4 · back 3' } });
    expect(ex.defaultSetup).toBeNull(); // l'original n'est pas modifié
  });
  it('replie les espaces multiples et les retours à la ligne', () => {
    expect(setDefaultSetup(ex, 'seat   4\n back 3')).toMatchObject({ exercise: { defaultSetup: 'seat 4 back 3' } });
  });
  it('vide ou null efface le réglage', () => {
    const set = setDefaultSetup(ex, 'h17');
    if (!set.ok) throw new Error('unexpected');
    expect(setDefaultSetup(set.exercise, '   ')).toMatchObject({ ok: true, exercise: { defaultSetup: null } });
    expect(setDefaultSetup(set.exercise, null)).toMatchObject({ ok: true, exercise: { defaultSetup: null } });
  });
  it('refuse un texte trop long (limite incluse acceptée)', () => {
    expect(setDefaultSetup(ex, 'x'.repeat(MAX_SETUP_LENGTH))).toMatchObject({ ok: true });
    expect(setDefaultSetup(ex, 'x'.repeat(MAX_SETUP_LENGTH + 1))).toMatchObject({ ok: false });
  });
  it('refuse les caractères de contrôle et de direction de texte', () => {
    for (const bad of ['a\u0000b', 'a\u202Eb', 'a\u200Bb', 'a\u0007b']) {
      expect(setDefaultSetup(ex, bad), JSON.stringify(bad)).toMatchObject({ ok: false });
    }
  });
});
