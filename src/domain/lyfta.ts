/**
 * Séances de Lyfta : lues par son API ou dans son fichier CSV, puis converties en séances de l'appli.
 * Les deux sources sont des entrées non fiables : tout est borné, une ligne illisible est ignorée, jamais d'exception.
 */
import { isVariant } from './one-side';
import { LIBRARY, findLibraryExercise, guessEquipment, guessMuscle } from './library';
import { nameKey, slug } from './names';
import { LONGEST } from './stopwatch';
import { localDay, parseCsv, stravaDate } from './strava';
import type { Equipment, Exercise, Session, SessionExercise, SetEntry, SetTag } from './types';
import { defaultSteps } from './weights';

export type Unit = 'kg' | 'lbs';
type SetType = 'normal' | 'warmup' | 'drop' | SetTag;
interface LyftaSet { weight: number | null; reps: number | null; repsMax: number | null; type: SetType; seconds: number | null; done: boolean }
export interface LyftaWorkout {
  id: string;
  title: string;
  start: Date;
  minutes: number | null;
  exercises: { name: string; sets: LyftaSet[] }[];
}

const WORKOUTS_MAX = 5000;
const EXERCISES_MAX = 60;
const SETS_MAX = 100;
const LBS = 0.45359237;

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const list = (x: unknown): Json[] => (Array.isArray(x) ? x.filter(isObject) : []);
// contrôles et marques de sens d'écriture : ni à l'écran, ni dans une sauvegarde
const clean = (x: unknown, max: number): string => (typeof x === 'string' || typeof x === 'number' ? String(x) : '').replace(/[\p{Cc}\p{Cf}]/gu, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim();
const number = (x: unknown): number | null => {
  const s = typeof x === 'number' ? String(x) : typeof x === 'string' ? x.trim().replace(',', '.') : '';
  const n = /^\d+(\.\d+)?$/.test(s) ? Number(s) : NaN;
  return Number.isFinite(n) && n > 0 ? n : null;
};

/** « 10 » ou « 8-10 » */
function readReps(x: unknown): Pick<LyftaSet, 'reps' | 'repsMax'> {
  const range = typeof x === 'string' ? /^\s*(\d+)\s*[-–]\s*(\d+)\s*$/.exec(x) : null;
  const a = number(range ? range[1] : x);
  const b = range ? number(range[2]) : null;
  const reps = a !== null && a <= 1000 ? Math.round(a) : null;
  return { reps, repsMax: reps !== null && b !== null && b > reps && b <= 1000 ? b : null };
}

/** « 01:06:25 », « 4:30 » ou un nombre de secondes. */
function readSeconds(x: unknown): number | null {
  const m = typeof x === 'string' ? /^\s*(?:(\d+):)?(\d{1,2}):(\d{2})\s*$/.exec(x) : null;
  const words = typeof x === 'string' ? /^\s*(?:(\d+)\s*h\w*)?\s*(?:(\d+)\s*m\w*)?\s*(?:(\d+)\s*s\w*)?\s*$/i.exec(x) : null;
  const parts = m ?? (words?.[0].trim() ? words : null);
  const s = parts ? Number(parts[1] ?? 0) * 3600 + Number(parts[2] ?? 0) * 60 + Number(parts[3] ?? 0) : number(x);
  return s !== null && s >= 1 && s <= 86_400 ? Math.round(s) : null;
}
const minutesOf = (s: number | null): number | null => (s !== null && s >= 60 && s <= 12 * 3600 ? Math.round(s / 60) : null);

const real = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0): Date | null => {
  const t = new Date(y, mo - 1, d, h, mi, s);
  return y >= 2000 && y <= 2100 && t.getMonth() === mo - 1 && t.getDate() === d && h < 24 && mi < 60 && s < 60 ? t : null;
};

