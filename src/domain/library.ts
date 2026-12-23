/**
 * Bibliothèque d'exercices intégrée (inspirée de Hevy / Strong / Jefit),
 * avec les noms et alias que l'utilisateur emploie dans son carnet.
 * Noms anglais usuels ; les anciens noms et ceux du carnet restent en alias (recherche et import).
 * Identifiants déterministes : `lib-<slug du nom>` (de l'ancien nom pour un exo renommé, voir RENAMED).
 */
import { type Equipment, type Exercise, type Muscle } from './types';
import { defaultSteps } from './weights';
import { nameKey, slug } from './names';
import { INFO_BY_NAME } from './library-info.data';

type Row = [name: string, muscle: Muscle, equipment: Equipment, ...aliases: string[]];

const ROWS: Row[] = [
  // ---- Pectoraux ----
  ['Bench press', 'chest', 'barbell', 'Développé couché'],
  ['Incline bench press', 'chest', 'barbell', 'Inclined bench press', 'Développé incliné'],
  ['Decline bench press', 'chest', 'barbell', 'Declined bench press'],
  ['Smith machine bench press', 'chest', 'smith', 'Bench Press Smith', 'Développé couché Smith'],
  ['Incline dumbbell press', 'chest', 'dumbbell', 'Inclined dumbbell press', 'Inclined dumbells', 'Inclined haltères', 'Développé incliné haltères'],
  ['Dumbbell bench press', 'chest', 'dumbbell', 'Développé couché haltères'],
  ['Decline dumbbell press', 'chest', 'dumbbell', 'Declined bench haltères', 'Declined dumbbell press'],
  ['Chest press machine', 'chest', 'machine', 'Développé machine'],
  ['Incline chest press machine', 'chest', 'machine', 'Incline machine press'],
  ['Butterfly', 'chest', 'machine', 'Pec deck'],
  ['Cable fly', 'chest', 'cable', 'Écartés poulie', 'Pec fly poulie'],
  ['Bench cable fly', 'chest', 'cable', 'Pec fly banc poulie'],
  ['Single arm cable fly', 'chest', 'cable', 'Unilateral cable fly', 'Unilatéral poulie'],
  ['Cable crossover', 'chest', 'cable', 'Vis-à-vis'],
  ['Seated dip machine', 'chest', 'machine', 'Seated dip', 'Dip machine'],
  ['Dips', 'chest', 'bodyweight', 'Dips pdc'],
  ['Push-up', 'chest', 'bodyweight', 'Pompes'],

  // ---- Dos ----
  ['Lat pulldown', 'lats', 'cable', 'Vertical pulldown', 'Tirage vertical'],
  ['Wide grip lat pulldown', 'lats', 'cable', 'Pulldown prise large'],
  ['Neutral grip lat pulldown', 'lats', 'cable', 'Close grip lat pulldown'],
  ['Pull-up', 'lats', 'bodyweight', 'Tractions'],
  ['Straight arm pulldown', 'lats', 'cable', 'Pull-over poulie'],
  ['Seated row', 'upper_back', 'cable', 'Seated cable row', 'Tirage horizontal'],
  ['Reverse grip seated row', 'upper_back', 'cable', 'Underhand seated row'],
  ['Wide grip seated row', 'upper_back', 'cable'],
  ['Bent over barbell row', 'upper_back', 'barbell', 'Barbell bend row', 'Rowing barre'],
  ['Dumbbell row', 'upper_back', 'dumbbell', 'Rowing haltère'],
  ['T-bar row', 'upper_back', 'barbell'],
  ['Machine row', 'upper_back', 'machine'],
  ['Iso lateral low row', 'upper_back', 'machine', 'Low row machine'],
  ['Single arm high row', 'upper_back', 'cable', 'Single arm cable high row'],
  ['Single arm cable row', 'upper_back', 'cable', 'Unilateral low row', 'Low rowing unilateral'],
  ['Chest supported row', 'upper_back', 'machine'],
  ['Lower back extension', 'lower_back', 'machine', 'Lombaires', 'Back extension'],
  ['Deadlift', 'lower_back', 'barbell', 'Soulevé de terre'],

  // ---- Épaules ----
  ['Dumbbell shoulder press', 'front_delts', 'dumbbell', 'Military press dumbbells', 'Military press dumbells', 'Développé militaire haltères', 'Développer militaire poids'],
  ['Shoulder press machine', 'front_delts', 'machine', 'Military press machine'],
  ['Overhead press', 'front_delts', 'barbell', 'Shoulder press barre', 'Développé militaire'],
  ['Arnold press', 'front_delts', 'dumbbell'],
  ['Front raise', 'front_delts', 'dumbbell', 'Élévations frontales'],
  ['Lateral raise', 'side_delts', 'dumbbell', 'Élévations latérales', 'Lateral raises'],
  ['Lateral raise machine', 'side_delts', 'machine'],
  ['Cable lateral raise', 'side_delts', 'cable', 'Lateral raise poulie', 'Cable lateral raises'],
  ['Seated lateral raise', 'side_delts', 'dumbbell', 'Lateral raise banc', 'Seated lateral raises'],
  ['Rear delt machine', 'rear_delts', 'machine', 'Reverse pec deck'],
  ['Cable rear delt fly', 'rear_delts', 'cable', 'Rear delt poulie', 'Poulie rear', 'Rear delt cables'],
  ['Face pull', 'rear_delts', 'cable', 'Face pull corde'],
  ['Bent-over reverse fly', 'rear_delts', 'dumbbell', 'Oiseau'],

  // ---- Trapèzes ----
  ['Barbell shrug', 'traps', 'barbell', 'Shrug barre'],
  ['Dumbbell shrug', 'traps', 'dumbbell', 'Shrug haltères'],
  ['Incline dumbbell shrug', 'traps', 'dumbbell', 'Incline bench dumbbell shrug', 'Banc incliné poids'],
  ['Smith machine shrug', 'traps', 'smith', 'Smith shrug'],
  ['Cable shrug', 'traps', 'cable'],

  // ---- Biceps ----
  ['Barbell curl', 'biceps', 'barbell', 'Curl barre'],
  ['EZ bar curl', 'biceps', 'ez_bar', 'EZ curl', 'Curl barre EZ'],
  ['Dumbbell curl', 'biceps', 'dumbbell', 'Biceps curl'],
  ['Incline dumbbell curl', 'biceps', 'dumbbell', 'Curl incliné'],
  ['Hammer curl', 'biceps', 'dumbbell', 'Curl marteau'],
  ['Spider curl', 'biceps', 'cable', 'Spyder curl'],
  ['Preacher curl', 'biceps', 'ez_bar', 'Curl pupitre'],
  ['Cable curl', 'biceps', 'cable', 'Curl poulie'],
  ['Close grip cable curl', 'biceps', 'cable', 'Close grip bar cable curl', 'Curl barre poulie close grip'],
  ['Bayesian curl', 'biceps', 'cable', 'Behind-the-back cable curl', 'Curl assis en arrière'],
  ['Concentration curl', 'biceps', 'dumbbell'],
  ['Zottman curl', 'biceps', 'dumbbell'],

  // ---- Triceps ----
  ['Rope pushdown', 'triceps', 'cable', 'Poulie corde haute'],
  ['V-bar pushdown', 'triceps', 'cable', 'Poulie haute V'],
  ['Straight bar pushdown', 'triceps', 'cable', 'Poulie barre haute', 'Bar triceps pushdown'],
  ['Cable overhead triceps extension', 'triceps', 'cable', 'Poulie basse corde'],
  ['Single arm cable pushdown', 'triceps', 'cable', 'Poulie unilatérale', 'Cable Unilateral pushdown'],
  ['Skull crusher', 'triceps', 'ez_bar', 'Barre au front', 'Barre EZ vide au front'],
  ['Close grip bench press', 'triceps', 'barbell', 'Bench prise serrée'],
  ['Triceps kickback', 'triceps', 'dumbbell'],

  // ---- Avant-bras ----
  ['Reverse curl', 'forearms', 'ez_bar', 'Reverse curl barre'],
  ['Reverse cable curl', 'forearms', 'cable', 'Reverse curl poulie', 'Reverse poulie'],
  ['Wrist curl', 'forearms', 'barbell', 'Curl poignets'],

  // ---- Jambes ----
  ['Squat', 'quads', 'barbell', 'Back squat'],
  ['Smith machine squat', 'quads', 'smith', 'Smith squat', 'Squat Smith'],
  ['Leg press', 'quads', 'machine', 'Presse à cuisses'],
  ['Hack squat', 'quads', 'machine'],
  ['Sissy squat', 'quads', 'machine', 'Hack squat sissy way'],
  ['Leg extension', 'quads', 'machine'],
  ['Bulgarian split squat', 'quads', 'dumbbell', 'Bulgarian split'],
  ['Smith machine Bulgarian split squat', 'quads', 'smith', 'Bulgarian split squat Smith', 'Bulgarian split smith', 'Bulgarian Smith'],
  ['Walking lunge', 'quads', 'dumbbell', 'Fentes'],
  ['Step-up', 'quads', 'dumbbell'],
  ['Seated leg curl', 'hamstrings', 'machine'],
  ['Lying leg curl', 'hamstrings', 'machine', 'Prone leg curl'],
  ['Smith machine Romanian deadlift', 'hamstrings', 'smith', 'Smith hamstring curl', 'Smith hamstrings', 'Ischios Smith'],
  ['Romanian deadlift', 'hamstrings', 'barbell', 'Barbell hamstring curl', 'Ischios barre', 'Soulevé de terre roumain'],
  ['Hip thrust', 'glutes', 'machine'],
  ['Barbell hip thrust', 'glutes', 'barbell'],
  ['Cable glute kickback', 'glutes', 'cable'],
  ['Hip adduction', 'adductors', 'machine', 'Hip addiction'],
  ['Hip abduction', 'abductors', 'machine'],
  ['Standing calf raise', 'calves', 'machine', 'Mollets'],
  ['Seated calf raise', 'calves', 'machine'],
  ['Smith machine calf raise', 'calves', 'smith', 'Smith calf raise', 'Mollets Smith', 'Mollet Smith'],
  ['Leg press calf raise', 'calves', 'machine', 'Mollets leg press'],

  // ---- Abdos ----
  ['Crunch', 'abs', 'bodyweight'],
  ['Cable crunch', 'abs', 'cable'],
  ['Hanging leg raise', 'abs', 'bodyweight', 'Relevé de jambes'],
  ['Plank', 'abs', 'bodyweight', 'Gainage'],
];

