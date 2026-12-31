import { describe, expect, it } from 'vitest';
import { ExerciseSchema } from '../../src/data/backup';
import { searchExercises } from '../../src/domain/exercise-search';
import { LIBRARY } from '../../src/domain/library';
import { matchNames } from '../../src/domain/lyfta';
import { isVariant, otherSide } from '../../src/domain/one-side';
import { needFor } from '../../src/domain/rank';
import type { Exercise } from '../../src/domain/types';

const ex = (name: string): Exercise => { const e = LIBRARY.find((x) => x.name === name); if (!e) throw new Error(name); return e; };
const side = (name: string) => otherSide(ex(name), LIBRARY);

describe('un bras ou une jambe', () => {
  it('va à l’exo qui a sa propre figure quand il existe, et revient', () => {
    expect(side('Lat pulldown')).toMatchObject({ one: true, limb: 'arm', isNew: false, exercise: { name: 'Single arm lat pulldown' } });
    expect(side('Single arm lat pulldown')).toMatchObject({ one: false, isNew: false, exercise: { name: 'Lat pulldown' } });
    expect(side('Leg press')).toMatchObject({ one: true, limb: 'leg', exercise: { name: 'Single leg press' } });
  });
  it('sinon crée une variante : même figure et mêmes plaques, son objectif à elle', () => {
    const base = { ...ex('Chest press machine'), goalKg: 80, gymGoals: { onair: 60 }, defaultSetup: 'Seat 4' };
    const s = otherSide(base, LIBRARY)!;
    expect(s).toMatchObject({ one: true, isNew: true, exercise: { name: 'Single arm chest press machine', libraryId: base.libraryId, weightSteps: base.weightSteps, defaultSetup: 'Seat 4', goalKg: null, custom: true } });
    expect(s.exercise.gymGoals).toBeUndefined();
    expect(ExerciseSchema.parse(s.exercise)).toEqual(s.exercise);
    const all = [...LIBRARY, s.exercise];
    expect(otherSide(base, all)).toMatchObject({ isNew: false, exercise: { id: s.exercise.id } });
    expect(otherSide(s.exercise, all)).toMatchObject({ one: false, exercise: { id: base.id } });
    expect(otherSide(s.exercise, [s.exercise])).toBeNull();
  });
  it('rien à proposer : déjà d’un côté, à la barre, au poids du corps, ou pour les abdos', () => {
    for (const n of ['Concentration curl', 'Cable triceps kickback', 'Bulgarian split squat', 'Walking lunge', 'Bench press', 'Pull-up', 'Cable crunch', 'Goblet squat', 'Assisted pull-up machine']) expect(side(n), n).toBeNull();
  });
  it('toute la bibliothèque : noms uniques, corrects, jamais « leg leg » ni « Single single »', () => {
    const made = LIBRARY.flatMap((e) => { const s = otherSide(e, LIBRARY); return s?.isNew ? [s.exercise] : []; });
    expect(made.length).toBeGreaterThan(50);
    const names = [...LIBRARY, ...made].map((e) => e.name.toLowerCase());
    expect(new Set(names).size).toBe(names.length);
    for (const e of made) { expect(e.name).toMatch(/^Single (arm|leg) [a-zA-Z]/); expect(e.name).not.toMatch(/(leg|arm|single) .*\1/i); expect(isVariant(e.id)).toBe(true); }
  });
  it('un exo ajouté à la main a aussi sa variante, sauf s’il est déjà d’un côté', () => {
    const mine: Exercise = { ...ex('Cable curl'), id: 'ex-poulie', name: 'Poulie bizarre', libraryId: null, custom: true };
    expect(otherSide(mine, LIBRARY)).toMatchObject({ isNew: true, exercise: { id: 'one-ex-poulie' } });
    expect(otherSide({ ...mine, name: 'Curl unilatéral' }, LIBRARY)).toBeNull();
    expect(otherSide({ ...mine, muscle: null }, LIBRARY)).toBeNull();
    const twin = { ...mine, id: 'ex-mine', name: 'Single arm poulie bizarre' };
    expect(otherSide(mine, [...LIBRARY, twin])).toMatchObject({ isNew: false, exercise: { id: 'ex-mine' } });
  });
  it('la variante n’a ni le barème ni les noms Lyfta de l’exo à deux bras ; la recherche la trouve', () => {
    const base = ex('Dumbbell bench press');
    const v = otherSide(base, LIBRARY)!.exercise;
    expect(needFor(base, 4, 'men', 80)).not.toBeNull();
    expect(needFor(v, 4, 'men', 80)).toBeNull();
    const all = [...LIBRARY, v];
    expect(matchNames(['Dumbbell Bench Press'], all).get('Dumbbell Bench Press')).toBe(base.id);
    expect(searchExercises(all, 'unilateral bench press')[0]?.id).toBe(v.id);
  });
});
