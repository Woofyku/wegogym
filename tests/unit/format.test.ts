import { describe, it, expect } from 'vitest';
import {
  EQUIPMENT_GROUP_LABEL,
  equipmentGroup,
  equipmentLabel,
  formatReps,
  formatSet,
  formatSetParts,
  formatSets,
  formatWeight,
  muscleLabel,
} from '../../src/domain/format';
import type { SetEntry } from '../../src/domain/types';

const s = (o: Partial<SetEntry>): SetEntry => ({
  kind: 'work', weight: null, reps: null, repsMax: null, approx: false, drop: false, tags: [], note: null, ...o,
});

describe('format', () => {
  it('formatWeight : le poids tel quel, – si inconnu', () => {
    expect(formatWeight(45)).toBe('45');
    expect(formatWeight(57.5)).toBe('57.5');
    expect(formatWeight(null)).toBe('–');
  });
  it('formatReps : fourchette, approx, inconnu', () => {
    expect(formatReps(10, null, false)).toBe('10');
    expect(formatReps(8, 10, false)).toBe('8-10');
    expect(formatReps(10, null, true)).toBe('~10');
    expect(formatReps(null, null, false)).toBe('');
  });
  it('formatSetParts : repère W / D, reps et poids dans deux colonnes ; vide si non saisi', () => {
    expect(formatSetParts(s({ weight: 100, reps: 10 }))).toEqual({ prefix: null, reps: '10', weight: '100' });
    expect(formatSetParts(s({ weight: 25, reps: 8, repsMax: 10 }))).toEqual({ prefix: null, reps: '8-10', weight: '25' });
    expect(formatSetParts(s({ kind: 'warmup', weight: 20, reps: 15 }))).toEqual({ prefix: 'W', reps: '15', weight: '20' });
    expect(formatSetParts(s({ drop: true, weight: 35, reps: 8 }))).toEqual({ prefix: 'D', reps: '8', weight: '35' });
    expect(formatSetParts(s({}))).toEqual({ prefix: null, reps: '', weight: '' });
  });
  it('formatSet : une ligne de texte « 12 reps · 45 kg » (export, lecteur d’écran)', () => {
    expect(formatSet(s({ weight: 100, reps: 10 }))).toBe('10 reps · 100 kg');
    expect(formatSet(s({ weight: 25, reps: 8, repsMax: 10 }))).toBe('8-10 reps · 25 kg');
    expect(formatSet(s({ weight: 14 }))).toBe('14 kg');
    expect(formatSet(s({ reps: 12 }))).toBe('12 reps');
    expect(formatSet(s({}))).toBe('–');
  });
  it('formatSet : tags, dégressive, warm-up', () => {
    expect(formatSet(s({ weight: 80, reps: 10, tags: ['slow'] }))).toBe('10 reps · 80 kg · slow');
    expect(formatSet(s({ weight: 27.5, drop: true, tags: ['max'] }))).toBe('↳ 27.5 kg · max');
    expect(formatSet(s({ kind: 'warmup', weight: 20 }))).toBe('warm-up 20 kg');
    expect(formatSet(s({ kind: 'warmup', weight: 20, reps: 15 }))).toBe('warm-up 15 reps · 20 kg');
  });
  it('formatSet : jamais de « × », de « * » ni de « x »', () => {
    for (const x of [s({ weight: 100, reps: 10 }), s({ weight: 14 }), s({ kind: 'warmup', weight: 20, reps: 12 }), s({ weight: 5, drop: true })]) {
      expect(formatSet(x)).not.toMatch(/×|\*|\bx\b/);
    }
  });
  it('formatSets : une série après l’autre, séparées par « | »', () => {
    expect(formatSets([s({ kind: 'warmup', weight: 20, reps: 15 }), s({ weight: 45, reps: 12 }), s({ weight: 45, reps: 11 })]))
      .toBe('warm-up 15 reps · 20 kg | 12 reps · 45 kg | 11 reps · 45 kg');
  });
});

describe('libellés muscles et matériel', () => {
  it('muscles en termes de salle (anglais)', () => {
    expect(muscleLabel('quads')).toBe('Quads');
    expect(muscleLabel('rear_delts')).toBe('Rear delts');
    expect(muscleLabel('upper_back')).toBe('Upper back');
    expect(muscleLabel(null)).toBe('To complete');
  });

  it('matériel : machine, poulie ou poids', () => {
    expect(equipmentLabel('machine')).toBe('Machine');
    expect(equipmentLabel('cable')).toBe('Cable');
    expect(equipmentLabel('dumbbell')).toBe('Dumbbell');
    expect(equipmentLabel('barbell')).toBe('Barbell');
    expect(equipmentLabel(null)).toBe('To complete');
  });

  it('filter groups: Machine / Cable / Free weights / Smith / Bodyweight', () => {
    expect(equipmentGroup('machine')).toBe('machine');
    expect(equipmentGroup('cable')).toBe('cable');
    for (const e of ['barbell', 'dumbbell', 'ez_bar', 'plate'] as const) expect(equipmentGroup(e)).toBe('free');
    expect(equipmentGroup('smith')).toBe('smith');
    expect(equipmentGroup('bodyweight')).toBe('bodyweight');
    expect(equipmentGroup(null)).toBe('other');
    expect(EQUIPMENT_GROUP_LABEL.free).toBe('Free weights');
    expect(EQUIPMENT_GROUP_LABEL.cable).toBe('Cable');
  });
});
