import type { Exercise, Playlist, Session, SetEntry } from '../../src/domain/types';

export const mkSet = (o: Partial<SetEntry> = {}): SetEntry => ({
  kind: 'work', weight: 50, plus: 0, reps: 10, repsMax: null, approx: false, drop: false, tags: [], note: null, ...o,
});

export const mkExercise = (id: string, name = id, o: Partial<Exercise> = {}): Exercise => ({
  id, name, aliases: [], muscle: 'chest', secondary: [], equipment: 'machine', bodyweight: false,
  plusKg: 2.3, defaultSetup: null, libraryId: null, custom: true, goalKg: null, description: null, imageId: null, ...o,
});

export const mkSession = (id: string, date: string | null, exerciseIds: string[], o: Partial<Session> = {}): Session => ({
  id, title: id, date, playlistId: null, source: 'app', importIndex: null,
  exercises: exerciseIds.map((exerciseId) => ({
    exerciseId, setup: null, sets: [mkSet(), mkSet({ weight: 60, reps: 8 })], notes: [],
    supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null,
  })),
  notes: [], nextTime: null, startedAt: null, endedAt: null, ...o,
});

export const mkPlaylist = (id: string, exerciseIds: string[][], name = id): Playlist => ({
  id, name,
  slots: exerciseIds.map((ids, i) => ({ id: `sl-${i + 1}`, exerciseIds: ids, supersetWithPrevious: false })),
  muscles: null,
  createdAt: '2026-01-01T00:00:00.000Z', updatedAt: '2026-01-01T00:00:00.000Z',
});

let n = 0;
export const freshDbName = (): string => `wegogym-test-${Date.now()}-${n++}`;
