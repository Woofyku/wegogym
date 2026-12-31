import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../../src/domain/library';
import { ALL_ZONES, another, candidates, inOrder, perZone, pickExercises, zoneOf, ZONES, type PickInput } from '../../src/domain/pick-muscles';
import { ALL_MUSCLES } from '../../src/domain/stats';
import type { Session } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const done = (id: string, date: string, ids: string[], o: Partial<Session> = {}): Session => {
  const s = mkSession(id, date, ids, o);
  return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ kind: 'work', reps: 10, weight: 20 })] })) };
};
const exercises = [
  mkExercise('fly', 'Fly', { muscle: 'chest' }),
  mkExercise('bench', 'Bench', { muscle: 'chest', secondary: ['triceps', 'front_delts'] }),
  mkExercise('dips', 'Dips x', { muscle: 'chest', secondary: ['triceps', 'front_delts'] }),
  mkExercise('row', 'Row', { muscle: 'upper_back', secondary: ['biceps', 'lats'] }),
  mkExercise('row2', 'Row 2', { muscle: 'upper_back', secondary: ['biceps', 'lats'] }),
  mkExercise('pull', 'Pulldown', { muscle: 'lats', secondary: ['biceps', 'upper_back'] }),
  mkExercise('curl', 'Curl', { muscle: 'biceps' }),
];
const input = (o: Partial<PickInput> = {}): PickInput => ({ exercises, playlists: [], sessions: [done('1', '2026-11-01', ['row', 'row2']), done('2', '2026-11-08', ['row', 'row2', 'fly']), done('3', '2026-11-15', ['row', 'pull', 'fly', 'curl'])], ...o });

describe('zones du corps', () => {
  it('chaque muscle est dans une zone, et une seule', () => {
    expect(ALL_ZONES.flatMap((z) => [...ZONES[z]]).sort()).toEqual([...ALL_MUSCLES].sort());
    expect(ALL_MUSCLES.every((m) => zoneOf(m) !== null)).toBe(true);
    expect(zoneOf(null)).toBeNull();
  });
  it('du plus gros muscle au plus petit, quel que soit l’ordre des touches', () => {
    expect(inOrder(['biceps', 'chest', 'quads'])).toEqual(['quads', 'chest', 'biceps']);
  });
});

describe('exos proposés', () => {
  it('ceux qu’on fait le plus d’abord, puis ceux des playlists', () => {
    expect(candidates('back', input()).map((e) => e.id)).toEqual(['row', 'row2', 'pull']);
    expect(candidates('chest', input({ playlists: [mkPlaylist('p', [['dips']])] })).map((e) => e.id)).toEqual(['fly', 'dips', 'bench']);
  });
  it('une habitude récente passe devant une vieille', () => {
    const old = Array.from({ length: 20 }, (_, i) => done(`o${i}`, `2025-01-${String(i + 1).padStart(2, '0')}`, ['bench']));
    const now = Array.from({ length: 12 }, (_, i) => done(`n${i}`, `2026-11-${String(i + 1).padStart(2, '0')}`, ['fly']));
    expect(candidates('chest', input({ sessions: [...old, ...now] }))[0]!.id).toBe('fly');
  });
  it('la salle où l’on est compte plus', () => {
    const s = [done('a', '2026-11-01', ['fly'], { gym: 'on-air' }), done('b', '2026-11-02', ['bench']), done('c', '2026-11-03', ['bench'])];
    expect(candidates('chest', input({ sessions: s, gym: 'on-air' }))[0]!.id).toBe('fly');
    expect(candidates('chest', input({ sessions: s }))[0]!.id).toBe('bench');
  });
  it('dans une zone, des muscles différents avant deux fois le même', () => {
    expect(pickExercises(['back', 'biceps', 'chest'], input())).toEqual(['row', 'pull', 'bench', 'fly', 'curl']);
  });
  it('plus il y a de zones, moins il y a d’exos par zone', () => {
    expect([perZone(1, 'back'), perZone(1, 'biceps'), perZone(2, 'back'), perZone(3, 'back'), perZone(9, 'back')]).toEqual([5, 3, 3, 2, 1]);
    expect(pickExercises([], input())).toEqual([]);
  });
  it('sans aucune séance, chaque zone a quand même des exos connus de la bibliothèque', () => {
    for (const z of ALL_ZONES) expect(pickExercises([z], { exercises: LIBRARY, sessions: [], playlists: [] }).length, z).toBeGreaterThan(0);
    expect(candidates('chest', { exercises: LIBRARY, sessions: [], playlists: [] })[0]!.name).toBe('Bench press');
  });
});

describe('changer un exo', () => {
  it('le suivant de la zone, sans doublon, et null quand il n’y en a plus', () => {
    expect(another('row', ['row'], input())).toBe('row2');
    expect(another('row', ['row', 'row2'], input())).toBe('pull');
    expect(another('row', ['row', 'row2', 'pull'], input())).toBeNull();
    expect(another('inconnu', [], input())).toBeNull();
  });
});
