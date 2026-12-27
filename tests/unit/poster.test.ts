import { describe, expect, it } from 'vitest';
import { FIGURE_MAX, fitPoster } from '../../src/ui/lib/poster';

describe('affiche de l’accueil', () => {
  it('grand écran : figure entière et toutes les plaques', () => {
    expect(fitPoster(915, 90, 0.75, 6, 6)).toEqual({ figure: FIGURE_MAX, rows: 6 });
  });
  it('petit écran : la figure rapetisse, puis la pile perd des plaques', () => {
    const [mid, small] = [fitPoster(786, 90, 0.75, 6, 6), fitPoster(640, 90, 0.75, 6, 6)];
    expect(mid.figure).toBeLessThan(FIGURE_MAX);
    expect(small.rows).toBeLessThan(mid.rows);
  });
  it('tient toujours dans l’écran, tant que la figure n’est pas à son minimum', () => {
    for (let tall = 560; tall <= 1000; tall += 10) for (const body of [0.45, 0.7, 0.95]) for (const count of [1, 4, 6, 9]) {
      const { figure, rows } = fitPoster(tall, 110, body, count, 6);
      expect(rows).toBeGreaterThanOrEqual(Math.min(count, 4));
      if (figure > 180) expect(222 + 110 + rows * 52 + figure * body).toBeLessThanOrEqual(tall + 1);
    }
  });
  it('une séance courte garde tous ses exos', () => {
    expect(fitPoster(560, 110, 0.9, 3, 6).rows).toBe(3);
  });
});
