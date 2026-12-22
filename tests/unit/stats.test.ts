import { describe, it, expect } from 'vitest';
import {
  effectiveWeight,
  setVolume,
  estimate1RM,
  exerciseHistory,
  lastHeavySets,
  personalRecords,
  weekStartOf,
  weeklyMuscleLoad,
} from '../../src/domain/stats';
import type { Exercise, Session, SetEntry } from '../../src/domain/types';

const set = (o: Partial<SetEntry> = {}): SetEntry => ({
  kind: 'work',
  weight: null,
  plus: 0,
  reps: null,
  repsMax: null,
  approx: false,
  drop: false,
  tags: [],
  note: null,
  ...o,
});

const session = (id: string, date: string | null, exId: string, sets: SetEntry[], importIndex: number | null = null): Session => ({
  id,
  title: id,
  date,
  playlistId: null,
  source: 'app',
  importIndex,
  exercises: [{ exerciseId: exId, setup: null, sets, notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null }],
  notes: [],
  nextTime: null,
  startedAt: null,
  endedAt: null,
});

describe('effectiveWeight', () => {
  it('ajoute le poids poulie (+)', () => {
    expect(effectiveWeight({ weight: 45, plus: 1 }, 2.3)).toBeCloseTo(47.3);
    expect(effectiveWeight({ weight: 52, plus: 2 }, 2.3)).toBeCloseTo(56.6);
    expect(effectiveWeight({ weight: 45, plus: 0 }, 2.3)).toBe(45);
  });
  it('null si le poids est inconnu', () => {
    expect(effectiveWeight({ weight: null, plus: 1 }, 2.3)).toBeNull();
  });
});

describe('setVolume', () => {
  it('poids × reps, micro-disques inclus', () => {
    expect(setVolume(set({ weight: 100, reps: 10 }), 2.3)).toBe(1000);
    expect(setVolume(set({ weight: 25, plus: 1, reps: 10 }), 2.3)).toBeCloseTo(273);
  });
  it('0 pour une chauffe, ou sans poids/reps', () => {
    expect(setVolume(set({ kind: 'warmup', weight: 50, reps: 10 }), 2.3)).toBe(0);
    expect(setVolume(set({ weight: 50 }), 2.3)).toBe(0);
    expect(setVolume(set({ reps: 10 }), 2.3)).toBe(0);
  });
  it('compte les séries dégressives', () => {
    expect(setVolume(set({ weight: 40, reps: 8, drop: true }), 2.3)).toBe(320);
  });
});

describe('estimate1RM', () => {
  it('1 rep = le poids', () => {
    expect(estimate1RM(100, 1)).toBe(100);
  });
  it('formule d’Epley', () => {
    expect(estimate1RM(100, 10)).toBeCloseTo(133.33, 1);
  });
  it('null au-delà de 20 reps ou sans reps', () => {
    expect(estimate1RM(20, 25)).toBeNull();
    expect(estimate1RM(20, 0)).toBeNull();
  });
});

describe('exerciseHistory', () => {
  const sessions = [
    session('b', '2026-02-10', 'e1', [set({ kind: 'warmup', weight: 40, reps: 10 }), set({ weight: 100, reps: 8 }), set({ weight: 100, reps: 6 })]),
    session('a', '2026-01-05', 'e1', [set({ weight: 90, reps: 10 })]),
    session('u', null, 'e1', [set({ weight: 80, reps: 10 })], 0),
    session('x', '2026-03-01', 'other', [set({ weight: 10, reps: 10 })]),
  ];
  it('trie : historique sans date d’abord, puis chronologique', () => {
    const h = exerciseHistory(sessions, 'e1', 2.3);
    expect(h.map((x) => x.sessionId)).toEqual(['u', 'a', 'b']);
  });
  it('calcule séries de travail, volume et meilleur poids (chauffes exclues)', () => {
    const h = exerciseHistory(sessions, 'e1', 2.3);
    const b = h.find((x) => x.sessionId === 'b')!;
    expect(b.workSets).toBe(2);
    expect(b.volume).toBe(100 * 8 + 100 * 6);
    expect(b.topWeight).toBe(100);
    expect(b.bestE1RM).toBeCloseTo(100 * (1 + 8 / 30), 1);
  });
  it('ignore les autres exos', () => {
    expect(exerciseHistory(sessions, 'zzz', 2.3)).toEqual([]);
  });
});

