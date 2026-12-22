import { describe, it, expect } from 'vitest';
import { LIBRARY } from '../../src/domain/library';
import { exerciseDescription, exerciseInfo } from '../../src/domain/library-info';
import { mkExercise } from '../helpers/factories';

describe('infos de bibliothèque (descriptions)', () => {
  it('décrit presque tous les exos de la bibliothèque (≥ 90 %)', () => {
    const described = LIBRARY.filter((e) => (exerciseInfo(e)?.steps.length ?? 0) >= 2);
    expect(described.length / LIBRARY.length).toBeGreaterThan(0.9);
  });

  it('les textes sont du texte brut : jamais de balise', () => {
    for (const e of LIBRARY) {
      for (const s of exerciseInfo(e)?.steps ?? []) {
        expect(s, e.name).not.toMatch(/[<>]/);
        expect(s.length, e.name).toBeGreaterThan(3); // « Repeat. » est une étape valable
        expect(s.length, e.name).toBeLessThan(1500);
      }
    }
  });

  it('exerciseInfo : indéfini pour un exo perso', () => {
    expect(exerciseInfo(mkExercise('x'))).toBeUndefined();
  });

  it('exerciseDescription : la description de l’utilisateur prime, sinon la bibliothèque, sinon vide', () => {
    const lib = LIBRARY.find((e) => e.name === 'Leg extension')!;
    expect(exerciseDescription(lib).length).toBeGreaterThanOrEqual(2);
    expect(exerciseDescription({ ...lib, description: 'Mon réglage\nGarder le dos collé' })).toEqual([
      'Mon réglage',
      'Garder le dos collé',
    ]);
    expect(exerciseDescription(mkExercise('perso'))).toEqual([]);
  });
});