/** Une date avec fuseau est un instant ; sans fuseau, c'est l'heure de la montre. */
function readDate(x: unknown, dayFirst = true): Date | null {
  const s = typeof x === 'string' ? x.trim().slice(0, 60) : '';
  const iso = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{1,2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?)?\s*(Z|[+-]\d{2}:?\d{2})?$/i.exec(s);
  if (iso) {
    const local = real(Number(iso[1]), Number(iso[2]), Number(iso[3]), Number(iso[4] ?? 12), Number(iso[5] ?? 0), Number(iso[6] ?? 0));
    if (!iso[7] || !local) return local;
    const t = new Date(s.replace(' ', 'T'));
    return Number.isNaN(t.getTime()) ? null : t;
  }
  const slashed = /^(\d{1,2})[/.](\d{1,2})[/.](\d{4})(?:,?\s+(\d{1,2}):(\d{2})(?::(\d{2}))?\s*([ap]m)?)?/i.exec(s);
  if (slashed) {
    const [a, b] = [Number(slashed[1]), Number(slashed[2])];
    const h = Number(slashed[4] ?? 12);
    const hour = slashed[7] ? (h % 12) + (/p/i.test(slashed[7]) ? 12 : 0) : h;
    return real(Number(slashed[3]), dayFirst ? b : a, dayFirst ? a : b, hour, Number(slashed[5] ?? 0), Number(slashed[6] ?? 0));
  }
  const u = stravaDate(s) ?? stravaDate(`${s}, 12:00:00`);
  return u && real(u.getUTCFullYear(), u.getUTCMonth() + 1, u.getUTCDate(), u.getUTCHours(), u.getUTCMinutes(), u.getUTCSeconds());
}

/** Les types de série de l'API, dans l'ordre de leurs numéros ; ceux du CSV sont écrits. */
const TYPES: readonly SetType[] = ['normal', 'warmup', 'unilateral', 'unilateral', 'max', 'drop', 'eccentric', 'normal', 'myo', 'normal', 'normal', 'normal'];
function readType(x: unknown): SetType {
  const s = clean(x, 30).toLowerCase();
  if (/^\d+$/.test(s)) return TYPES[Number(s)] ?? 'normal';
  if (/warm/.test(s) || s === 'w') return 'warmup';
  if (/drop/.test(s) || s === 'd') return 'drop';
  if (/fail/.test(s) || s === 'f') return 'max';
  if (/negative|eccentric/.test(s)) return 'eccentric';
  if (/myo/.test(s)) return 'myo';
  return /left|right/.test(s) ? 'unilateral' : 'normal';
}

const readWeight = (x: unknown): number | null => {
  const n = number(x);
  return n !== null && n <= 2500 ? n : null;
};

/** L'API donne les séries de la dernière à la première : leur numéro les remet dans l'ordre. */
function inOrder(sets: Json[]): Json[] {
  const ids = sets.map((s) => Number(/\d+$/.exec(clean(s.id, 40))?.[0] ?? NaN));
  if (ids.some(Number.isNaN)) return [...sets].reverse();
  return sets.map((s, i) => [s, ids[i]!] as const).sort((a, b) => a[1] - b[1]).map(([s]) => s);
}

/** Une séance n'est jamais faite que d'échauffements : tout marqué « échauffement », c'est tout normal. */
function settle(w: LyftaWorkout): LyftaWorkout {
  const all = w.exercises.flatMap((e) => e.sets);
  const plain = all.every((s) => s.type === 'warmup');
  const some = all.some((s) => s.done);
  return { ...w, exercises: w.exercises.map((e) => ({ ...e, sets: e.sets.filter((s) => s.done || !some).map((s) => (plain ? { ...s, type: 'normal' as const } : s)) })).filter((e) => e.sets.length > 0) };
}