describe('personalRecords', () => {
  it('trouve poids max, meilleur 1RM estimé et meilleur volume avec leur date', () => {
    const h = exerciseHistory(
      [
        session('a', '2026-01-05', 'e1', [set({ weight: 90, reps: 10 })]),
        session('b', '2026-02-10', 'e1', [set({ weight: 100, reps: 5 }), set({ weight: 80, reps: 12 })]),
        session('c', '2026-03-01', 'e1', [set({ weight: 95, reps: 8 }), set({ weight: 95, reps: 8 })]),
      ],
      'e1',
      2.3,
    );
    const pr = personalRecords(h);
    expect(pr.maxWeight).toEqual({ value: 100, date: '2026-02-10' });
    expect(pr.bestE1RM?.date).toBe('2026-03-01'); // 95×8 ≈ 120,3 > 100×5 ≈ 116,7 et 90×10 = 120
    expect(pr.bestVolume).toEqual({ value: 95 * 8 * 2, date: '2026-03-01' });
  });
  it('null sans historique', () => {
    expect(personalRecords([])).toEqual({ maxWeight: null, bestE1RM: null, bestVolume: null });
  });
});

describe('semaine et charge par muscle', () => {
  it('weekStartOf renvoie le lundi', () => {
    expect(weekStartOf('2026-03-16')).toBe('2026-03-16'); // lundi
    expect(weekStartOf('2026-03-22')).toBe('2026-03-16'); // dimanche
    expect(weekStartOf('2026-03-18')).toBe('2026-03-16');
    expect(weekStartOf('2026-01-01')).toBe('2025-12-29');
  });
  it('compte séries et volume par muscle sur une semaine', () => {
    const ex = (id: string, muscle: Exercise['muscle']): Exercise => ({
      id, name: id, aliases: [], muscle, secondary: [], equipment: 'machine', bodyweight: false,
      plusKg: 2.3, defaultSetup: null, libraryId: null, custom: true, goalKg: null, description: null, imageId: null,
    });
    const exercises = [ex('quad', 'quads'), ex('chest', 'chest'), ex('none', null)];
    const sessions = [
      session('s1', '2026-03-16', 'quad', [set({ kind: 'warmup', weight: 20, reps: 10 }), set({ weight: 60, reps: 10 }), set({ weight: 60, reps: 10 })]),
      session('s2', '2026-03-20', 'chest', [set({ weight: 50, reps: 10 })]),
      session('s3', '2026-03-23', 'quad', [set({ weight: 60, reps: 10 })]), // semaine suivante
      session('s4', '2026-03-17', 'none', [set({ weight: 5, reps: 5 })]),
    ];
    const load = weeklyMuscleLoad(sessions, exercises, '2026-03-16');
    expect(load.quads).toEqual({ sets: 2, volume: 1200 });
    expect(load.chest).toEqual({ sets: 1, volume: 500 });
    expect(load.biceps).toEqual({ sets: 0, volume: 0 });
  });
});

describe('lastHeavySets — mes 1 ou 2 séries de travail les plus lourdes de la dernière séance', () => {
  const s1 = session('s1', '2026-03-02', 'e', [set({ weight: 40, reps: 12 }), set({ weight: 40, reps: 10 })]);
  const s2 = session('s2', '2026-03-09', 'e', [
    set({ kind: 'warmup', weight: 20, reps: 15 }),
    set({ weight: 45, plus: 1, reps: 12 }),
    set({ weight: 45, plus: 1, reps: 11 }),
    set({ weight: 35, reps: 8, drop: true }),
    set({ weight: 45, plus: 1, reps: 10 }),
  ]);
  it('prend la séance la plus récente où l’exo a des séries de travail', () => {
    const r = lastHeavySets([s2, s1], 'e', 2.3)!;
    expect(r.sessionId).toBe('s2');
    expect(r.date).toBe('2026-03-09');
  });
  it('2 séries les plus lourdes (charge réelle), à charge égale les plus de reps, affichées dans l’ordre de la séance', () => {
    const r = lastHeavySets([s1, s2], 'e', 2.3)!;
    expect(r.sets.map((x) => x.reps)).toEqual([12, 11]);
  });
  it('n personnalisable ; warm-up exclus ; les dégressives comptent comme séries de travail', () => {
    expect(lastHeavySets([s2], 'e', 2.3, 1)!.sets).toHaveLength(1);
    expect(lastHeavySets([s2], 'e', 2.3, 9)!.sets.map((x) => x.kind)).not.toContain('warmup');
  });
  it('une séance sans date vient après toute séance datée ; aucune donnée → null', () => {
    const undated = session('u', null, 'e', [set({ weight: 99, reps: 5 })], 0);
    expect(lastHeavySets([undated, s1], 'e', 2.3)!.sessionId).toBe('s1');
    expect(lastHeavySets([s1], 'autre', 2.3)).toBeNull();
    expect(lastHeavySets([session('w', '2026-03-01', 'e', [set({ kind: 'warmup', weight: 20, reps: 10 })])], 'e', 2.3)).toBeNull();
  });
  it('les séries sans charge ni reps (vides) sont ignorées', () => {
    const r = lastHeavySets([session('v', '2026-03-10', 'e', [set(), set({ weight: 50, reps: 8 })])], 'e', 2.3)!;
    expect(r.sets).toHaveLength(1);
  });
});
