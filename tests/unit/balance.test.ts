import { describe, expect, it } from 'vitest';
import { pushPull } from '../../src/domain/balance';
import { compareWithPrevious, upTo } from '../../src/domain/insights';
import type { SetEntry } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

describe('pousser / tirer', () => {
  const ex = [mkExercise('bench', 'bench', { muscle: 'chest' }), mkExercise('row', 'row', { muscle: 'upper_back' }), mkExercise('rear', 'rear', { muscle: 'rear_delts' }), mkExercise('squat', 'squat', { muscle: 'quads' })];
  it('compte les séries de travail de chaque côté ; jambes, échauffement et exos inconnus n’y sont pas', () => {
    const s = mkSession('a', '2026-06-01', ['bench', 'row', 'rear', 'squat', 'ghost']);
    s.exercises[0]!.sets.push(mkSet({ kind: 'warmup' }));
    expect(pushPull([s], ex, '2026-06-07')).toEqual({ push: 2, pull: 4 });
  });
  it('quatre semaines pile, ni plus loin, ni sans date, ni dans le futur', () => {
    const at = (d: string | null) => mkSession(String(d), d, ['bench']);
    expect(pushPull([at('2026-05-11'), at('2026-05-10'), at(null), at('2026-06-08')], ex, '2026-06-07')).toEqual({ push: 2, pull: 0 });
    expect(pushPull([at('2026-05-10')], ex, '2026-06-07')).toBeNull();
    expect(pushPull([mkSession('l', '2026-06-01', ['squat'])], ex, '2026-06-07')).toBeNull();
  });
});

describe('face à la même séance d’avant', () => {
  const push = mkPlaylist('push', []);
  const on = (id: string, date: string | null, sets: Record<string, SetEntry[]>, playlistId: string | null = 'push') => {
    const s = mkSession(id, date, Object.keys(sets), { playlistId });
    return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: sets[e.exerciseId]! })) };
  };
  const one = (now: Partial<SetEntry>[], before: Partial<SetEntry>[]) =>
    compareWithPrevious(on('b', '2026-06-08', { x: now.map(mkSet) }), [on('a', '2026-06-01', { x: before.map(mkSet) })], [push])!.changes[0]!;

  it('le poids d’abord, puis les reps, sinon pareil', () => {
    expect(one([{ weight: 62.5, reps: 6 }], [{ weight: 60, reps: 10 }])).toMatchObject({ trend: 'up', by: { unit: 'kg', value: 2.5 } });
    expect(one([{ weight: 60, reps: 9 }], [{ weight: 60, reps: 8 }])).toMatchObject({ trend: 'up', by: { unit: 'reps', value: 1 } });
    expect(one([{ weight: 60, reps: 8 }], [{ weight: 60, reps: 8 }])).toMatchObject({ trend: 'same', by: null });
    expect(one([{ weight: 55, reps: 12 }], [{ weight: 60, reps: 8 }])).toMatchObject({ trend: 'down', by: { unit: 'kg', value: -5 } });
  });
  it('poids du corps : les reps ; reps jamais notées : pareil, rien d’inventé', () => {
    expect(one([{ weight: null, reps: 12 }], [{ weight: null, reps: 10 }])).toMatchObject({ trend: 'up', by: { unit: 'reps', value: 2 } });
    expect(one([{ weight: 60, reps: null }], [{ weight: 60, reps: 8 }])).toMatchObject({ trend: 'same', by: null });
  });
  it('la meilleure série compte, pas l’échauffement', () => {
    const c = one([{ weight: 100, reps: 1, kind: 'warmup' }, { weight: 60, reps: 8 }, { weight: 60, reps: 10 }], [{ weight: 60, reps: 10 }]);
    expect(c).toMatchObject({ trend: 'same', now: { weight: 60, reps: 10 } });
  });
  it('la plus récente de la même playlist, avant la séance ; un exo nouveau est dit, un exo vide se tait', () => {
    const now = on('n', '2026-06-08', { x: [mkSet()], y: [mkSet()], z: [mkSet({ weight: null, reps: null })] });
    const old = on('o', '2026-05-01', { y: [mkSet()] });
    const last = on('l', '2026-06-01', { x: [mkSet()] });
    const other = on('p', '2026-06-05', { y: [mkSet()] }, 'legs');
    const after = on('f', '2026-06-15', { y: [mkSet()] });
    const c = compareWithPrevious(now, [after, old, now, other, last], [push, mkPlaylist('legs', [])])!;
    expect(c.previous).toEqual({ id: 'l', date: '2026-06-01' });
    expect(c.changes.map((x) => [x.exerciseId, x.trend])).toEqual([['x', 'same'], ['y', 'new']]);
  });
  it('première fois, ou séance sans playlist : pas de comparaison', () => {
    const s = on('a', '2026-06-01', { x: [mkSet()] });
    expect(compareWithPrevious(s, [s], [push])).toBeNull();
    const free = on('b', '2026-06-08', { x: [mkSet()] }, null);
    expect(compareWithPrevious(free, [free, on('c', '2026-06-01', { x: [mkSet()] }, null)], [push])).toBeNull();
  });
  it('séance ajoutée après coup : on ne regarde pas ce qui s’est passé ensuite', () => {
    const all = [mkSession('n', null, []), mkSession('a', '2026-05-01', []), mkSession('b', '2026-06-01', []), mkSession('c', '2026-06-02', [])];
    expect(upTo(all, { date: '2026-06-01' }).map((s) => s.id)).toEqual(['n', 'a', 'b']);
    expect(upTo(all, { date: null })).toHaveLength(4);
  });
});
