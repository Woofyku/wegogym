import type { Equipment, Muscle, SetEntry, SetTag } from './types';

export const TAG_LABEL: Record<SetTag, string> = {
  slow: 'slow',
  very_slow: 'very slow',
  tempo: 'tempo',
  max: 'max',
  squeeze: 'squeeze',
  unilateral: 'unilatéral',
  myo: 'myo-reps',
  explosive: 'explosif',
  assisted: 'aidé',
  eccentric: 'excentrique',
  iso: 'iso',
  to_increase: 'à monter',
};

export function formatWeight(weight: number | null, plus: number): string {
  if (weight === null) return '–';
  return `${weight}${'+'.repeat(Math.max(0, plus))}`;
}

export function formatReps(reps: number | null, repsMax: number | null, approx: boolean): string {
  if (reps === null) return '';
  const body = repsMax !== null ? `${reps}-${repsMax}` : `${reps}`;
  return approx ? `~${body}` : body;
}

/** Séparateur entre reps et poids à l'affichage : « 10 *100 ». (Le parseur lit toujours le « x » des carnets.) */
export const SET_SEP = '*';

/** Affichage d'une série : "10 *100", "8-10 *25+", "↳ *27.5 · max" (séparateur collé au poids, + = poids poulie). */
export function formatSet(s: SetEntry): string {
  const reps = formatReps(s.reps, s.repsMax, s.approx);
  let body: string;
  if (s.weight === null) body = reps ? `${reps} reps` : '–';
  else body = reps ? `${reps} ${SET_SEP}${formatWeight(s.weight, s.plus)}` : `${SET_SEP}${formatWeight(s.weight, s.plus)}`;
  let out = body;
  if (s.kind === 'warmup') out = `warm-up ${body}`.replace(/ –$/, '');
  else if (s.drop) out = `↳ ${body}`;
  if (s.tags.length) out += ` · ${s.tags.map((t) => TAG_LABEL[t]).join(' · ')}`;
  return out;
}

/** Plusieurs séries sur une ligne, séparées par « | » comme dans le carnet. */
export function formatSets(sets: readonly SetEntry[]): string {
  return sets.map(formatSet).join(' | ');
}

/** Muscles : termes de salle, en anglais. */
export const MUSCLE_LABEL: Record<Muscle, string> = {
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
};

export const TO_COMPLETE = 'À compléter';

export function muscleLabel(m: Muscle | null): string {
  return m === null ? TO_COMPLETE : MUSCLE_LABEL[m];
}

export const EQUIPMENT_LABEL: Record<Equipment, string> = {
  barbell: 'Barre',
  dumbbell: 'Haltères',
  cable: 'Poulie',
  machine: 'Machine',
  smith: 'Smith',
  bodyweight: 'Poids du corps',
  ez_bar: 'Barre EZ',
  plate: 'Disque',
  other: 'Autre',
};

export function equipmentLabel(e: Equipment | null): string {
  return e === null ? TO_COMPLETE : EQUIPMENT_LABEL[e];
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
  cable: 'Poulie',
  free: 'Poids libres',
  smith: 'Smith',
  bodyweight: 'Poids du corps',
  other: 'Autre',
};
