import { describe, expect, it } from 'vitest';
import { daysIn, muscleHeat } from '../../src/domain/body-heat';

describe('couleur des muscles', () => {
  it('dix séries par semaine colorent à fond, au-delà rien de plus', () => {
    expect(muscleHeat([{ muscle: 'chest', sets: 40 }, { muscle: 'lats', sets: 20 }, { muscle: 'quads', sets: 90 }], 28)).toEqual({ chest: 1, lats: 0.5, quads: 1 });
  });
  it('un muscle à peine travaillé se voit, un muscle oublié non', () => {
    const h = muscleHeat([{ muscle: 'calves', sets: 1 }, { muscle: 'abs', sets: 0 }], 31);
    expect(h.calves).toBeGreaterThan(0.1);
    expect(h.abs).toBeUndefined();
  });
  it('début de mois : une semaine au moins, pas tout à fond dès le premier jour', () => {
    expect(muscleHeat([{ muscle: 'chest', sets: 5 }], 1)).toEqual({ chest: 0.5 });
  });
  it('jours du mois, passés seulement pour le mois en cours', () => {
    expect([daysIn('2026-02', '2026-12-31'), daysIn('2028-02', '2028-03-01'), daysIn('2026-12', '2026-12-09'), daysIn('2026-12', '2027-01-02')]).toEqual([28, 29, 9, 31]);
  });
});
