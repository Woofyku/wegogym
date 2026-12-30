import { describe, expect, it } from 'vitest';
import { LIBRARY } from '../../src/domain/library';
import { gradeAt, gradedNames, LAST_STEP, muscleOf, muscleRanks, muscleSteps, needFor, progressOf, rank, RANK_GROUPS, RANK_MUSCLES, rankUps, STANDARDS, stepOf, type RankInput } from '../../src/domain/rank';
import type { BodyEntry, Session, SetEntry } from '../../src/domain/types';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const lib = (name: string) => LIBRARY.find((e) => e.name === name)!;
const BENCH = lib('Bench press');
const DIP = lib('Dips');
const SQUAT = lib('Squat');
const RDL = lib('Romanian deadlift');
const PULLUP = LIBRARY.find((e) => e.bodyweight && STANDARDS[e.name]?.[0] === 'back')!;
const bodyAt = (date: string, weightKg: number | null): BodyEntry => ({ id: `body-${date}`, date, weightKg, parts: {} });
const done = (id: string, date: string | null, exerciseId: string, sets: Partial<SetEntry>[]): Session => {
  const s = mkSession(id, date, [exerciseId]);
  s.exercises[0]!.sets = sets.map((x) => mkSet(x));
  return s;
};
const input = (o: Partial<RankInput> = {}): RankInput => ({ sessions: [], exercises: LIBRARY, body: [bodyAt('2026-06-01', 80)], scale: 'men', ...o });
const benchOf = (r: ReturnType<typeof rank>) => r!.exercises.find((e) => e.exerciseId === BENCH.id)!;

describe('barème', () => {
  it('chaque exo du barème existe dans la bibliothèque, avec cinq seuils qui montent, plus bas chez les femmes', () => {
    const names = new Set(LIBRARY.map((e) => e.name));
    for (const [name, [group, men, women]] of Object.entries(STANDARDS)) {
      expect(names.has(name), name).toBe(true);
      expect(RANK_GROUPS).toContain(group);
      expect(RANK_MUSCLES).toContain(muscleOf(group));
      for (const levels of [men, women]) {
        expect(levels, name).toHaveLength(5);
        levels.forEach((v, i) => expect(v, `${name} ${i}`).toBeGreaterThan(levels[i - 1] ?? 0));
      }
      men.forEach((v, i) => expect(women[i]!, name).toBeLessThanOrEqual(v));
    }
    for (const m of RANK_MUSCLES) expect(gradedNames(m).length, m).toBeGreaterThanOrEqual(2);
  });
});

describe('marches et paliers', () => {
  it('va de Bronze III à la licorne en seize marches', () => {
    expect(gradeAt(0)).toEqual({ tier: 'bronze', division: 3 });
    expect(gradeAt(2)).toEqual({ tier: 'bronze', division: 1 });
    expect(gradeAt(3)).toEqual({ tier: 'silver', division: 3 });
    expect(gradeAt(14)).toEqual({ tier: 'diamond', division: 1 });
    expect(gradeAt(LAST_STEP)).toEqual({ tier: 'unicorn', division: null });
    expect([gradeAt(-4), gradeAt(99)]).toEqual([gradeAt(0), gradeAt(LAST_STEP)]);
  });
  it('un score donne sa marche et le chemin parcouru', () => {
    expect([0, 0.32, 1 / 3, 2 / 3, 1, 4.99, 5, 6].map(stepOf)).toEqual([0, 0, 1, 2, 3, 14, 15, 15]);
    expect(progressOf(0.5)).toBeCloseTo(0.5);
    expect(progressOf(5.4)).toBe(1);
  });
});