/** Les pages de `/workouts`, et celles de `/workouts/summary` qui donnent les durées. */
export function readLyftaApi(pages: readonly unknown[], summaries: readonly unknown[] = []): LyftaWorkout[] {
  const seconds = new Map(summaries.flatMap((p) => list(isObject(p) ? p.workouts : null)).map((w) => [clean(w.id, 40), readSeconds(w.workout_duration)]));
  const out = new Map<string, LyftaWorkout>();
  for (const w of pages.flatMap((p) => list(isObject(p) ? p.workouts : null)).slice(0, WORKOUTS_MAX)) {
    const id = clean(w.id, 40);
    const start = readDate(w.workout_perform_date);
    if (!/^[\w-]+$/.test(id) || !start) continue;
    const exercises = list(w.exercises).slice(0, EXERCISES_MAX).flatMap((e) => {
      // « excercise_name » : la faute est dans l'API
      const name = clean(e.excercise_name ?? e.exercise_name, 100);
      const sets = inOrder(list(e.sets).slice(0, SETS_MAX)).map((s): LyftaSet => ({ weight: readWeight(s.weight), ...readReps(s.reps), type: readType(s.set_type_id), seconds: readSeconds(s.duration), done: ![false, 0, '0', 'false'].includes(s.is_completed as never) }));
      return name ? [{ name, sets }] : [];
    });
    out.set(id, settle({ id: `lyfta-${id}`, title: clean(w.title, 80) || 'Lyfta', start, minutes: minutesOf(seconds.get(id) ?? null), exercises }));
  }
  return [...out.values()].filter((w) => w.exercises.length > 0);
}

export const readLyftaUnit = (x: unknown): Unit | null => {
  const u = isObject(x) ? clean(x.weight_unit, 10).toLowerCase() : '';
  return /^(lb|pound)/.test(u) ? 'lbs' : /^k/.test(u) ? 'kg' : null;
};

/* --------------------------------------------------------------- CSV */

const COLUMNS = {
  title: ['workout name', 'workout title', 'title', 'workout', 'routine', 'name'],
  start: ['start time', 'workout start time', 'workout perform date', 'workout date', 'start date', 'date time', 'date', 'started at', 'start'],
  end: ['end time', 'workout end time', 'end date', 'ended at', 'end'],
  duration: ['workout duration', 'duration', 'workout length'],
  exercise: ['exercise name', 'exercise title', 'exercise', 'excercise name', 'excercise'],
  weight: ['weight', 'weight kg', 'weight kgs', 'weight lbs', 'weight lb', 'load'],
  unit: ['weight unit', 'unit', 'units'],
  reps: ['reps', 'repetitions', 'rep'],
  type: ['set type', 'type', 'set type id'],
  seconds: ['set duration', 'duration seconds', 'seconds', 'time'],
} as const;

const fnv = (s: string): string => {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 0x01000193);
  return (h >>> 0).toString(36);
};

export type CsvResult = { ok: true; workouts: LyftaWorkout[]; unit: Unit | null } | { ok: false; error: string };

/** Une ligne par série. Les titres des colonnes sont reconnus sous plusieurs noms, dans n'importe quel ordre. */
export function readLyftaCsv(text: string): CsvResult {
  const bad = { ok: false, error: 'No workout found in this file. In Lyfta, set the app to English, then export again.' } as const;
  const first = text.slice(0, 5000).split(/[\r\n]/, 1)[0]!;
  const sep = [',', ';', '\t'].sort((a, b) => first.split(b).length - first.split(a).length)[0]!;
  const [head, ...rows] = parseCsv(text, sep);
  const titles = (head ?? []).map(nameKey);
  const at = Object.fromEntries(Object.entries(COLUMNS).map(([k, names]) => [k, names.map((n) => titles.indexOf(n)).find((i) => i >= 0) ?? -1])) as Record<keyof typeof COLUMNS, number>;
  if (at.exercise < 0 || at.start < 0 || (at.reps < 0 && at.weight < 0)) return bad;
  const get = (row: string[], k: keyof typeof COLUMNS): string => (at[k] < 0 ? '' : (row[at[k]] ?? ''));
  // 07/15/2025 : un seul jour après le 12 dit dans quel sens lire tout le fichier
  const dayFirst = !rows.some((r) => Number(/^\s*\d{1,2}[/.](\d{1,2})[/.]\d{4}/.exec(get(r, 'start'))?.[1] ?? 0) > 12);
  const found = new Map<string, LyftaWorkout>();
  for (const row of rows) {
    const start = readDate(get(row, 'start'), dayFirst);
    const name = clean(get(row, 'exercise'), 100);
    if (!start || !name) continue;
    const title = clean(get(row, 'title'), 80) || 'Lyfta';
    const key = `${start.getTime()} ${title}`;
    let w = found.get(key);
    if (!w) {
      if (found.size >= WORKOUTS_MAX) break;
      const end = readDate(get(row, 'end'), dayFirst);
      const s = end ? Math.round((end.getTime() - start.getTime()) / 1000) : readSeconds(get(row, 'duration'));
      found.set(key, (w = { id: `lyfta-csv-${fnv(key)}`, title, start, minutes: minutesOf(s), exercises: [] }));
    }
    let e = w.exercises.at(-1);
    if (e?.name !== name) {
      if (w.exercises.length >= EXERCISES_MAX) continue;
      w.exercises.push((e = { name, sets: [] }));
    }
    if (e.sets.length < SETS_MAX) e.sets.push({ weight: readWeight(get(row, 'weight')), ...readReps(get(row, 'reps')), type: readType(get(row, 'type')), seconds: readSeconds(get(row, 'seconds')), done: true });
  }
  const workouts = [...found.values()].map(settle).filter((w) => w.exercises.length > 0);
  const unitText = `${titles[at.weight] ?? ''} ${rows.map((r) => get(r, 'unit')).find(Boolean) ?? ''}`.toLowerCase();
  return workouts.length ? { ok: true, workouts, unit: /lb|pound/.test(unitText) ? 'lbs' : /kg/.test(unitText) ? 'kg' : null } : bad;
}

