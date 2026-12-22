import { describe, it, expect } from 'vitest';
import { queryWords, searchExercises } from '../../src/domain/exercise-search';

const L = [
  { name: 'Bench press', aliases: ['Développé couché'] },
  { name: 'Incline bench press', aliases: [] },
  { name: 'Lat pulldown', aliases: ['Tirage vertical', 'Pulldown'] },
  { name: 'Hip adduction', aliases: ['Hip addiction'] },
  { name: 'Seated row', aliases: [] },
];

describe('recherche d’exercices', () => {
  it('requête vide : tout est renvoyé, dans l’ordre', () => {
    expect(searchExercises(L, '')).toEqual(L);
    expect(searchExercises(L, '   ')).toEqual(L);
  });
  it('ignore la casse et les accents, cherche aussi dans les alias', () => {
    expect(searchExercises(L, 'DEVELOPPE').map((x) => x.name)).toEqual(['Bench press']);
    expect(searchExercises(L, 'tirage').map((x) => x.name)).toEqual(['Lat pulldown']);
  });
  it('ignore un schéma de reps tapé par habitude (« 3x12 », « 4 × 10 », « 3x8-10 »)', () => {
    for (const q of ['bench 3x12', 'bench 4 × 10', '3x8-10 bench', 'bench 4*10']) expect(searchExercises(L, q).map((x) => x.name)).toContain('Bench press');
    expect(queryWords('3x12')).toEqual([]);
    expect(searchExercises(L, '3x12')).toEqual(L);
  });
  it('tous les mots doivent correspondre, dans n’importe quel ordre', () => {
    expect(searchExercises(L, 'press incline').map((x) => x.name)).toEqual(['Incline bench press']);
    expect(searchExercises(L, 'row zzz')).toEqual([]);
  });
  it('classe : nom exact, début du nom, mot, contient, alias', () => {
    const r = searchExercises(L, 'bench press').map((x) => x.name);
    expect(r).toEqual(['Bench press', 'Incline bench press']);
    expect(searchExercises(L, 'pulldown')[0]!.name).toBe('Lat pulldown');
  });
  it('retrouve un exo par une ancienne orthographe gardée en alias', () => {
    expect(searchExercises(L, 'addiction').map((x) => x.name)).toEqual(['Hip adduction']);
  });
  it('requête très longue ou hostile : pas d’exception, résultat vide', () => {
    expect(() => searchExercises(L, 'a'.repeat(100000))).not.toThrow();
    expect(searchExercises(L, '<script>alert(1)</script>')).toEqual([]);
    expect(searchExercises(L, '.*+?^${}()|[]\\')).toEqual(L); // que de la ponctuation = pas de filtre
  });
});