describe('grade', () => {
  it('pas de grade sans pesée', () => {
    expect(rank(input({ body: [] }))).toBeNull();
    expect(rank(input({ body: [bodyAt('2026-06-01', null)] }))).toBeNull();
  });
  it('sans aucun exo noté, tout en bas', () => {
    const r = rank(input({ sessions: [done('a', '2026-06-01', 'perso', [{ weight: 200, reps: 5 }])], exercises: [...LIBRARY, mkExercise('perso')] }))!;
    expect(r.score).toBe(0);
    expect(r.groups.map((g) => g.best)).toEqual(RANK_GROUPS.map(() => null));
  });
  it('atteindre pile un seuil donne le palier', () => {
    const [, men] = STANDARDS['Bench press']!;
    men.forEach((level, i) => {
      const r = rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight: level * 80, reps: 1 }])] }));
      expect(stepOf(benchOf(r).score), `seuil ${i}`).toBe((i + 1) * 3);
    });
  });
  it('la même barre vaut plus pour une personne plus légère, et sur le barème femmes', () => {
    const sessions = [done('a', '2026-06-01', BENCH.id, [{ weight: 70, reps: 5 }])];
    const at = (kg: number, scale: 'men' | 'women' = 'men') => benchOf(rank(input({ sessions, body: [bodyAt('2026-06-01', kg)], scale }))).score;
    expect(at(60)).toBeGreaterThan(at(80));
    expect(at(80)).toBeGreaterThan(at(110));
    expect(at(80, 'women')).toBeGreaterThan(at(80));
  });
  it('ignore échauffements, excentriques et séries assistées ; plafonne à 12 reps', () => {
    const only = (sets: Partial<SetEntry>[]) => rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, sets)] }))!;
    expect(only([{ kind: 'warmup', weight: 100 }, { weight: 120, tags: ['eccentric'] }, { weight: 90, tags: ['assisted'] }, { weight: 60, reps: null }]).exercises).toEqual([]);
    expect(benchOf(only([{ weight: 40, reps: 30 }])).score).toBe(benchOf(only([{ weight: 40, reps: 12 }])).score);
  });
  it('au poids du corps, le corps compte, et le lest s’ajoute', () => {
    const score = (weight: number | null) => rank(input({ sessions: [done('a', '2026-06-01', PULLUP.id, [{ weight, reps: 5 }])] }))!.exercises[0]!.score;
    expect(score(null)).toBeGreaterThan(0);
    expect(score(20)).toBeGreaterThan(score(null));
  });
  it('prend la pesée la plus proche de la séance ; sans date, la plus ancienne', () => {
    const body = [bodyAt('2026-01-01', 100), bodyAt('2026-12-01', 70)];
    const at = (date: string | null) => benchOf(rank(input({ body, sessions: [done('a', date, BENCH.id, [{ weight: 80, reps: 5 }])] }))).score;
    expect(at('2026-11-20')).toBeGreaterThan(at('2026-01-10'));
    expect(at(null)).toBe(at('2026-01-10'));
  });
  it('les kilos annoncés suffisent à passer la marche, et pas un demi-kilo de moins', () => {
    for (const weight of [30, 47.5, 62, 88, 101]) {
      const best = benchOf(rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight, reps: 1 }])] })));
      const step = (kg: number) => stepOf(benchOf(rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight: kg, reps: 1 }])] }))).score);
      expect(step(weight + best.toNext!), String(weight)).toBeGreaterThan(stepOf(best.score));
      if (best.toNext! > 0.5) expect(step(weight + best.toNext! - 0.5), String(weight)).toBe(stepOf(best.score));
    }
  });
  it('tout en haut : la licorne, et plus rien à gagner', () => {
    const best = benchOf(rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight: 400, reps: 5 }])] })));
    expect([stepOf(best.score), best.score, best.toNext]).toEqual([LAST_STEP, 6, null]);
  });
  it('le global est la moyenne des six groupes : un groupe jamais travaillé tire vers le bas', () => {
    const r = rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight: 100, reps: 3 }])] }))!;
    expect(r.score).toBeCloseTo(benchOf(r).score / 6, 1);
    expect(r.groups.find((g) => g.group === 'chest')!.best!.exerciseId).toBe(BENCH.id);
  });
  it('un exo renommé par la personne garde son barème', () => {
    const mine = { ...BENCH, id: 'x-1', name: 'Couché', libraryId: BENCH.id, custom: true };
    expect(rank(input({ exercises: [mine], sessions: [done('a', '2026-06-01', 'x-1', [{ weight: 80, reps: 5 }])] }))!.exercises).toHaveLength(1);
  });
});

describe('ce qu’il faut soulever pour une marche', () => {
  const scoreWith = (id: string, n: { reps: number; weight: number | null }, scale: 'men' | 'women' = 'men', kg = 80) => rank(input({ sessions: [done('a', '2026-06-01', id, [{ weight: n.weight, reps: n.reps }])], body: [bodyAt('2026-06-01', kg)], scale }))!.exercises[0]!.score;
  it('la série et la rep annoncées donnent la marche, pour chaque exo du barème, homme ou femme, léger ou lourd', () => {
    for (const ex of LIBRARY.filter((e) => STANDARDS[e.name]))
      for (const scale of ['men', 'women'] as const)
        for (const kg of [52, 80, 110])
          for (let step = 1; step <= LAST_STEP; step++) {
            const need = needFor(ex, step, scale, kg)!;
            for (const n of [need.one, need.set]) expect(stepOf(scoreWith(ex.id, n, scale, kg)), `${ex.name} ${scale} ${kg} kg marche ${step}`).toBeGreaterThanOrEqual(step);
          }
  });
  it('un demi-kilo de moins ne suffit pas', () => {
    for (let step = 1; step <= LAST_STEP; step++) {
      const { one } = needFor(BENCH, step, 'men', 80)!;
      expect(stepOf(scoreWith(BENCH.id, { reps: 1, weight: one.weight! - 0.5 })), `marche ${step}`).toBe(step - 1);
    }
  });
  it('monte de marche en marche, avec le poids du corps, et plus bas chez les femmes', () => {
    const at = (step: number, scale: 'men' | 'women' = 'men', kg = 80) => needFor(BENCH, step, scale, kg)!.one.weight!;
    for (let s = 2; s <= LAST_STEP; s++) expect(at(s)).toBeGreaterThan(at(s - 1));
    expect(at(9, 'men', 100)).toBeGreaterThan(at(9));
    expect(at(9, 'women')).toBeLessThan(at(9));
    expect(needFor(BENCH, 9, 'men', 80)!.set).toMatchObject({ reps: 8 });
  });
  it('au poids du corps : des reps sans lest en bas, du lest en haut', () => {
    const low = needFor(PULLUP, 1, 'men', 80)!;
    expect(low.set.weight).toBeNull();
    expect(low.set.reps).toBeLessThanOrEqual(8);
    expect(needFor(PULLUP, LAST_STEP, 'men', 80)!.set.weight).toBeGreaterThan(0);
  });
  it('tombe sur un poids qui existe quand la machine a des échelons', () => {
    const steps = [20, 40, 60, 80, 100, 200];
    expect(steps).toContain(needFor({ ...BENCH, weightSteps: steps }, 9, 'men', 80)!.set.weight);
  });
  it('rien à la première marche, ni pour un exo sans barème', () => {
    expect(needFor(BENCH, 0, 'men', 80)).toBeNull();
    expect(needFor(mkExercise('perso'), 5, 'men', 80)).toBeNull();
  });
});

