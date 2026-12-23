import { describe, expect, it } from 'vitest';
import { activeMonths, isMonthKey, monthReview, shiftMonth, type MonthInput } from '../../src/domain/month';
import type { Session, SetEntry } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const S = (id: string, date: string | null, ex: string, sets: [number, number][], o: Partial<Session> = {}): Session => {
  const s = mkSession(id, date, [ex], o);
  return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: sets.map(([reps, weight]): SetEntry => mkSet({ kind: 'work', reps, weight })) })) };
};
const exercises = [mkExercise('bench', 'Bench', { muscle: 'chest' }), mkExercise('row', 'Row', { muscle: 'lats' }), mkExercise('squat', 'Squat', { muscle: 'quads' })];
const input = (o: Partial<MonthInput> = {}): MonthInput => ({
  month: '2026-02',
  exercises,
  playlists: [mkPlaylist('p', [['bench'], ['row']])],
  runs: [],
  body: [],
  sessions: [
    S('nb', null, 'bench', [[8, 60]]),
    S('j1', '2026-01-10', 'squat', [[5, 100]]),
    S('j2', '2026-01-20', 'bench', [[10, 50]]),
    S('f1', '2026-02-03', 'bench', [[8, 62], [6, 64]], { startedAt: '2026-02-03T10:00:00.000Z', endedAt: '2026-02-03T11:00:00.000Z' }),
    S('f2', '2026-02-28', 'bench', [[10, 50]]),
    S('m1', '2026-03-01', 'bench', [[5, 90]]),
  ],
  ...o,
});

describe('bilan du mois', () => {
  it('décalage de mois, année comprise', () => {
    expect([shiftMonth('2026-01', -1), shiftMonth('2026-12', 1), shiftMonth('2026-03', -14)]).toEqual(['2025-12', '2027-01', '2025-01']);
    expect(['2026-00', '2026-13', '26-01', 'x'].some(isMonthKey)).toBe(false);
  });
  it('totaux, comparaison, muscles oubliés et progrès', () => {
    const r = monthReview(input());
    expect(r).toMatchObject({ sessions: 2, sets: 3, volume: 8 * 62 + 6 * 64 + 500, minutes: 60, vsPrevious: { sessions: 0, volumePct: 38 } });
    expect(r.muscles).toEqual([{ muscle: 'chest', sets: 3 }]);
    expect(r.forgotten).toEqual(['lats', 'quads']); // au programme, et travaillé le mois d'avant
    expect(r.progress).toEqual([{ exerciseId: 'bench', from: 60, to: 64 }]); // le carnet compte, pas le mois suivant
    expect(r.bestLift).toEqual({ exerciseId: 'bench', oneRepMax: 78.5 });
  });
  it('courses et poids du corps du mois seulement', () => {
    const run = (id: string, date: string, distanceKm: number | null) => ({ id, date, distanceKm, durationMin: null, note: null });
    const b = (date: string, weightKg: number) => ({ id: `body-${date}`, date, weightKg, parts: {} });
    const r = monthReview(input({ runs: [run('a', '2026-02-01', 5.2), run('b', '2026-02-09', null), run('c', '2026-03-09', 9)], body: [b('2026-02-20', 79), b('2026-02-01', 80), b('2026-01-01', 90)] }));
    expect(r).toMatchObject({ runs: 2, km: 5.2, bodyWeight: { from: 80, to: 79 } });
  });
  it('mois vide : pas de reproche, pas de comparaison', () => {
    const r = monthReview(input({ month: '2025-06' }));
    expect(r).toMatchObject({ sessions: 0, vsPrevious: null, forgotten: [], progress: [], bestLift: null, bodyWeight: null });
  });
  it('mois actifs, du plus récent au plus ancien', () => {
    expect(activeMonths(input().sessions, [])).toEqual(['2026-03', '2026-02', '2026-01']);
  });
});
