import { describe, expect, it } from 'vitest';
import { liveRecord, sameAsLast } from '../../src/domain/live';
import { sessionRecap } from '../../src/domain/insights';
import type { Session, SetEntry } from '../../src/domain/types';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const set = (reps: number | null, weight: number | null, o: Partial<SetEntry> = {}) => mkSet({ kind: 'work', reps, weight, ...o });
const blank = (o: Partial<SetEntry> = {}) => set(null, null, o);
const ses = (id: string, date: string | null, sets: SetEntry[], o: Partial<Session> = {}): Session => {
  const s = mkSession(id, date, ['ex-a'], o);
  return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets })) };
};

describe('« Same as last time »', () => {
  const last = ses('s2', '2026-03-02', [set(12, 20, { kind: 'warmup' }), set(10, 45), set(8, 50), set(6, 30, { drop: true }), set(5, 60, { tags: ['eccentric'] })]);
  const history = [ses('s1', '2026-02-02', [set(1, 1)]), last, ses('old', null, [set(3, 99)])];

  it('reprend la même série (même rang, même type) de la dernière séance', () => {
    const now = [blank({ kind: 'warmup' }), blank(), blank(), blank({ drop: true }), blank({ tags: ['eccentric'] })];
    expect(now.map((_, i) => sameAsLast(history, 'ex-a', now, i)?.weight)).toEqual([20, 45, 50, 30, 60]);
  });
  it('plus de séries que la dernière fois : la dernière du même type', () => {
    expect(sameAsLast(history, 'ex-a', [blank(), blank(), blank()], 2)?.weight).toBe(50);
  });
  it('rien de comparable : null (exo jamais fait, type absent, rang inconnu)', () => {
    expect(sameAsLast(history, 'ex-z', [blank()], 0)).toBeNull();
    expect(sameAsLast([ses('s', '2026-01-01', [set(5, 5)])], 'ex-a', [blank({ drop: true })], 0)).toBeNull();
    expect(sameAsLast(history, 'ex-a', [blank()], 4)).toBeNull();
  });
  it('ignore une dernière séance où les séries sont restées vides', () => {
    expect(sameAsLast([last, ses('s3', '2026-03-09', [blank()])], 'ex-a', [blank()], 0)?.weight).toBe(45);
  });
});

describe('record en direct', () => {
  const history = [ses('nb', null, [set(8, 50)]), ses('s1', '2026-02-02', [set(10, 45)])];
  const live = (sets: SetEntry[], i = sets.length - 1) => liveRecord(history, ses('now', '2026-03-01', sets), 0, i);

  it('poids jamais atteint, carnets compris', () => {
    expect(live([set(5, 52)])).toEqual({ kind: 'weight', value: 52, previous: 50, oneRepMax: 60.5 });
    expect(live([set(5, 48)])).toBeNull();
  });
  it('plus de reps au même poids : meilleur 1RM estimé', () => {
    expect(live([set(11, 50)])).toMatchObject({ kind: 'e1rm', previous: 63.3 });
    expect(live([set(8, 50)])).toBeNull();
  });
  it('un poids seul, ou plus de 12 reps, peut battre le poids mais n’annonce pas de 1RM', () => {
    expect(live([set(15, 52)])).toMatchObject({ kind: 'weight', oneRepMax: null });
    expect(live([set(20, 50)])).toBeNull();
  });
  it('pas deux fois le même record dans la séance', () => {
    expect(live([set(5, 52), set(5, 52)])).toBeNull();
    expect(live([set(5, 52), set(5, 54)])).toMatchObject({ value: 54, previous: 52 });
  });
  it('jamais pour un warm-up, une série vide, zéro rep, ou un exo fait pour la première fois', () => {
    expect(live([set(5, 90, { kind: 'warmup' })])).toBeNull();
    expect(live([blank()])).toBeNull();
    expect(live([set(0, 90)])).toBeNull();
    expect(liveRecord([], ses('now', '2026-03-01', [set(5, 90)]), 0, 0)).toBeNull();
  });
  it('le récap de séance compte aussi les carnets sans date : pas de faux record', () => {
    const r = sessionRecap(ses('now', '2026-03-01', [set(8, 48)]), [mkExercise('ex-a')], history);
    expect(r.records).toEqual([]);
  });
});
