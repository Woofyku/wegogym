import { describe, expect, it } from 'vitest';
import { activeYears, yearView } from '../../src/domain/year';
import { mkSession } from '../helpers/factories';
import type { Run } from '../../src/domain/types';

const run = (date: string, distanceKm: number | null = 5): Run => ({ id: date, date, distanceKm, durationMin: null, note: null });

describe('calendrier de l’année', () => {
  it('une case par jour, années bissextiles comprises, mois calés sur le lundi', () => {
    const v = yearView('2028', [], []);
    expect(v.months.map((m) => m.days.length)).toEqual([31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(yearView('2026', [], []).months.slice(0, 3).map((m) => m.offset)).toEqual([3, 6, 6]); // 1er janvier 2026 : jeudi
  });
  it('compte séances et courses ; les séances sans date et les autres années n’y sont pas', () => {
    const v = yearView('2026', [mkSession('a', '2026-03-02', []), mkSession('b', '2026-03-02', []), mkSession('c', null, []), mkSession('d', '2025-03-02', [])], [run('2026-03-02'), run('2026-04-01', 3.25), run('2025-01-01')]);
    expect(v).toMatchObject({ sessions: 2, runs: 2, km: 8.3 });
    expect(v.months[2]).toMatchObject({ key: '2026-03', sessions: 2, runs: 1 });
    expect(v.months[2]!.days[1]).toEqual({ date: '2026-03-02', sessions: 2, runs: 1 });
  });
  it('plus longue suite de semaines avec au moins une séance ou une course', () => {
    const v = yearView('2026', [mkSession('a', '2026-03-02', []), mkSession('b', '2026-03-18', []), mkSession('c', '2026-05-01', [])], [run('2026-03-15')]);
    expect(v.bestStreak).toBe(3);
    expect(yearView('2026', [], []).bestStreak).toBe(0);
  });
  it('années à afficher', () => {
    expect(activeYears([mkSession('a', '2024-03-02', []), mkSession('b', null, [])], [run('2026-01-01')])).toEqual(['2026', '2024']);
  });
});
