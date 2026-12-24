import { describe, expect, it } from 'vitest';
import { dateTicks, nearestIndex, niceLevels, trendLine } from '../../src/domain/chart';
import { addDays } from '../../src/domain/planning';

describe('repères de dates', () => {
  it('période courte : le premier et le dernier jour', () => {
    expect(dateTicks('2026-10-27', '2026-12-22')).toEqual([{ x: 0, date: '2026-10-27', kind: 'day' }, { x: 1, date: '2026-12-22', kind: 'day' }]);
    expect(dateTicks('2026-10-27', '2026-10-27')).toEqual([{ x: 0, date: '2026-10-27', kind: 'day' }]);
  });
  it('période longue : 6 repères au plus, janvier devient l’année', () => {
    const ticks = dateTicks('2026-09-15', '2027-02-10');
    expect(ticks.map((k) => `${k.date} ${k.kind}`)).toEqual(['2026-10-01 month', '2026-11-01 month', '2026-12-01 month', '2027-01-01 year', '2027-02-01 month']);
    for (const end of ['2026-06-02', '2026-12-30', '2028-03-01', '2031-01-01', '2046-01-01']) {
      const t = dateTicks('2026-01-01', end);
      expect(t.length).toBeLessThanOrEqual(6);
      expect(t.length).toBeGreaterThanOrEqual(2);
      expect(t.every((k) => k.x >= 0 && k.x <= 1)).toBe(true);
    }
  });
});

describe('graduations', () => {
  it('rondes, 4 intervalles au plus, et elles encadrent toutes les valeurs', () => {
    expect(niceLevels([81, 84], [0.5, 1, 2, 5])).toEqual([81, 82, 83, 84]);
    expect(niceLevels([80.3, 81.1], [0.5, 1, 2, 5])).toEqual([80, 80.5, 81, 81.5]);
    expect(niceLevels([315, 339], [5, 10, 15, 30, 60])).toEqual([310, 320, 330, 340]);
  });
  it('une seule valeur : deux graduations, jamais une division par zéro', () => {
    expect(niceLevels([80, 80], [0.5, 1])).toEqual([80, 80.5]);
  });
  it('valeurs très étalées : le plus grand pas', () => {
    const l = niceLevels([0, 1000], [1, 50]);
    expect([l[0], l.at(-1)]).toEqual([0, 1000]);
  });
});

describe('tendance', () => {
  const days = (n: number, value: (i: number) => number) => Array.from({ length: n }, (_, i) => ({ date: addDays('2026-01-01', i * 3), value: value(i) }));
  it('rien sous 8 points, ni quand tout est le même jour', () => {
    expect(trendLine(days(7, () => 80))).toEqual([]);
    expect(trendLine(days(9, () => 80).map((p) => ({ ...p, date: '2026-01-01' })))).toEqual([]);
  });
  it('gomme les écarts d’un jour à l’autre et garde le sens', () => {
    const t = trendLine(days(40, (i) => 84 - i * 0.1 + (i % 2 ? 0.8 : -0.8)));
    expect(t[0]!.x).toBe(0);
    expect(t.at(-1)!.x).toBe(1);
    const mid = t[24]!.value;
    expect(Math.abs(mid - 82.05)).toBeLessThan(0.15);
    for (let i = 1; i < t.length; i++) expect(t[i]!.value).toBeLessThan(t[i - 1]!.value + 0.05);
  });
  it('un long trou sans mesure ne casse rien', () => {
    const t = trendLine([...days(8, () => 80), { date: '2028-01-01', value: 90 }]);
    expect(t.every((p) => Number.isFinite(p.value) && p.value >= 80 && p.value <= 90)).toBe(true);
  });
});

it('le point le plus proche du doigt ; à égalité, le plus récent', () => {
  expect(nearestIndex([0, 0.5, 1], 0.6)).toBe(1);
  expect(nearestIndex([0, 0.5, 0.5, 1], 0.5)).toBe(2);
  expect(nearestIndex([0, 1], 9)).toBe(1);
  expect(nearestIndex([0, 1], -9)).toBe(0);
});
