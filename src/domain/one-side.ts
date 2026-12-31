/**
 * Un bras ou une jambe à la fois. Quand la bibliothèque a déjà l'exo d'un seul côté, on y va ; sinon une variante est
 * créée à partir de l'exo : même figure, mêmes plaques, mais son historique, son objectif et sa courbe à elle.
 * Fonctions pures.
 */
import { LIBRARY, findLibraryExercise } from './library';
import { nameKey } from './names';
import type { Exercise, Muscle } from './types';

export type Limb = 'arm' | 'leg';

/** Les deux côtés → l'exo d'un seul côté que la bibliothèque connaît, avec sa propre figure. */
const PAIRS: Readonly<Record<string, string>> = {
  'Cable fly': 'Single arm cable fly',
  'Lat pulldown': 'Single arm lat pulldown',
  'Seated row': 'Single arm cable row',
  'High row machine': 'Single arm high row machine',
  'Machine row': 'Single arm row machine',
  'Straight bar pushdown': 'Single arm cable pushdown',
  'Cable overhead triceps extension': 'Single arm overhead cable extension',
  'Dumbbell shoulder press': 'Single arm dumbbell shoulder press',
  'Leg press': 'Single leg press',
  'Leg extension': 'Single leg extension',
  'Seated leg curl': 'Single leg curl',
  'Dumbbell stiff leg deadlift': 'Single leg Romanian deadlift',
};

/** Ceux dont la figure travaille des deux côtés et qui se font aussi d'un seul ; « = » donne le nom quand « Single arm … » sonnerait mal. */
const MADE = new Map(`Dumbbell bench press|Incline dumbbell press|Decline dumbbell press|Neutral grip dumbbell press|Chest press machine|Incline chest press machine|Decline chest press machine|Lying chest press machine|Butterfly|Bench cable fly|Low to high cable fly|Cable crossover|Incline cable press|Dumbbell fly|Incline dumbbell fly
Wide grip lat pulldown|Neutral grip lat pulldown|Straight arm pulldown=Single arm straight pulldown|Reverse grip seated row|Wide grip seated row|Dumbbell row|Iso lateral low row|Chest supported row|Chest supported dumbbell row|Lat pulldown machine|Lat pullover machine|Rope pullover
Shoulder press machine|Plate loaded shoulder press|Arnold press|Standing dumbbell shoulder press|Dumbbell push press|Front raise|Lateral raise|Seated lateral raise|Lateral raise machine|Rear delt machine|Bent-over reverse fly|Seated rear delt fly|Face pull|Cable upright row|Cable shrug|Dumbbell shrug
Dumbbell curl|Incline dumbbell curl|Seated dumbbell curl|Hammer curl|Incline hammer curl|Cable curl|Rope hammer curl|Machine preacher curl|Dumbbell preacher curl|Hammer preacher curl|Zottman curl|Spider curl
Rope pushdown|V-bar pushdown|Reverse grip pushdown|Triceps kickback|Dumbbell skull crusher|Dumbbell overhead triceps extension|Triceps extension machine|Reverse cable curl|Dumbbell wrist curl|Reverse wrist curl
Hack squat|Horizontal leg press=Single leg horizontal press|Pendulum squat|Lying leg curl=Single leg lying curl|Hip thrust|Hip adduction|Hip abduction|Standing calf raise|Seated calf raise|Leg press calf raise=Single leg press calf raise`
  .split(/[|\n]/).map((row) => row.split('=') as [string, string?]).map(([from, name]) => [from, name] as const));

const LIMB: Partial<Record<Muscle, Limb>> = {
  chest: 'arm', lats: 'arm', upper_back: 'arm', traps: 'arm', front_delts: 'arm', side_delts: 'arm', rear_delts: 'arm', biceps: 'arm', triceps: 'arm', forearms: 'arm',
  quads: 'leg', hamstrings: 'leg', glutes: 'leg', adductors: 'leg', abductors: 'leg', calves: 'leg',
};
const BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));
const id = (name: string): string => findLibraryExercise(name)?.id ?? '';
const ONE = new Map(Object.entries(PAIRS).map(([two, one]) => [id(two), id(one)]));
const TWO = new Map([...ONE].map(([two, one]) => [one, two]));

const PREFIX = 'one-';
/** Une variante créée ici : elle a la figure de l'exo à deux côtés, mais ni ses barèmes ni ses autres noms. */
export const isVariant = (exerciseId: string): boolean => exerciseId.startsWith(PREFIX);

export interface OtherSide { /** Ce qu'on obtient : un seul côté, ou de nouveau les deux. */ one: boolean; limb: Limb; exercise: Exercise; /** Pas encore dans le dictionnaire : à enregistrer avant de s'en servir. */ isNew: boolean }

const madeName = (e: Exercise, limb: Limb): string | null => {
  const lib = BY_ID.get(e.id);
  if (lib) return MADE.has(lib.name) ? (MADE.get(lib.name) ?? `Single ${limb} ${lib.name[0]!.toLowerCase()}${lib.name.slice(1)}`) : null;
  // un exo ajouté à la main : tout ce qui se tient d'une main ou se pousse d'un pied
  const fits = e.custom && (e.equipment === 'cable' || e.equipment === 'machine' || e.equipment === 'dumbbell');
  return fits && !/\b(single|one|unilateral\w*|1)\b/.test(nameKey(e.name)) ? `Single ${limb} ${e.name[0]!.toLowerCase()}${e.name.slice(1)}`.slice(0, 80) : null;
};

/** L'autre façon de faire cet exo, ou null s'il n'en a pas. */
export function otherSide(e: Exercise, all: readonly Exercise[]): OtherSide | null {
  const limb = e.muscle && LIMB[e.muscle];
  if (!limb) return null;
  const find = (x: string | undefined): Exercise | undefined => all.find((o) => o.id === x);
  const two = find(isVariant(e.id) ? e.id.slice(PREFIX.length) : TWO.get(e.id));
  if (two) return { one: false, limb, exercise: two, isNew: false };
  if (isVariant(e.id)) return null;
  const one = find(ONE.get(e.id)) ?? find(PREFIX + e.id);
  if (one) return { one: true, limb, exercise: one, isNew: false };
  const name = madeName(e, limb);
  if (name === null) return null;
  // un exo du même nom, créé à la main, est déjà cette variante
  const same = all.find((o) => nameKey(o.name) === nameKey(name));
  if (same) return { one: true, limb, exercise: same, isNew: false };
  const { gymGoals: _, ...base } = e;
  return { one: true, limb, isNew: true, exercise: { ...base, id: PREFIX + e.id, name, aliases: [`Unilateral ${e.name}`.slice(0, 80)], custom: true, goalKg: null } };
}
