import { describe, it, expect } from 'vitest';
import {
  EQUIPMENT_GROUP_LABEL,
  equipmentGroup,
  equipmentLabel,
  formatReps,
  formatSet,
  formatSets,
  formatWeight,
  muscleLabel,
} from '../../src/domain/format';
import type { SetEntry } from '../../src/domain/types';

const s = (o: Partial<SetEntry>): SetEntry => ({
  kind: 'work', weight: null, plus: 0, reps: null, repsMax: null, approx: false, drop: false, tags: [], note: null, ...o,
});

describe('format', () => {
  it('formatWeight : micro-disques en "+"', () => {
    expect(formatWeight(45, 0)).toBe('45');
    expect(formatWeight(45, 1)).toBe('45+');
    expect(formatWeight(52, 2)).toBe('52++');
    expect(formatWeight(57.5, 0)).toBe('57.5');
    expect(formatWeight(null, 0)).toBe('–');
  });
  it('formatReps : fourchette, approx, inconnu', () => {
    expect(formatReps(10, null, false)).toBe('10');
    expect(formatReps(8, 10, false)).toBe('8-10');
    expect(formatReps(10, null, true)).toBe('~10');
    expect(formatReps(null, null, false)).toBe('');
  });
  it('formatSet : « reps *poids » (séparateur collé au poids, + pour le poids poulie)', () => {
    expect(formatSet(s({ weight: 100, reps: 10 }))).toBe('10 *100');
    expect(formatSet(s({ weight: 25, plus: 1, reps: 8, repsMax: 10 }))).toBe('8-10 *25+');
    expect(formatSet(s({ weight: 14 }))).toBe('*14');
    expect(formatSet(s({ weight: 45, plus: 2, reps: 12 }))).toBe('12 *45++');
  });
  it('formatSet : tags et dégressive', () => {
    expect(formatSet(s({ weight: 80, reps: 10, tags: ['slow'] }))).toBe('10 *80 · slow');
    expect(formatSet(s({ weight: 27.5, drop: true, tags: ['max'] }))).toBe('↳ *27.5 · max');
    expect(formatSet(s({ kind: 'warmup', weight: 20 }))).toBe('warm-up *20');
    expect(formatSet(s({ kind: 'warmup', weight: 20, reps: 15 }))).toBe('warm-up 15 *20');
  });
  it('formatSet : jamais de « × » ni d’espace après le séparateur', () => {
    for (const x of [s({ weight: 100, reps: 10 }), s({ weight: 14 }), s({ kind: 'warmup', weight: 20, reps: 12 }), s({ weight: 5, drop: true })]) {
      expect(formatSet(x)).not.toMatch(/×|\* | x/);
    }
  });
  it('formatSets : une série après l’autre, comme dans le carnet', () => {
    expect(formatSets([s({ kind: 'warmup', weight: 20, reps: 15 }), s({ weight: 45, plus: 1, reps: 12 }), s({ weight: 45, plus: 1, reps: 11 })]))
      .toBe('warm-up 15 *20 | 12 *45+ | 11 *45+');
  });
});

describe('libellés muscles et matériel', () => {
  it('muscles en termes de salle (anglais)', () => {
    expect(muscleLabel('quads')).toBe('Quads');
    expect(muscleLabel('rear_delts')).toBe('Rear delts');
    expect(muscleLabel('upper_back')).toBe('Upper back');
    expect(muscleLabel(null)).toBe('À compléter');
  });

  it('matériel : machine, poulie ou poids', () => {
    expect(equipmentLabel('machine')).toBe('Machine');
    expect(equipmentLabel('cable')).toBe('Poulie');
    expect(equipmentLabel('dumbbell')).toBe('Haltères');
    expect(equipmentLabel('barbell')).toBe('Barre');
    expect(equipmentLabel(null)).toBe('À compléter');
  });

  it('groupes de filtre : Machine / Poulie / Poids libres / Smith / Poids du corps', () => {
    expect(equipmentGroup('machine')).toBe('machine');
    expect(equipmentGroup('cable')).toBe('cable');
    for (const e of ['barbell', 'dumbbell', 'ez_bar', 'plate'] as const) expect(equipmentGroup(e)).toBe('free');
    expect(equipmentGroup('smith')).toBe('smith');
    expect(equipmentGroup('bodyweight')).toBe('bodyweight');
    expect(equipmentGroup(null)).toBe('other');
    expect(EQUIPMENT_GROUP_LABEL.free).toBe('Poids libres');
    expect(EQUIPMENT_GROUP_LABEL.cable).toBe('Poulie');
  });
});
