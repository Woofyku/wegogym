import { dec, t } from '../i18n';
import type { Equipment, Muscle, SetEntry, SetTag } from './types';

export const TAG_LABEL: Record<SetTag, string> = {
  slow: 'slow',
  very_slow: 'very slow',
  tempo: 'tempo',
  max: 'max',
  squeeze: 'squeeze',
  unilateral: 'unilateral',
  myo: 'myo-reps',
  explosive: 'explosive',
  assisted: 'assisted',
  eccentric: 'eccentric',
  iso: 'iso',
  to_increase: 'to increase',
};

export function formatWeight(weight: number | null): string {
  return weight === null ? '–' : dec(weight);
}

export function formatReps(reps: number | null, repsMax: number | null, approx: boolean): string {
  if (reps === null) return '';
  const body = repsMax !== null ? `${reps}-${repsMax}` : `${reps}`;
  return approx ? `~${body}` : body;
}

export type SetPrefix = 'W' | 'D' | 'E' | null;

/** Repère d'une série particulière ; null = série de travail normale (numérotée). */
export function setPrefix(s: Pick<SetEntry, 'kind' | 'drop' | 'tags'>): SetPrefix {
  if (s.kind === 'warmup') return 'W';
  if (s.drop) return 'D';
  return s.tags.includes('eccentric') ? 'E' : null;
}

/** Une série en deux colonnes pour l'affichage : repère (W = warm-up, D = drop set, E = excentrique), reps, poids. Vide si non saisi. */
export function formatSetParts(s: SetEntry): { prefix: SetPrefix; reps: string; weight: string } {
  return {
    prefix: setPrefix(s),
    reps: formatReps(s.reps, s.repsMax, s.approx),
    weight: s.weight === null ? '' : formatWeight(s.weight),
  };
}

/** Série en une ligne de texte (export, lecteur d'écran) : "12 reps · 45 kg", "warm-up 15 reps · 20 kg", "↳ 8 reps · 35 kg". */
export function formatSet(s: SetEntry): string {
  const { reps, weight } = formatSetParts(s);
  const body = [reps ? `${reps} reps` : '', weight ? `${weight} kg` : ''].filter(Boolean).join(' · ') || '–';
  let out = body;
  if (s.kind === 'warmup') out = `warm-up ${body}`.replace(/ –$/, '');
  else if (s.drop) out = `↳ ${body}`;
  if (s.tags.length) out += ` · ${s.tags.map((t) => TAG_LABEL[t]).join(' · ')}`;
  return out;
}

/** Plusieurs séries sur une ligne, séparées par « | ». */
export function formatSets(sets: readonly SetEntry[]): string {
  return sets.map(formatSet).join(' | ');
}

/** Muscles : termes de salle, en anglais. */
export const MUSCLE_LABEL = {
  chest: 'Chest',
  lats: 'Lats',
  upper_back: 'Upper back',
  traps: 'Traps',
  front_delts: 'Front delts',
  side_delts: 'Lateral delts',
  rear_delts: 'Rear delts',
  biceps: 'Biceps',
  triceps: 'Triceps',
  forearms: 'Forearms',
  quads: 'Quads',
  hamstrings: 'Hamstrings',
  glutes: 'Glutes',
  adductors: 'Adductors',
  abductors: 'Abductors',
  calves: 'Calves',
  abs: 'Abs',
  lower_back: 'Lower back',
} as const satisfies Record<Muscle, string>;

export function muscleLabel(m: Muscle | null): string {
  return t(m === null ? 'To complete' : `${MUSCLE_LABEL[m]}|muscle`);
}

export const EQUIPMENT_LABEL = {
  barbell: 'Barbell',
  dumbbell: 'Dumbbell',
  cable: 'Cable',
  machine: 'Machine',
  smith: 'Smith',
  bodyweight: 'Bodyweight',
  ez_bar: 'EZ bar',
  plate: 'Plate',
  other: 'Other',
} as const satisfies Record<Equipment, string>;

export function equipmentLabel(e: Equipment | null): string {
  return t(e === null ? 'To complete' : `${EQUIPMENT_LABEL[e]}|gear`);
}

export type EquipmentGroup = 'machine' | 'cable' | 'free' | 'smith' | 'bodyweight' | 'other';

/** Groupes de filtre du dictionnaire : machine, poulie ou poids. */
export function equipmentGroup(e: Equipment | null): EquipmentGroup {
  switch (e) {
    case 'machine':
      return 'machine';
    case 'cable':
      return 'cable';
    case 'barbell':
    case 'dumbbell':
    case 'ez_bar':
    case 'plate':
      return 'free';
    case 'smith':
      return 'smith';
    case 'bodyweight':
      return 'bodyweight';
    default:
      return 'other';
  }
}

export const EQUIPMENT_GROUP_LABEL: Record<EquipmentGroup, string> = {
  machine: 'Machine',
  cable: 'Cable',
  free: 'Free weights',
  smith: 'Smith',
  bodyweight: 'Bodyweight',
  other: 'Other',
};
