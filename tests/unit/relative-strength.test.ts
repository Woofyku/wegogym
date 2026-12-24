import { describe, expect, it } from 'vitest';
import { relativeStrengths } from '../../src/domain/relative-strength';
import { addDays } from '../../src/domain/planning';
import type { BodyEntry, SetEntry } from '../../src/domain/types';
import { mkExercise, mkSession, mkSet } from '../helpers/factories';

const TODAY = '2026-12-24';
const kg = (ago: number, weightKg: number | null): BodyEntry => ({ id: `b${ago}`, date: addDays(TODAY, -ago), weightKg, parts: {} });
const ses = (ago: number | null, weight: number | null, reps: number, id = 'bench', o: Partial<SetEntry> = {}) => {
  const s = mkSession(`s${ago}-${id}`, ago === null ? null : addDays(TODAY, -ago), [id]);
  s.exercises[0]!.sets = [mkSet({ weight, reps, ...o })];
  return s;
};
const bench = mkExercise('bench');
const run = (sessions: ReturnType<typeof ses>[], body: BodyEntry[], exercises = [bench]) => relativeStrengths({ sessions, exercises, body, today: TODAY });

describe('force selon le poids du corps', () => {
  it('1RM ÷ poids : 80 kg une fois à 80 kg = 1', () => {
    expect(run([ses(3, 80, 1)], [kg(1, 80)])).toEqual([{ exerciseId: 'bench', ratio: 1, oneRepMax: 80, bodyKg: 80, before: null }]);
  });
  it('même barre, poids en baisse : la force monte', () => {
    const [s] = run([ses(90, 80, 1), ses(3, 80, 1)], [kg(90, 88), kg(1, 80)]);
    expect(s).toMatchObject({ ratio: 1, before: { ratio: 0.91, date: addDays(TODAY, -90) } });
  });
  it('la meilleure séance des 6 semaines, pas la dernière', () => {
    expect(run([ses(20, 90, 1), ses(2, 60, 1)], [kg(1, 90)])[0]!.ratio).toBe(1);
  });
  it('historique plus court que 3 mois : on compare au plus ancien ; trop récent : à rien', () => {
    expect(run([ses(50, 70, 1), ses(2, 80, 1)], [kg(30, 80)])[0]!.before).toEqual({ ratio: 0.88, date: addDays(TODAY, -50) });
    expect(run([ses(30, 70, 1), ses(2, 80, 1)], [kg(30, 80)])[0]!.before).toBeNull();
  });
  it('traction lestée : le corps compte aussi', () => {
    const pull = mkExercise('pull', 'Pull', { equipment: 'bodyweight', bodyweight: true });
    expect(run([ses(2, 20, 1, 'pull')], [kg(1, 80)], [pull])[0]!.ratio).toBe(1.25);
  });
  it('rien sans pesée, avec une pesée trop vieille, sans date, ou exo laissé de côté', () => {
    expect(run([ses(2, 80, 1)], [])).toEqual([]);
    expect(run([ses(2, 80, 1)], [kg(1, null)])).toEqual([]);
    expect(run([ses(2, 80, 1)], [kg(100, 80)])).toEqual([]);
    expect(run([ses(null, 80, 1)], [kg(1, 80)])).toEqual([]);
    expect(run([ses(60, 80, 1)], [kg(1, 80)])).toEqual([]);
  });
  it('échauffement, excentrique et longues séries ne comptent pas', () => {
    expect(run([ses(2, 80, 1, 'bench', { kind: 'warmup' })], [kg(1, 80)])).toEqual([]);
    expect(run([ses(2, 80, 3, 'bench', { tags: ['eccentric'] })], [kg(1, 80)])).toEqual([]);
    expect(run([ses(2, 40, 20)], [kg(1, 80)])).toEqual([]);
  });
  it('du plus fort au moins fort', () => {
    const r = run([ses(2, 80, 1), ses(2, 120, 1, 'squat')], [kg(1, 80)], [bench, mkExercise('squat')]);
    expect(r.map((x) => x.exerciseId)).toEqual(['squat', 'bench']);
  });
});