/* --------------------------------------------------------------- noms d'exos */

const GEAR: Record<string, Equipment | ''> = { barbell: 'barbell', dumbbell: 'dumbbell', cable: 'cable', machine: 'machine', smith: 'smith', ez: 'ez_bar', bodyweight: 'bodyweight', weighted: 'bodyweight', kettlebell: '', band: '', resistance: '' };
/** Noms courants ailleurs, trop différents des nôtres pour être devinés. */
const COMMON: Record<string, string> = {
  'Straight bar pushdown': 'Cable pushdown,Cable triceps pushdown', 'Rope pushdown': 'Triceps rope pushdown,Cable pushdown with rope attachment,Cable rope pushdown,Triceps pushdown rope', 'V-bar pushdown': 'Cable triceps pushdown v bar,Cable pushdown v bar,Triceps pushdown v bar',
  'Squat': 'Barbell full squat,Back squat,Barbell back squat,High bar squat,Low bar squat', 'Leg press': 'Sled 45 leg press,Sled 45 degrees leg press,45 degree leg press,Leg press machine', 'Hack squat': 'Sled hack squat,Hack squat machine',
  'Butterfly': 'Lever seated fly,Lever pec deck fly,Pec deck fly,Chest fly machine,Machine fly,Butterfly pec deck', 'Rear delt machine': 'Lever seated reverse fly,Reverse fly machine,Rear delt reverse fly machine,Reverse pec deck',
  'Dumbbell row': 'Dumbbell one arm row,Dumbbell one arm bent over row,One arm dumbbell row,Single arm dumbbell row,Dumbbell bent over row,Bent over row dumbbell', 'Dips': 'Chest dip,Triceps dip,Parallel bar dip,Dip,Weighted dip',
  'Incline dumbbell press': 'Dumbbell incline bench press,Incline dumbbell bench press,Incline bench press dumbbell', 'Decline dumbbell press': 'Dumbbell decline bench press,Decline bench press dumbbell',
  'Skull crusher': 'Barbell lying triceps extension skull crusher,Barbell lying triceps extension,Ez barbell lying triceps extension,Skullcrusher barbell,Skullcrusher', 'Dumbbell skull crusher': 'Dumbbell lying triceps extension,Skullcrusher dumbbell',
  'Cable overhead triceps extension': 'Cable overhead triceps extension rope attachment,Cable rope overhead triceps extension,Overhead triceps extension cable,Triceps extension cable', 'Dumbbell overhead triceps extension': 'Dumbbell seated triceps extension,Dumbbell standing triceps extension,Triceps extension dumbbell',
  'Cable crunch': 'Cable kneeling crunch,Kneeling cable crunch', 'Preacher curl': 'Barbell preacher curl,Ez barbell preacher curl,Preacher curl barbell', 'Shoulder press machine': 'Lever shoulder press,Lever seated shoulder press,Seated shoulder press machine', 'Overhead press': 'Military press,Barbell standing military press,Barbell shoulder press',
  'Hip thrust': 'Hip thrust machine,Lever hip thrust', 'Lower back extension': 'Lever back extension,Back extension machine', 'Machine row': 'Lever seated row,Seated row machine', 'Walking lunge': 'Dumbbell walking lunge', 'Ab crunch machine': 'Lever seated crunch,Crunch machine', 'Close grip bench press': 'Barbell close grip bench press',
};
const COMMON_ID = new Map(Object.entries(COMMON).flatMap(([ours, theirs]) => theirs.split(',').map((n) => [nameKey(n), findLibraryExercise(ours)?.id ?? ''] as const)));
export const COMMON_TARGETS: readonly string[] = [...COMMON_ID.values()];

