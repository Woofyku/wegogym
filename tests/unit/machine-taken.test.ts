import { describe, expect, it } from 'vitest';
import { substitutes } from '../../src/domain/machine-taken';
import { replaceExercise } from '../../src/domain/session-builder';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const press = mkExercise('press', 'Chest press', { secondary: ['triceps'] });
const ALL = [
  press,
  mkExercise('fly', 'Pec deck'),
  mkExercise('bench', 'Bench press', { equipment: 'barbell', secondary: ['triceps'] }),
  mkExercise('db', 'Dumbbell press', { equipment: 'dumbbell', secondary: ['triceps'] }),
  mkExercise('cable', 'Cable fly', { equipment: 'cable' }),
  mkExercise('row', 'Row', { muscle: 'lats' }),
];
const names = (l: ReturnType<typeof substitutes>) => l.map((s) => s.exercise.id);

describe('machine prise : quoi faire à la place', () => {
  it('trois exos du même muscle : d’abord ceux déjà faits, puis un autre matériel', () => {
    const history = [mkSession('s1', '2026-12-01', ['fly', 'row'])];
    const r = substitutes(press, ALL, history);
    expect(names(r)).toEqual(['fly', 'bench', 'db']);
    expect(r[0]!.last?.sets.map((s) => s.weight)).toEqual([50, 60]);
    expect(r[1]!.last).toBeNull();
  });
  it('ni l’exo lui-même, ni ceux de la séance, ni un autre muscle', () => {
    expect(names(substitutes(press, ALL, [], ['bench', 'db']))).toEqual(['cable', 'fly']);
    expect(substitutes(mkExercise('x', 'X', { muscle: null }), ALL, [])).toEqual([]);
  });
});

describe('remplacer dans la séance', () => {
  const session = (sets = [mkSet({ weight: null, reps: null })]) => {
    const s = mkSession('s', '2026-12-01', ['press', 'row']);
    s.exercises[0] = { ...s.exercises[0]!, sets, options: ['bench'], slotId: 'sl-1' };
    return s;
  };
  it('rien de noté : l’exo est remplacé et devient une alternative, on peut revenir', () => {
    const r = replaceExercise(session(), 0, 'db', 'banc 30°');
    if (!r.ok) throw new Error(r.error);
    expect(r.session.exercises.map((e) => e.exerciseId)).toEqual(['db', 'row']);
    expect(r.session.exercises[0]).toMatchObject({ options: ['press', 'bench'], setup: 'banc 30°', slotId: 'sl-1', sets: [] });
    const back = replaceExercise(r.session, 0, 'press');
    expect(back.ok && back.session.exercises[0]).toMatchObject({ exerciseId: 'press', options: ['db', 'bench'] });
  });
  it('des séries déjà notées restent : le remplaçant vient juste après et devient l’exo en cours', () => {
    const r = replaceExercise(session([mkSet({ weight: 40, reps: 10 })]), 0, 'bench');
    if (!r.ok) throw new Error(r.error);
    expect(r.session.exercises.map((e) => e.exerciseId)).toEqual(['press', 'bench', 'row']);
    expect(r.session.exercises[0]).toMatchObject({ options: [], sets: [{ weight: 40 }] });
    expect(r.session.position).toBe(1);
  });
  it('refuse un exo déjà dans la séance ou inconnu', () => {
    for (const to of ['row', 'press', '']) expect(replaceExercise(session(), 0, to).ok).toBe(false);
    expect(replaceExercise(session(), 9, 'db').ok).toBe(false);
  });
});
