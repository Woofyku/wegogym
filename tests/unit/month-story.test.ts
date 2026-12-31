import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../../src/domain/library';
import { monthReview } from '../../src/domain/month';
import { gradesGained, monthStory } from '../../src/domain/month-story';
import type { Run, Session } from '../../src/domain/types';
import { mkSession, mkSet } from '../helpers/factories';

const BENCH = LIBRARY.find((e) => e.name === 'Bench press')!.id;
const S = (id: string, date: string | null, weight: number): Session => {
  const s = mkSession(id, date, [BENCH]);
  s.exercises[0]!.sets = [mkSet({ kind: 'work', reps: 5, weight })];
  return s;
};
const run: Run = { id: 'r', date: '2026-11-10', distanceKm: 5, minutes: 30, note: null } as unknown as Run;
const review = (sessions: Session[], runs: Run[] = []) => monthReview({ month: '2026-11', sessions, exercises: LIBRARY, playlists: [], runs, body: [] });
const grades = (sessions: Session[]) => gradesGained('2026-11', { sessions, exercises: LIBRARY, body: [{ id: 'b', date: '2026-11-01', weightKg: 80, parts: {} }], scale: 'men' });

describe('mois en story', () => {
  it('les pages suivent ce qui s’est passé, dans l’ordre', () => {
    const all = [S('a', '2026-10-05', 60), S('b', '2026-11-05', 100), S('c', '2026-11-12', 90)];
    const pages = monthStory(review(all, [run]), grades(all));
    expect(pages.map((p) => p.kind)).toEqual(['workouts', 'muscles', 'record', 'grade', 'runs', 'end']);
    expect(pages[0]).toEqual({ kind: 'workouts', sessions: 2, more: 1 });
    expect(pages[1]).toEqual({ kind: 'muscles', sets: 2, top: 'chest' });
    expect(pages[2]).toEqual({ kind: 'record', exerciseId: BENCH, from: 60, to: 100 });
    expect(pages[3]).toMatchObject({ kind: 'grade', muscle: 'chest' });
  });
  it('moins de séances que le mois d’avant : on ne le dit pas', () => {
    expect(monthStory(review([S('a', '2026-10-05', 60), S('a2', '2026-10-06', 60), S('b', '2026-11-05', 50)]), [])[0]).toEqual({ kind: 'workouts', sessions: 1, more: 0 });
  });
  it('un mois vide n’a pas de story ; un mois de course seulement en a une', () => {
    expect(monthStory(review([S('a', '2026-10-05', 60)]), [])).toEqual([]);
    expect(monthStory(review([], [run]), []).map((p) => p.kind)).toEqual(['runs', 'end']);
  });
  it('deux badges au plus', () => {
    const g = [{ muscle: 'chest', step: 6 }, { muscle: 'back', step: 5 }, { muscle: 'legs', step: 2 }] as const;
    expect(monthStory(review([S('b', '2026-11-05', 50)]), g).filter((p) => p.kind === 'grade')).toHaveLength(2);
  });
});

describe('badges gagnés dans le mois', () => {
  it('un badge plus haut qu’avant compte, le même non, celui du mois suivant non plus', () => {
    expect(grades([S('a', '2026-10-05', 60), S('b', '2026-11-05', 100)])).toMatchObject([{ muscle: 'chest' }]);
    expect(grades([S('a', null, 100), S('b', '2026-11-05', 100)])).toEqual([]);
    expect(grades([S('a', '2026-10-05', 60), S('b', '2026-12-05', 100)])).toEqual([]);
  });
  it('sans pesée, aucun badge', () => {
    expect(gradesGained('2026-11', { sessions: [S('b', '2026-11-05', 100)], exercises: LIBRARY, body: [], scale: 'men' })).toEqual([]);
  });
});
