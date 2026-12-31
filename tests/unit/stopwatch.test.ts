import { describe, expect, it } from 'vitest';
import { SessionSchema } from '../../src/data/backup';
import { addTypedSet, finishSession, removeSet } from '../../src/domain/session-builder';
import { LONGEST, clock, exerciseSeconds, logged, read, startSet, stopSet } from '../../src/domain/stopwatch';
import type { Session } from '../../src/domain/types';
import { mkSession, mkSet } from '../helpers/factories';

const T0 = Date.parse('2026-12-30T18:00:00.000Z');
const at = (s: number): string => new Date(T0 + s * 1000).toISOString();
const begin = (): Session => mkSession('s', '2026-12-30', ['bench', 'row'], { startedAt: at(0) });
const set = (s: Session, e = 0, i = 0) => s.exercises[e]!.sets[i]!;

describe('chronomètre', () => {
  it('une série puis son repos : chacun sa durée', () => {
    let s = startSet(begin(), 0, at(10));
    expect(read(s, at(52))).toEqual({ exerciseId: 'bench', running: true, work: 42, rest: null, exercise: 42 });
    s = logged(s, 0, 0, at(52));
    expect(set(s).seconds).toBe(42);
    expect(read(s, at(142))).toEqual({ exerciseId: 'bench', running: false, work: 42, rest: 90, exercise: 132 });
    s = startSet(s, 0, at(142));
    expect(set(s)).toMatchObject({ seconds: 42, rest: 90 });
    expect(read(s, at(172))).toMatchObject({ running: true, work: 30, exercise: 162 });
    s = logged(s, 0, 1, at(172));
    expect(exerciseSeconds(s.exercises[0]!.sets)).toBe(162);
  });
  it('arrêtée, puis notée plus tard : le temps de saisie compte dans le repos, pas dans la série', () => {
    let s = stopSet(startSet(begin(), 0, at(0)), at(40));
    expect(read(s, at(55))).toEqual({ exerciseId: 'bench', running: false, work: 40, rest: 15, exercise: 55 });
    s = logged(s, 0, 0, at(60));
    expect(set(s).seconds).toBe(40);
    expect(read(s, at(100))).toMatchObject({ work: 40, rest: 60, exercise: 100 });
  });
  it('notée sans l’avoir lancée : pas de durée inventée, seul le repos court', () => {
    const s = logged(begin(), 0, 0, at(5));
    expect(set(s)).not.toHaveProperty('seconds');
    expect(read(s, at(65))).toMatchObject({ work: null, rest: 60 });
    expect(exerciseSeconds(s.exercises[0]!.sets)).toBeNull();
  });
  it('le repos passe d’un exo à l’autre et reste à la série d’avant', () => {
    let s = logged(startSet(begin(), 0, at(0)), 0, 1, at(30));
    s = startSet(s, 1, at(150));
    expect(set(s, 0, 1)).toMatchObject({ seconds: 30, rest: 120 });
    expect(read(s, at(160))).toMatchObject({ exerciseId: 'row', work: 10, exercise: 10 });
    // le repos qui mène à l'exo suivant n'est pas compté dans l'exo fini
    expect(exerciseSeconds(s.exercises[0]!.sets)).toBe(30);
  });
  it('oubliée : au-delà d’une heure, rien n’est noté ni montré', () => {
    const s = startSet(begin(), 0, at(0));
    expect(read(s, at(LONGEST + 1))).toBeNull();
    expect(set(logged(s, 0, 0, at(LONGEST + 1)))).not.toHaveProperty('seconds');
  });
  it('une heure du téléphone qui recule ne donne jamais de durée négative', () => {
    const s = startSet(begin(), 0, at(100));
    expect(read(s, at(50))).toMatchObject({ work: 0 });
    expect(set(logged(s, 0, 0, at(50)))).not.toHaveProperty('seconds');
  });
  it('ajouter un warm-up ou supprimer une série : le repos suit la bonne', () => {
    const s = logged(startSet(begin(), 0, at(0)), 0, 1, at(30));
    const more = addTypedSet(s, 0, { type: 'warmup' } as never);
    const less = removeSet(s, 0, 0);
    const gone = removeSet(s, 0, 1);
    if (more.ok) expect(more.session.exercises[0]!.sets[more.session.timer!.set!]!.seconds).toBe(30);
    expect(less.ok && less.session.exercises[0]!.sets[less.session.timer!.set!]!.seconds).toBe(30);
    expect(gone.ok && gone.session.timer).toBeUndefined();
  });
  it('un exo retiré : le chrono s’efface sans erreur', () => {
    const s = startSet(begin(), 0, at(0));
    const without = { ...s, exercises: s.exercises.slice(1) };
    expect(read(without, at(10))).toBeNull();
    expect(startSet(without, 0, at(20)).timer).toMatchObject({ exerciseId: 'row' });
  });
  it('fini : les durées restent, le chrono en cours part ; la sauvegarde accepte les deux', () => {
    const s = logged(startSet(begin(), 0, at(0)), 0, 0, at(30));
    expect(SessionSchema.parse(s)).toEqual(s);
    const f = finishSession(s, at(600));
    if (!f.ok) throw new Error(f.error);
    expect(f.session.timer).toBeUndefined();
    expect(set(f.session).seconds).toBe(30);
    expect(SessionSchema.parse(f.session)).toEqual(f.session);
    expect(SessionSchema.safeParse({ ...s, exercises: [{ ...s.exercises[0]!, sets: [mkSet({ seconds: LONGEST + 1 })] }] }).success).toBe(false);
    expect(SessionSchema.safeParse({ ...s, timer: { ...s.timer!, since: 'hier' } }).success).toBe(false);
  });
  it('s’écrit en minutes, puis en heures', () => {
    expect([0, 42, 725, 3750].map(clock)).toEqual(['0:00', '0:42', '12:05', '1:02:30']);
  });
});
