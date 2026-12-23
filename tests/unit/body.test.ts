import { describe, expect, it } from 'vitest';
import { bodyStat, newBodyEntry } from '../../src/domain/body';
import type { BodyEntry } from '../../src/domain/types';

const e = (date: string, weightKg: number | null, parts: BodyEntry['parts'] = {}): BodyEntry => ({ id: `body-${date}`, date, weightKg, parts });

describe('mesure du corps', () => {
  it('arrondit au dixième, oublie les cases vides, une par jour', () => {
    expect(newBodyEntry('2026-03-01', { weightKg: 78.46, parts: { waist: 82.04, arm: null } })).toEqual({ ok: true, entry: e('2026-03-01', 78.5, { waist: 82 }) });
  });
  it.each([
    ['date fausse', '2026-02-30', 80, {}],
    ['rien', '2026-02-01', null, {}],
    ['trop léger', '2026-02-01', 3, {}],
    ['pas un nombre', '2026-02-01', NaN, {}],
    ['tour absurde', '2026-02-01', 80, { waist: 999 }],
  ])('refuse : %s', (_, d, w, parts) => {
    expect(newBodyEntry(d, { weightKg: w, parts }).ok).toBe(false);
  });
  it('évolution sur un mois environ', () => {
    const all = [e('2026-03-01', 78), e('2026-01-01', 82), e('2026-02-01', 80), e('2026-02-20', 79)];
    expect(bodyStat(all, 'weight')).toEqual({ value: 78, date: '2026-03-01', change: -2, since: '2026-02-01' });
    expect(bodyStat([e('2026-03-01', 78), e('2026-02-20', 79)], 'weight')).toMatchObject({ change: -1, since: '2026-02-20' });
    expect(bodyStat([e('2026-03-01', 78)], 'weight')).toMatchObject({ value: 78, change: null });
    expect(bodyStat(all, 'waist')).toBeNull();
  });
});