/** Précisions que Lyfta ajoute et que nos noms sous-entendent. */
const EXTRA = new Set(['seated', 'standing', 'biceps', 'bicep', 'alternate', 'alternating']);
const SMALL = new Set(['the', 'a', 'on', 'with', 'and', 'male', 'female', 'bar']);

function words(name: string): { key: string; short: string; gear: string[] } {
  const said = ` ${nameKey(name)} `
    .replace(/ (lever|leverage|sled) /g, ' machine ').replace(/ smith machine /g, ' smith ').replace(/ ez (bar|barbell) /g, ' ez ')
    .replace(/ body weight /g, ' bodyweight ').replace(/ one (arm|leg) /g, ' single $1 ').replace(/ (push|pull|chin|step|sit) ups? /g, ' $1up ')
    .replace(/ (pull|push) downs? /g, ' $1down ').replace(/ flye?s? /g, ' fly ').replace(/ dumb?bells? /g, ' dumbbell ')
    .trim().split(/\s+/).map((w) => (w.length > 4 && !w.endsWith('ss') ? w.replace(/s$/, '') : w));
  const gear = [...new Set(said.filter((w) => w in GEAR))];
  const rest = [...new Set(said.filter((w) => !(w in GEAR) && !SMALL.has(w)))].sort();
  return { key: rest.join(' '), short: rest.filter((w) => !EXTRA.has(w)).join(' '), gear };
}

const LIBRARY_BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));

/** L'exo de l'appli derrière chaque nom de Lyfta ; null quand on n'en est pas sûr. */
export function matchNames(names: readonly string[], exercises: readonly Exercise[]): Map<string, string | null> {
  const known = new Map(exercises.map((e) => [e.id, e]));
  const exact = new Map(exercises.flatMap((e) => [...e.aliases, e.name].map((n) => [nameKey(n), e.id] as const)));
  const all = exercises.flatMap((e) => [...new Set([e.name, ...e.aliases, ...((isVariant(e.id) ? null : LIBRARY_BY_ID.get(e.libraryId ?? ''))?.aliases ?? [])])].map((n) => ({ e, ...words(n) })));
  const find = (name: string): string | null => {
    const plain = nameKey(name).replace(/ (fe)?male$/, '');
    const lib = findLibraryExercise(name)?.id ?? COMMON_ID.get(plain);
    const same = exact.get(nameKey(name)) ?? (lib && known.has(lib) ? lib : undefined);
    if (same) return same;
    const n = words(name);
    // le matériel dit par Lyfta doit être celui de l'exo
    const fits = (c: (typeof all)[number]): boolean => n.gear.every((g) => c.gear.includes(g) || (GEAR[g] !== '' && GEAR[g] === c.e.equipment)) && (n.gear.length > 0 || c.gear.length === 0);
    for (const key of [n.key, n.short]) {
      if (!key) continue;
      const ids = new Set(all.filter((c) => c.key === key && fits(c)).map((c) => c.e.id));
      if (ids.size === 1) return [...ids][0]!;
      if (ids.size > 1) return null;
    }
    return null;
  };
  return new Map([...new Set(names)].map((n) => [n, find(n)]));
}