/**
 * Exos renommés en anglais usuel de musculation : nom actuel → ancien nom.
 * L'identifiant reste celui de l'ancien nom, pour que l'historique, les objectifs et les
 * sauvegardes déjà enregistrés sur les appareils continuent de pointer vers le bon exo.
 */
export const RENAMED: Readonly<Record<string, string>> = {
  'Incline bench press': 'Inclined bench press',
  'Decline bench press': 'Declined bench press',
  'Smith machine bench press': 'Bench Press Smith',
  'Incline dumbbell press': 'Inclined dumbbell press',
  'Decline dumbbell press': 'Declined bench haltères',
  'Incline chest press machine': 'Incline machine press',
  'Single arm cable fly': 'Unilateral cable fly',
  'Seated dip machine': 'Seated dip',
  'Bent over barbell row': 'Barbell bend row',
  'Single arm cable row': 'Unilateral low row',
  'Dumbbell shoulder press': 'Military press dumbbells',
  'Overhead press': 'Shoulder press barre',
  'Cable lateral raise': 'Lateral raise poulie',
  'Seated lateral raise': 'Lateral raise banc',
  'Cable rear delt fly': 'Rear delt poulie',
  'Incline dumbbell shrug': 'Incline bench dumbbell shrug',
  'Smith machine shrug': 'Smith shrug',
  'Close grip cable curl': 'Close grip bar cable curl',
  'Bayesian curl': 'Behind-the-back cable curl',
  'Smith machine squat': 'Smith squat',
  'Smith machine Bulgarian split squat': 'Bulgarian split squat Smith',
  'Lying leg curl': 'Prone leg curl',
  'Smith machine Romanian deadlift': 'Smith hamstring curl',
  'Smith machine calf raise': 'Smith calf raise',
};

