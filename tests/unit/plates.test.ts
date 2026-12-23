import { describe, expect, it } from 'vitest';
import { PLATES, defaultBar, plateLoad } from '../../src/domain/plates';

describe('disques par côté', () => {
  it.each([
    [80, 20, [20, 10]],
    [100, 20, [20, 20]],
    [62.5, 20, [20, 1.25]],
    [22.5, 20, [1.25]],
    [47.5, 10, [15, 2.5, 1.25]],
    [60, 0, [20, 10]],
    [20, 20, []],
  ])('%d kg avec une barre de %d kg', (total, bar, side) => {
    expect(plateLoad(total, bar)).toEqual({ side, total, missing: 0 });
  });
  it('un poids impossible à faire pile : le plus proche en dessous, et ce qui manque', () => {
    expect(plateLoad(81, 20)).toEqual({ side: [20, 10], total: 80, missing: 1 });
    expect(plateLoad(64, 20)).toEqual({ side: [20, 1.25], total: 62.5, missing: 1.5 });
  });
  it('invalide ou plus léger que la barre : rien', () => {
    for (const w of [0, -5, 19, NaN, Infinity, 1001]) expect(plateLoad(w, 20)).toBeNull();
    expect(plateLoad(50, -1)).toBeNull();
  });
  it('propriété : toujours symétrique, jamais au-dessus, moins d’un petit disque de trop peu', () => {
    for (let w = 20; w <= 300; w += 0.5) {
      const r = plateLoad(w, 20)!;
      expect(20 + 2 * r.side.reduce((a, b) => a + b, 0)).toBeCloseTo(r.total, 6);
      expect(r.total).toBeLessThanOrEqual(w);
      expect(r.missing).toBeLessThan(2 * Math.min(...PLATES));
    }
  });
  it('barre par défaut selon le matériel', () => {
    expect([defaultBar('barbell'), defaultBar('ez_bar'), defaultBar('smith'), defaultBar('cable'), defaultBar(null)]).toEqual([20, 10, 20, null, null]);
  });
});