describe('un badge par muscle', () => {
  it('chacun vient de son meilleur exo ; quadriceps et ischios font les jambes ; rien de travaillé, rien d’affiché', () => {
    const r = rank(input({ sessions: [done('a', '2026-06-01', BENCH.id, [{ weight: 100, reps: 3 }]), done('b', '2026-06-02', SQUAT.id, [{ weight: 60, reps: 3 }]), done('c', '2026-06-03', RDL.id, [{ weight: 150, reps: 3 }])] }));
    const all = muscleRanks(r);
    expect(all.map((m) => m.muscle)).toEqual([...RANK_MUSCLES]);
    expect(all.map((m) => m.best?.exerciseId ?? null)).toEqual([BENCH.id, null, null, null, RDL.id]);
    expect(all.at(-1)!.exercises.map((e) => e.exerciseId)).toEqual([RDL.id, SQUAT.id]);
    expect(muscleRanks(null).every((m) => m.best === null && m.exercises.length === 0)).toBe(true);
  });
  it('les marches d’une carte d’ami donnent les mêmes cinq badges', () => {
    expect(muscleSteps([3, null, 0, 15, 4, 7])).toEqual({ chest: 3, back: null, shoulders: 0, arms: 15, legs: 7 });
    expect(muscleSteps([])).toEqual({ chest: null, back: null, shoulders: null, arms: null, legs: null });
  });
});

describe('montée de grade', () => {
  const first = done('a', '2026-06-01', BENCH.id, [{ weight: 50, reps: 5 }]);
  it('compare à ce qui précède, pas à la suite', () => {
    const better = done('b', '2026-06-08', BENCH.id, [{ weight: 90, reps: 5 }]);
    const later = done('c', '2026-06-15', BENCH.id, [{ weight: 140, reps: 5 }]);
    const ups = rankUps(better, input({ sessions: [first, better, later] }))!;
    expect(ups.exercises).toHaveLength(1);
    expect(ups.exercises[0]!.to).toBeGreaterThan(ups.exercises[0]!.from!);
  });
  it('premier grade sur un exo : pas de grade d’avant', () => {
    expect(rankUps(first, input({ sessions: [first] }))!.exercises).toEqual([{ exerciseId: BENCH.id, muscle: 'chest', from: null, to: expect.any(Number) }]);
  });
  it('un badge de muscle gagné quand son meilleur exo monte, pas quand un autre exo le suit de loin', () => {
    expect(rankUps(first, input({ sessions: [first] }))!.muscles).toEqual([{ muscle: 'chest', from: null, to: expect.any(Number) }]);
    const strong = done('b', '2026-06-08', BENCH.id, [{ weight: 120, reps: 5 }]);
    const [up] = rankUps(strong, input({ sessions: [first, strong] }))!.muscles;
    expect(up!.to).toBeGreaterThan(up!.from!);
    const next = done('c', '2026-06-15', DIP.id, [{ weight: null, reps: 1 }]);
    const ups = rankUps(next, input({ sessions: [first, strong, next] }))!;
    expect([ups.muscles, ups.exercises.length]).toEqual([[], 1]);
  });
  it('rien à fêter : null ; séance sans date : null ; sans pesée : null', () => {
    const same = done('b', '2026-06-08', BENCH.id, [{ weight: 50, reps: 5 }]);
    expect(rankUps(same, input({ sessions: [first, same] }))).toBeNull();
    expect(rankUps({ ...first, date: null }, input({ sessions: [first] }))).toBeNull();
    expect(rankUps(first, input({ sessions: [first], body: [] }))).toBeNull();
  });
});
