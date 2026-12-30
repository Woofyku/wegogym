import { describe, expect, it } from 'vitest';
import { titleSize } from '../../src/ui/lib/fit';

describe('taille du nom de séance', () => {
  it('un nom court prend toute la place, un nom long rétrécit sans devenir illisible', () => {
    expect(titleSize('Pull', 320, 104)).toBe(104);
    expect(titleSize('Upper body', 320, 104)).toBeLessThan(104);
    const sizes = ['Dos', 'Épaules', 'Pectoraux', 'Entraînement complet du haut du corps'].map((n) => titleSize(n, 320, 104));
    expect([...sizes].sort((a, b) => b - a)).toEqual(sizes);
    for (const n of ['', ' ', 'x'.repeat(200), 'WWWWWWWWWWWWWWWWWWWW']) expect(titleSize(n, 320, 104)).toBeGreaterThanOrEqual(36);
  });
});
