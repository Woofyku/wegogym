import { describe, expect, it } from 'vitest';
import { addExercise, addTypedSet, afterCurrent, blankSets, correctExercise, editedSession, moveSessionTo, removeSet, sessionDurationMin } from '../../src/domain/session-builder';
import { unsavedWorkouts } from '../../src/domain/backup-reminder';
import type { Session, SessionExercise, SetEntry } from '../../src/domain/types';

const set = (weight: number | null, reps: number | null, note: string | null = null): SetEntry => ({ kind: 'work', weight, reps, repsMax: null, approx: false, drop: false, tags: [], note });
const exo = (exerciseId: string, sets: SetEntry[], more: Partial<SessionExercise> = {}): SessionExercise => ({ exerciseId, setup: null, sets, notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null, ...more });
const base: Session = { id: 's', title: 'Dos', date: '2026-12-20', playlistId: 'p', source: 'app', importIndex: null, exercises: [exo('a', [set(50, 10)]), exo('b', [set(20, 8)], { supersetWithPrevious: true }), exo('c', [set(30, 8)])], notes: ['x'], nextTime: null, startedAt: '2026-12-20T17:00:00.000Z', endedAt: '2026-12-20T18:10:00.000Z', gym: 'on-air' };
const NOW = '2026-12-30T20:00:00.000Z';
const ok = (r: { ok: true; session: Session } | { ok: false; error: string }): Session => { if (!r.ok) throw new Error(r.error); return r.session; };

describe('corriger une séance finie', () => {
  it('un exo ajouté se place après l’exo en cours, sans couper le superset', () => {
    expect(afterCurrent({ ...base, position: 0 })).toBe(2);
    expect(afterCurrent({ ...base, position: 2 })).toBe(3);
    expect(afterCurrent({ ...base, exercises: [] })).toBe(0);
  });
  it('changer d’exo garde les séries ; pas deux fois le même exo', () => {
    const s = ok(correctExercise(base, 0, 'z', 'h4'));
    expect(s.exercises[0]).toMatchObject({ exerciseId: 'z', setup: 'h4', sets: [set(50, 10)] });
    expect(correctExercise(base, 0, 'c').ok).toBe(false);
    expect(correctExercise(base, 0, 'a').ok).toBe(false);
    expect(correctExercise(base, 9, 'z').ok).toBe(false);
  });
  it('changer le jour : la durée reste, pas de futur ni de date impossible', () => {
    const s = ok(moveSessionTo(base, '2026-12-18', '2026-12-30'));
    expect(s).toMatchObject({ date: '2026-12-18', startedAt: '2026-12-18T17:00:00.000Z' });
    expect(sessionDurationMin(s)).toBe(70);
    for (const d of ['2026-12-31', '2026-13-01', '', 'x']) expect(moveSessionTo(base, d, '2026-12-30').ok, d).toBe(false);
    expect(ok(moveSessionTo({ ...base, startedAt: null }, '2026-12-18', '2026-12-30')).endedAt).toBe(base.endedAt);
  });
  it('les cases vides ne sont pas enregistrées, ce qui a changé ailleurs est gardé', () => {
    const draft = { ...ok(addTypedSet(ok(addExercise(base, 'n', { at: 1 })), 0, 'work')), position: 1 };
    const saved: Session = { ...base, partners: [{ name: 'Léo', volume: null }] };
    const s = ok(editedSession(saved, draft, NOW));
    expect(s.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['a', 1], ['b', 1], ['c', 1]]);
    expect(s).toMatchObject({ partners: saved.partners, editedAt: NOW, endedAt: base.endedAt, gym: 'on-air', notes: ['x'] });
    expect(s).not.toHaveProperty('position');
  });
  it('la dernière série ne s’efface pas ; un exo de carnet sans chiffres reste', () => {
    const one = { ...base, exercises: [exo('a', [set(50, 10)])] };
    expect(editedSession(one, ok(removeSet(one, 0, 0)), NOW).ok).toBe(false);
    const book: Session = { ...base, exercises: [exo('a', [set(50, 10)]), exo('b', []), exo('c', [set(60, 8), { ...set(null, null), drop: true }])] };
    const more = ok(addTypedSet(book, 0, 'work')); // la case vide ajoutée n'entre pas, celle du carnet reste
    expect(ok(editedSession(book, more, NOW, blankSets(book))).exercises).toEqual(book.exercises);
  });
  it('une séance corrigée est de nouveau à sauvegarder, carnet importé compris', () => {
    const last = '2026-12-25T00:00:00.000Z';
    expect(unsavedWorkouts([base], last)).toBe(0);
    expect(unsavedWorkouts([{ ...base, editedAt: NOW }], last)).toBe(1);
    expect(unsavedWorkouts([{ ...base, source: 'import', endedAt: null, editedAt: NOW }], last)).toBe(1);
  });
});