/** Un exo de Lyfta que l'appli n'a pas. */
export function newLyftaExercise(name: string): Exercise {
  const equipment = guessEquipment(name.replace(/\blever\b/gi, 'machine'));
  return {
    id: `lyfta-ex-${(nameKey(name) ? slug(name).slice(0, 60) : 'x')}-${fnv(name.toLowerCase())}`, name, aliases: [], muscle: guessMuscle(name), secondary: [], equipment,
    bodyweight: equipment === 'bodyweight', weightSteps: defaultSteps(equipment), defaultSetup: null, libraryId: null, custom: true, goalKg: null, description: null, imageId: null,
  };
}

/* --------------------------------------------------------------- séances */

/** Déjà là, par l'API ou par le fichier : même jour, même titre. */
export function isKnown(w: LyftaWorkout, sessions: readonly Session[]): boolean {
  return sessions.some((s) => s.id === w.id || (s.id.startsWith('lyfta-') && s.date === localDay(w.start) && s.title === w.title));
}

function toSet(s: LyftaSet, first: boolean, unit: Unit): SetEntry | null {
  const kg = s.weight === null ? null : Math.round(s.weight * (unit === 'lbs' ? LBS : 1) * 10) / 10;
  const weight = kg !== null && kg > 0 && kg <= 1000 ? kg : null;
  if (weight === null && s.reps === null && s.seconds === null) return null;
  const timed = s.reps === null && s.seconds !== null;
  return {
    kind: s.type === 'warmup' ? 'warmup' : 'work', weight, reps: s.reps, repsMax: s.repsMax, approx: false, drop: s.type === 'drop' && !first,
    tags: s.type === 'normal' || s.type === 'warmup' || s.type === 'drop' ? [] : [s.type],
    note: timed ? `${Math.floor(s.seconds! / 60)}:${String(s.seconds! % 60).padStart(2, '0')}` : null,
    ...(timed && s.seconds! <= LONGEST && { seconds: s.seconds! }),
  };
}

export interface LyftaPlan { exercises: Exercise[]; sessions: Session[] }

/**
 * Ce qu'il faut enregistrer. `choices` : l'exo de chaque nom, null pour en créer un.
 * Un nom rattaché à un exo devient un de ses autres noms : il est reconnu tout seul la fois d'après.
 */
export function planLyfta(workouts: readonly LyftaWorkout[], choices: ReadonlyMap<string, string | null>, exercises: readonly Exercise[], o: { unit: Unit; gym: string }): LyftaPlan {
  const known = new Map(exercises.map((e) => [e.id, e]));
  const save = new Map<string, Exercise>();
  const idOf = (name: string): string => {
    const id = choices.get(name) ?? null;
    const ex = id === null ? undefined : (save.get(id) ?? known.get(id));
    if (!ex) {
      const made = newLyftaExercise(name);
      if (!save.has(made.id)) save.set(made.id, known.get(made.id) ?? made);
      return made.id;
    }
    if (![ex.name, ...ex.aliases].some((n) => nameKey(n) === nameKey(name)) && ex.aliases.length < 50) save.set(ex.id, { ...ex, aliases: [...ex.aliases, name] });
    return ex.id;
  };
  const sessions = workouts.flatMap((w): Session[] => {
    const rows = new Map<string, SessionExercise>();
    for (const e of w.exercises) {
      const sets = e.sets.reduce<SetEntry[]>((out, s) => { const x = toSet(s, out.length === 0, o.unit); return x ? [...out, x] : out; }, []);
      if (sets.length === 0) continue;
      const id = idOf(e.name);
      const row = rows.get(id);
      if (row) row.sets = [...row.sets, ...sets].slice(0, SETS_MAX);
      else rows.set(id, { exerciseId: id, setup: null, sets, notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null });
    }
    if (rows.size === 0) return [];
    const at = w.start.toISOString();
    return [{
      id: w.id, title: w.title, date: localDay(w.start), playlistId: null, source: 'app', importIndex: null, exercises: [...rows.values()], notes: [], nextTime: null,
      // sans durée, l'heure de départ ferait croire à une séance de 0 minute
      startedAt: w.minutes === null ? null : at, endedAt: new Date(w.start.getTime() + (w.minutes ?? 0) * 60_000).toISOString(), gym: o.gym,
    }];
  });
  return { exercises: [...save.values()], sessions };
}
