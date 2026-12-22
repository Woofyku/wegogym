/**
 * Bibliothèque d'exercices intégrée (inspirée de Hevy / Strong / Jefit),
 * avec les noms et alias que l'utilisateur emploie dans son carnet.
 * Les identifiants sont déterministes : `lib-<slug du nom>`.
 */
import { type Equipment, type Exercise, type Muscle } from './types';
import { defaultSteps } from './weights';
import { nameKey, slug } from './names';
import { INFO_BY_NAME } from './library-info.data';

type Row = [name: string, muscle: Muscle, equipment: Equipment, ...aliases: string[]];

const ROWS: Row[] = [
  // ---- Pectoraux ----
  ['Bench press', 'chest', 'barbell', 'Développé couché'],
  ['Inclined bench press', 'chest', 'barbell', 'Développé incliné'],
  ['Declined bench press', 'chest', 'barbell'],
  ['Bench Press Smith', 'chest', 'smith', 'Développé couché Smith'],
  ['Inclined dumbbell press', 'chest', 'dumbbell', 'Inclined dumbells', 'Inclined haltères', 'Développé incliné haltères'],
  ['Dumbbell bench press', 'chest', 'dumbbell', 'Développé couché haltères'],
  ['Declined bench haltères', 'chest', 'dumbbell', 'Declined dumbbell press'],
  ['Chest press machine', 'chest', 'machine', 'Développé machine'],
  ['Incline machine press', 'chest', 'machine'],
  ['Butterfly', 'chest', 'machine', 'Pec deck'],
  ['Cable fly', 'chest', 'cable', 'Écartés poulie', 'Pec fly poulie'],
  ['Bench cable fly', 'chest', 'cable', 'Pec fly banc poulie'],
  ['Unilateral cable fly', 'chest', 'cable', 'Unilatéral poulie'],
  ['Cable crossover', 'chest', 'cable', 'Vis-à-vis'],
  ['Seated dip', 'chest', 'machine', 'Dip machine'],
  ['Dips', 'chest', 'bodyweight', 'Dips pdc'],
  ['Push-up', 'chest', 'bodyweight', 'Pompes'],

  // ---- Dos ----
  ['Lat pulldown', 'lats', 'cable', 'Vertical pulldown', 'Tirage vertical'],
  ['Wide grip lat pulldown', 'lats', 'cable', 'Pulldown prise large'],
  ['Pull-up', 'lats', 'bodyweight', 'Tractions'],
  ['Straight arm pulldown', 'lats', 'cable', 'Pull-over poulie'],
  ['Seated row', 'upper_back', 'cable', 'Seated cable row', 'Tirage horizontal'],
  ['Wide grip seated row', 'upper_back', 'cable'],
  ['Barbell bend row', 'upper_back', 'barbell', 'Rowing barre'],
  ['Dumbbell row', 'upper_back', 'dumbbell', 'Rowing haltère'],
  ['T-bar row', 'upper_back', 'barbell'],
  ['Machine row', 'upper_back', 'machine'],
  ['Iso lateral low row', 'upper_back', 'machine', 'Low row machine'],
  ['Unilateral low row', 'upper_back', 'cable', 'Low rowing unilateral'],
  ['Chest supported row', 'upper_back', 'machine'],
  ['Lower back extension', 'lower_back', 'machine', 'Lombaires', 'Back extension'],
  ['Deadlift', 'lower_back', 'barbell', 'Soulevé de terre'],

  // ---- Épaules ----
  ['Military press dumbbells', 'front_delts', 'dumbbell', 'Military press dumbells', 'Développé militaire haltères', 'Développer militaire poids'],
  ['Shoulder press machine', 'front_delts', 'machine', 'Military press machine'],
  ['Shoulder press barre', 'front_delts', 'barbell', 'Overhead press', 'Développé militaire'],
  ['Arnold press', 'front_delts', 'dumbbell'],
  ['Front raise', 'front_delts', 'dumbbell', 'Élévations frontales'],
  ['Lateral raise', 'side_delts', 'dumbbell', 'Élévations latérales', 'Lateral raises'],
  ['Lateral raise machine', 'side_delts', 'machine'],
  ['Lateral raise poulie', 'side_delts', 'cable', 'Cable lateral raises'],
  ['Lateral raise banc', 'side_delts', 'dumbbell', 'Seated lateral raises'],
  ['Rear delt machine', 'rear_delts', 'machine', 'Reverse pec deck'],
  ['Rear delt poulie', 'rear_delts', 'cable', 'Poulie rear', 'Rear delt cables'],
  ['Face pull', 'rear_delts', 'cable', 'Face pull corde'],
  ['Bent-over reverse fly', 'rear_delts', 'dumbbell', 'Oiseau'],

  // ---- Trapèzes ----
  ['Barbell shrug', 'traps', 'barbell', 'Shrug barre'],
  ['Dumbbell shrug', 'traps', 'dumbbell', 'Shrug haltères'],
  ['Incline bench dumbbell shrug', 'traps', 'dumbbell', 'Banc incliné poids'],
  ['Smith shrug', 'traps', 'smith'],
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
  ['Overhead cable curl', 'biceps', 'cable'],
  ['Close grip bar cable curl', 'biceps', 'cable', 'Curl barre poulie close grip'],
  ['Behind-the-back cable curl', 'biceps', 'cable', 'Curl assis en arrière'],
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
  ['Smith squat', 'quads', 'smith', 'Squat Smith'],
  ['Leg press', 'quads', 'machine', 'Presse à cuisses'],
  ['Hack squat', 'quads', 'machine'],
  ['Sissy squat', 'quads', 'machine', 'Hack squat sissy way'],
  ['Leg extension', 'quads', 'machine'],
  ['Bulgarian split squat', 'quads', 'dumbbell', 'Bulgarian split'],
  ['Bulgarian split squat Smith', 'quads', 'smith', 'Bulgarian split smith', 'Bulgarian Smith'],
  ['Walking lunge', 'quads', 'dumbbell', 'Fentes'],
  ['Step-up', 'quads', 'dumbbell'],
  ['Seated leg curl', 'hamstrings', 'machine'],
  ['Prone leg curl', 'hamstrings', 'machine', 'Lying leg curl'],
  ['Standing leg curl', 'hamstrings', 'machine'],
  ['Smith hamstring curl', 'hamstrings', 'smith', 'Smith hamstrings', 'Ischios Smith'],
  ['Barbell hamstring curl', 'hamstrings', 'barbell', 'Ischios barre'],
  ['Romanian deadlift', 'hamstrings', 'barbell', 'Soulevé de terre roumain'],
  ['Hip thrust', 'glutes', 'machine'],
  ['Barbell hip thrust', 'glutes', 'barbell'],
  ['Cable glute kickback', 'glutes', 'cable'],
  ['Hip adduction', 'adductors', 'machine', 'Hip addiction'],
  ['Hip abduction', 'abductors', 'machine'],
  ['Standing calf raise', 'calves', 'machine', 'Mollets'],
  ['Seated calf raise', 'calves', 'machine'],
  ['Smith calf raise', 'calves', 'smith', 'Mollets Smith', 'Mollet Smith'],
  ['Leg press calf raise', 'calves', 'machine', 'Mollets leg press'],

  // ---- Abdos ----
  ['Crunch', 'abs', 'bodyweight'],
  ['Cable crunch', 'abs', 'cable'],
  ['Hanging leg raise', 'abs', 'bodyweight', 'Relevé de jambes'],
  ['Plank', 'abs', 'bodyweight', 'Gainage'],
];

export const LIBRARY: readonly Exercise[] = ROWS.map(([name, muscle, equipment, ...aliases]) => ({
  id: `lib-${slug(name)}`,
  name,
  aliases,
  muscle,
  secondary: [...(INFO_BY_NAME[name]?.secondary ?? [])],
  equipment,
  bodyweight: equipment === 'bodyweight',
  weightSteps: defaultSteps(equipment),
  defaultSetup: null,
  libraryId: `lib-${slug(name)}`,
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