const idOf = (name: string): string => `lib-${slug(RENAMED[name] ?? name)}`;

export const LIBRARY: readonly Exercise[] = ROWS.map(([name, muscle, equipment, ...aliases]) => ({
  id: idOf(name),
  name,
  aliases,
  muscle,
  secondary: [...(INFO_BY_NAME[name]?.secondary ?? [])],
  equipment,
  bodyweight: equipment === 'bodyweight',
  weightSteps: defaultSteps(equipment),
  defaultSetup: null,
  libraryId: idOf(name),
  custom: false,
  goalKg: null,
  description: null,
  imageId: null,
}));

const INDEX: ReadonlyMap<string, Exercise> = (() => {
  const m = new Map<string, Exercise>();
  for (const e of LIBRARY) {
    m.set(nameKey(e.name), e);
    for (const a of e.aliases) m.set(nameKey(a), e);
  }
  return m;
})();

/** Retrouve un exo de la bibliothèque par nom ou alias (insensible à la casse/aux accents). */
export function findLibraryExercise(name: string): Exercise | undefined {
  return INDEX.get(nameKey(name));
}

/* ------------------------------------------------------------------ */
/* Devinettes pour les exos hors bibliothèque (modifiables par l'utilisateur) */
/* ------------------------------------------------------------------ */

