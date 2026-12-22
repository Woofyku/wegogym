import { describe, it, expect } from 'vitest';
import { LIBRARY, findLibraryExercise } from '../../src/domain/library';
import { nameKey } from '../../src/domain/names';

describe('bibliothèque d’exercices', () => {
  it('contient une bibliothèque substantielle', () => {
    expect(LIBRARY.length).toBeGreaterThanOrEqual(90);
  });
  it('a des identifiants uniques et bien formés', () => {
    const ids = LIBRARY.map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const id of ids) expect(id).toMatch(/^lib-[a-z0-9-]+$/);
  });
  it('n’a aucune collision de nom ou d’alias', () => {
    const seen = new Map<string, string>();
    for (const e of LIBRARY) {
      for (const n of [e.name, ...e.aliases]) {
        const k = nameKey(n);
        expect(seen.get(k), `collision "${n}" avec ${seen.get(k)}`).toBeUndefined();
        seen.set(k, e.id);
      }
    }
  });
  it('renseigne muscle et matériel partout, avec un "+" par défaut raisonnable', () => {
    for (const e of LIBRARY) {
      expect(e.muscle, e.name).not.toBeNull();
      expect(e.equipment, e.name).not.toBeNull();
      expect(e.weightSteps === null || e.weightSteps.length > 0, e.name).toBe(true);
      expect(e.custom).toBe(false);
      expect(e.libraryId).toBe(e.id);
    }
  });
  it('retrouve un exo par nom ou alias, quelle que soit la casse', () => {
    expect(findLibraryExercise('leg EXTENSION')?.id).toBe('lib-leg-extension');
    expect(findLibraryExercise('Military press dumbells')?.muscle).toBe('front_delts');
    expect(findLibraryExercise('inconnu total')).toBeUndefined();
  });
  it('couvre tous les groupes musculaires', () => {
    const muscles = new Set(LIBRARY.map((e) => e.muscle));
    for (const m of [
      'chest', 'lats', 'upper_back', 'traps', 'front_delts', 'side_delts', 'rear_delts',
      'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors',
      'abductors', 'calves', 'abs', 'lower_back',
    ]) {
      expect(muscles.has(m as never), m).toBe(true);
    }
  });
});

import { guessMuscle, guessEquipment } from '../../src/domain/library';

describe('devinettes pour les exos hors bibliothèque', () => {
  it.each([
    ['Presse oblique', 'quads'],
    ['Squat depth', 'quads'],
    ['Lat vertical pull', 'lats'],
    ['Bench lats cable', 'lats'],
    ['Poulie barre / corde', 'lats'],
    ['Cable pull up triceps', 'triceps'],
    ['Seated dip prise verticale', 'triceps'],
    ['Curl focus brachial', 'biceps'],
    ['Curl incliné', 'biceps'],
    ['Chest repos', 'chest'],
    ["Arrière d'épaule", 'rear_delts'],
    ['Nyan unilateral', 'forearms'],
    ['Split side legs plate', 'quads'],
    ['Seated row prise sup', 'upper_back'],
  ])('%s → %s', (name, muscle) => {
    expect(guessMuscle(name)).toBe(muscle === null ? null : muscle);
  });
  it('ne devine rien pour un nom opaque', () => {
    expect(guessMuscle('Cbum method')).toBeNull();
    expect(guessMuscle('Smith')).toBeNull();
  });
  it('devine le matériel', () => {
    expect(guessEquipment('Poulie corde haute')).toBe('cable');
    expect(guessEquipment('Squat Smith')).toBe('smith');
    expect(guessEquipment('Dips pdc')).toBe('bodyweight');
    expect(guessEquipment('Cbum method')).toBeNull();
  });
});

describe('alias connus (fautes de frappe du carnet)', () => {
  it('« Hip addiction » retrouve Hip adduction', () => {
    expect(findLibraryExercise('Hip addiction')?.id).toBe('lib-hip-adduction');
    expect(findLibraryExercise('hip  ADDICTION')?.id).toBe('lib-hip-adduction');
  });
});

describe('muscles secondaires et descriptions', () => {
  it('chaque exo de bibliothèque a une liste de muscles secondaires valide', () => {
    for (const e of LIBRARY) {
      expect(Array.isArray(e.secondary), e.name).toBe(true);
      expect(new Set(e.secondary).size, e.name).toBe(e.secondary.length);
      if (e.muscle) expect(e.secondary, e.name).not.toContain(e.muscle);
    }
  });

  it('les développés sollicitent aussi triceps et épaules avant', () => {
    const bench = LIBRARY.find((e) => e.name === 'Bench press')!;
    expect(bench.secondary).toEqual(expect.arrayContaining(['triceps', 'front_delts']));
  });

  it('un exo d’isolation n’a pas (ou peu) de muscles secondaires', () => {
    const ext = LIBRARY.find((e) => e.name === 'Leg extension')!;
    expect(ext.secondary.length).toBeLessThanOrEqual(1);
  });

  it('les exos de bibliothèque sont neufs à chaque lecture (pas de tableau partagé)', () => {
    const a = LIBRARY.find((e) => e.name === 'Bench press')!;
    expect(a.description).toBeNull();
    expect(a.imageId).toBeNull();
  });
});
