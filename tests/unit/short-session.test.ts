import { describe, expect, it } from 'vitest';
import { minutesPerSet, onlySlots, shortSession } from '../../src/domain/short-session';
import { startSession } from '../../src/domain/session-builder';
import type { Session } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const ex = [
  mkExercise('fly', 'Fly', { muscle: 'chest' }),
  mkExercise('bench', 'Bench', { muscle: 'chest', secondary: ['triceps', 'front_delts'] }),
  mkExercise('row', 'Row', { muscle: 'upper_back', secondary: ['biceps', 'lats'] }),
  mkExercise('curl', 'Curl', { muscle: 'biceps' }),
  mkExercise('curl2', 'Curl 2', { muscle: 'biceps' }),
];
const p = mkPlaylist('p', ex.map((e) => [e.id]));
const kept = (minutes: number, history: Session[] = [], exercises = ex) => shortSession({ playlist: p, exercises, history, minutes }).filter((i) => i.keep).map((i) => i.exerciseId);
/** Séance de `sets` séries en `min` minutes. */
const timed = (id: string, sets: number, min: number): Session => ({
  ...mkSession(id, '2026-12-01', ['bench'], { startedAt: '2026-12-01T10:00:00.000Z', endedAt: new Date(Date.parse('2026-12-01T10:00:00.000Z') + min * 60000).toISOString() }),
  exercises: mkSession(id, null, ['bench']).exercises.map((e) => ({ ...e, sets: Array.from({ length: sets }, () => mkSet()) })),
});

describe('rythme', () => {
  it('3 min par série tant qu’on ne sait pas', () => {
    expect(minutesPerSet([])).toBe(3);
    expect(minutesPerSet([timed('a', 10, 20)])).toBe(3);
  });
  it('le rythme réel des séances chronométrées', () => {
    expect(minutesPerSet([timed('a', 10, 20), timed('b', 10, 20), timed('c', 10, 25)])).toBe(2);
  });
  it('ignore une séance notée après coup, oubliée ouverte, ou trop courte', () => {
    expect(minutesPerSet([timed('a', 10, 20), timed('b', 10, 20), timed('c', 20, 1), timed('d', 10, 600), timed('e', 2, 12)])).toBe(2);
  });
});

describe('exos gardés', () => {
  it('un exo par muscle d’abord, et le plus complet de chaque', () => {
    expect(kept(20)).toEqual(['bench', 'row']);
    expect(kept(30)).toEqual(['bench', 'row', 'curl']);
    expect(kept(60)).toEqual(ex.map((e) => e.id));
  });
  it('un objectif passe devant à égalité', () => {
    expect(kept(30, [], ex.map((e) => (e.id === 'curl2' ? { ...e, goalKg: 20 } : e)))).toEqual(['bench', 'row', 'curl2']);
  });
  it('ne dépasse pas le temps, sauf pour garder au moins un exo', () => {
    for (const m of [20, 30, 45, 60]) {
      const items = shortSession({ playlist: p, exercises: ex, history: [], minutes: m }).filter((i) => i.keep);
      expect(items.reduce((n, i) => n + i.minutes, 0)).toBeLessThanOrEqual(m * 1.1);
    }
    expect(kept(2)).toHaveLength(1);
  });
  it('compte les séries de la dernière fois', () => {
    const s = mkSession('s', '2026-12-01', ['bench']);
    s.exercises[0]!.sets = Array.from({ length: 6 }, () => mkSet());
    expect(shortSession({ playlist: p, exercises: ex, history: [s], minutes: 30 }).find((i) => i.exerciseId === 'bench')!.minutes).toBe(18);
  });
  it('playlist vide ou exos inconnus : rien, sans boucler', () => {
    expect(kept(30, [], [])).toEqual([]);
  });
});

describe('playlist réduite', () => {
  const sup = { ...p, slots: p.slots.map((s, i) => ({ ...s, supersetWithPrevious: i === 2 || i === 4 })) };
  it('garde l’ordre et l’original intact ; un superset coupé en deux devient un exo seul', () => {
    const r = onlySlots(sup, ['sl-5', 'sl-4', 'sl-3']);
    expect(r.slots.map((s) => [s.id, s.supersetWithPrevious])).toEqual([['sl-3', false], ['sl-4', false], ['sl-5', true]]);
    expect(sup.slots).toHaveLength(5);
  });
  it('la séance ne contient que ces exos', () => {
    const s = startSession({ playlist: onlySlots(sup, ['sl-2', 'sl-5']), exercises: ex, history: [], date: '2026-12-24', id: 'x', now: '2026-12-24T10:00:00.000Z' });
    expect(s.exercises.map((e) => [e.exerciseId, e.supersetWithPrevious])).toEqual([['bench', false], ['curl2', false]]);
    expect(s.playlistId).toBe('p');
  });
});