const MUSCLE_RULES: [RegExp, Muscle][] = [
  [/adduction|addiction/, 'adductors'],
  [/abduction/, 'abductors'],
  [/hip thrust|glute|fessier/, 'glutes'],
  [/leg curl|ischio|hamstring|roumain|romanian/, 'hamstrings'],
  [/mollet|calf|calves/, 'calves'],
  [/leg extension|leg press|presse|hack|squat|fente|lunge|bulgarian|sissy|split/, 'quads'],
  [/lombaire|lower back|back extension/, 'lower_back'],
  [/abdo|crunch|gainage|plank|hanging/, 'abs'],
  [/rear delt|arriere d epaule|oiseau|face pull|reverse fly|poulie rear/, 'rear_delts'],
  [/lateral raise|elevation laterale/, 'side_delts'],
  [/military|shoulder press|developpe militaire|overhead press|arnold|shoulders? banc/, 'front_delts'],
  [/trap|shrug|haussement|banc incline poids/, 'traps'],
  [/nyan|forearm|avant bras|reverse curl|wrist|fat grip/, 'forearms'],
  [/triceps|pushdown|barre au front|skull|\bdip|prise serree|poulie (haute|basse corde)|version proche|preach/, 'triceps'],
  [/curl|biceps|marteau|spyder|spider|pupitre/, 'biceps'],
  [/pulldown|pull down|pull up|traction|vertical pull|tirage vertical|\blats?\b|dorsaux|poulie (barre corde|corde barre)/, 'lats'],
  [/bench|pec\b|butterfly|\bfly\b|chest|developpe couche|inclined|declined|pompes|push up/, 'chest'],
  [/\brow\b|rowing|tirage/, 'upper_back'],
];

const EQUIPMENT_RULES: [RegExp, Equipment][] = [
  [/smith/, 'smith'],
  [/\bpdc\b|poids du corps|bodyweight/, 'bodyweight'],
  [/poulie|cable/, 'cable'],
  [/\bez\b/, 'ez_bar'],
  [/haltere|dumbbell|dumbell|poids\b/, 'dumbbell'],
  [/barre|barbell|\bbar\b/, 'barbell'],
  [/plate/, 'plate'],
  [/machine|press\b|presse|extension|curl|butterfly|adduction|abduction|thrust/, 'machine'],
];

export function guessMuscle(name: string): Muscle | null {
  const k = nameKey(name);
  for (const [re, m] of MUSCLE_RULES) if (re.test(k)) return m;
  return null;
}

export function guessEquipment(name: string): Equipment | null {
  const k = nameKey(name);
  for (const [re, e] of EQUIPMENT_RULES) if (re.test(k)) return e;
  return null;
}
