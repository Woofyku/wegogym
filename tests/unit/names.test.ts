import { describe, it, expect } from 'vitest';
import { nameKey, slug, distance } from '../../src/domain/names';

describe('names', () => {
  it('nameKey ignore casse, accents, ponctuation et espaces insécables', () => {
    expect(nameKey('  Poulie\u00a0barre / CORDE ')).toBe('poulie barre corde');
    expect(nameKey('Curl incliné')).toBe(nameKey('curl  INCLINE'));
  });
  it('slug est stable et sûr pour un identifiant', () => {
    expect(slug("Arrière d'épaule")).toBe('arriere-d-epaule');
    expect(slug('???')).toBe('sans-nom');
  });
  it('distance de Levenshtein', () => {
    expect(distance('hip adduction', 'hip addiction')).toBe(1);
    expect(distance('abc', 'abc')).toBe(0);
    expect(distance('', 'abc')).toBe(3);
  });
});
