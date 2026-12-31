/**
 * Construction d'une séance à partir d'une playlist.
 * La playlist est un GABARIT fixe : la séance en est une copie modulable
 * (choix d'une alternative « OU », ajout/retrait d'exos, de séries, dégressives, superset)
 * et la playlist n'est jamais modifiée. Toutes les fonctions sont pures et immuables.
 */
import { shiftTimer } from './stopwatch';
import type { Exercise, Playlist, Session, SessionExercise, SetEntry, SetKind, SetTag } from './types';

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
type SessionResult = Result<{ session: Session }>;

const MAX_NOTE = 500;
const MAX_WEIGHT = 1000;
const MAX_REPS = 1000;
const MAX_EXERCISES = 60;
const MAX_SETS = 50;

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const done = (session: Session): { ok: true; session: Session } => ({ ok: true, session });

/* ---------------------------------------------------------------- démarrage */

export interface StartInput {
  playlist: Playlist;
  exercises: readonly Exercise[];
  /** Séances passées (pour reprendre le dernier réglage de chaque exo). */
  history: readonly Session[];
  date: string;
  id: string;
  /** Heure de départ ; null pour une séance ajoutée après coup. */
  now: string | null;
  /** Alternative choisie par créneau : { slotId: exerciseId }. */
  choices?: Record<string, string>;
  /** Salle où l'on s'entraîne. */
  gym?: string;
}

/** Dernier réglage (hauteur de poulie, siège…) utilisé pour cet exo. */
function lastSetup(history: readonly Session[], exerciseId: string): string | null {
  let best: { key: string; setup: string } | null = null;
  for (const s of history) {
    for (const e of s.exercises) {
      if (e.exerciseId !== exerciseId || !e.setup) continue;
      const key = `${s.date ?? ''}|${String(s.importIndex ?? 0).padStart(8, '0')}|${s.id}`;
      if (!best || key > best.key) best = { key, setup: e.setup };
    }
  }
  return best?.setup ?? null;
}

const blank = (o: Partial<SessionExercise> & Pick<SessionExercise, 'exerciseId'>): SessionExercise => ({
  setup: null,
  sets: [],
  notes: [],
  supersetWithPrevious: false,
  alternativeOfPrevious: false,
  slotId: null,
  options: [],
  nextTime: null,
  ...o,
});

export function startSession(input: StartInput): Session {
  const known = new Set(input.exercises.map((e) => e.id));
  const byId = new Map(input.exercises.map((e) => [e.id, e]));
  const out: SessionExercise[] = [];
  for (const slot of input.playlist.slots) {
    const ids = slot.exerciseIds.filter((id) => known.has(id));
    if (ids.length === 0) continue;
    const wanted = input.choices?.[slot.id];
    const main = wanted && ids.includes(wanted) ? wanted : ids[0]!;
    out.push(
      blank({
        exerciseId: main,
        setup: lastSetup(input.history, main) ?? byId.get(main)?.defaultSetup ?? null,
        // le premier exo ne peut pas être en superset avec « le précédent »
        supersetWithPrevious: out.length > 0 && slot.supersetWithPrevious,
        slotId: slot.id,
        options: ids.filter((id) => id !== main),
      }),
    );
  }
  return {
    id: input.id,
    title: input.playlist.name,
    date: input.date,
    playlistId: input.playlist.id,
    source: 'app',
    importIndex: null,
    exercises: out,
    notes: [],
    nextTime: null,
    // séance ajoutée après coup : l'heure n'est pas connue, donc pas de durée
    startedAt: input.now,
    endedAt: null,
    ...(input.gym && { gym: input.gym }),
  };
}

/* ------------------------------------------------------------- exercices */

const inRange = (s: Session, i: number): boolean => Number.isInteger(i) && i >= 0 && i < s.exercises.length;

function replaceAt(s: Session, i: number, ex: SessionExercise): Session {
  return { ...s, exercises: s.exercises.map((e, k) => (k === i ? ex : e)) };
}

/** Bascule un exo sur une autre alternative de son créneau (« OU »), tant qu'aucune série n'est faite. */
export function swapExercise(s: Session, index: number, to: string): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (!cur.options.includes(to)) return fail("This exercise is not one of the listed alternatives.");
  if (cur.sets.length > 0) return fail('Cannot switch: sets are already logged for this exercise.');
  const options = [cur.exerciseId, ...cur.options.filter((id) => id !== to)];
  return done(replaceAt(s, index, { ...cur, exerciseId: to, options, setup: null }));
}

/**
 * Machine prise : `to` prend la place de l'exo, qui devient une alternative (on peut revenir en arrière).
 * Si des séries sont déjà notées, elles restent : `to` vient juste après, et on passe dessus.
 */
export function replaceExercise(s: Session, index: number, to: string, setup: string | null = null): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (!to || to === cur.exerciseId) return fail('Unknown exercise.');
  if (s.exercises.some((e) => e.exerciseId === to)) return fail('This exercise is already in the workout.');
  const options = cur.options.filter((id) => id !== to);
  if (cur.sets.every(isBlankSet)) return done(replaceAt(s, index, { ...cur, exerciseId: to, options: [cur.exerciseId, ...options], setup, sets: [] }));
  if (s.exercises.length >= MAX_EXERCISES) return fail('Too many exercises in this workout.');
  const kept = replaceAt(s, index, { ...cur, options });
  return done({ ...kept, exercises: [...kept.exercises.slice(0, index + 1), blank({ exerciseId: to, setup, supersetWithPrevious: false }), ...kept.exercises.slice(index + 1)], position: index + 1 });
}

/** Alternative proposée par défaut pour cet exo (la première des options « OU »). */
export function defaultReplacement(e: Pick<SessionExercise, 'options'>): string | null {
  return e.options[0] ?? null;
}

/** Bascule sur l'alternative par défaut. */
export function swapToDefault(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const to = defaultReplacement(s.exercises[index]!);
  if (to === null) return fail('No alternative defined for this exercise.');
  return swapExercise(s, index, to);
}

export interface AddExerciseOptions {
  at?: number;
  setup?: string | null;
  supersetWithPrevious?: boolean;
}

/** Ajoute un exo en plus de la playlist (sans modifier le gabarit). */
export function addExercise(s: Session, exerciseId: string, opts: AddExerciseOptions = {}): SessionResult {
  if (!exerciseId) return fail('Unknown exercise.');
  if (s.exercises.length >= MAX_EXERCISES) return fail('Too many exercises in this workout.');
  if (s.exercises.some((e) => e.exerciseId === exerciseId || e.options.includes(exerciseId))) {
    return fail('This exercise is already in the workout.');
  }
  const at = opts.at ?? s.exercises.length;
  if (!Number.isInteger(at) || at < 0 || at > s.exercises.length) return fail('Invalid position.');
  const ex = blank({
    exerciseId,
    setup: opts.setup ?? null,
    supersetWithPrevious: at > 0 && !!opts.supersetWithPrevious,
  });
  const exercises = [...s.exercises.slice(0, at), ex, ...s.exercises.slice(at)];
  return done({ ...s, exercises });
}

export function removeExercise(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const exercises = s.exercises.filter((_, i) => i !== index);
  // si le premier exo change, il ne peut plus être lié à un précédent
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  // on reste sur le même exo quand un exo placé avant est retiré
  const at = currentExercise(s);
  const position = Math.max(0, Math.min(index < at ? at - 1 : at, exercises.length - 1));
  return done({ ...s, exercises, position });
}

const isBlankSet = (x: SetEntry): boolean => x.weight === null && x.reps === null;

/** Exo où l'utilisateur en était : le dernier affiché, sinon le dernier avec une série remplie, sinon le premier. */
export function currentExercise(s: Pick<Session, 'exercises' | 'position'>): number {
  const last = Math.max(0, s.exercises.length - 1);
  if (s.position !== undefined) return Math.min(s.position, last);
  for (let i = last; i > 0; i--) if (s.exercises[i]?.sets.some((x) => !isBlankSet(x))) return i;
  return 0;
}

/** Retient l'exo affiché, pour que « Resume workout » y revienne. */
export function goToExercise(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  return done({ ...s, position: index });
}

export function moveExercise(s: Session, from: number, to: number): SessionResult {
  if (!inRange(s, from) || !inRange(s, to)) return fail('Invalid position.');
  const exercises = [...s.exercises];
  const [item] = exercises.splice(from, 1);
  exercises.splice(to, 0, item!);
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  // on reste sur l'exo affiché, où qu'il soit passé
  const at = currentExercise(s);
  const position = at === from ? to : at + (from < at ? -1 : 0) + (to <= at - (from < at ? 1 : 0) ? 1 : 0);
  return done({ ...s, exercises, position });
}

export function toggleSuperset(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  if (index === 0) return fail('The first exercise cannot be a superset with the previous one.');
  const cur = s.exercises[index]!;
  return done(replaceAt(s, index, { ...cur, supersetWithPrevious: !cur.supersetWithPrevious }));
}

export function setExerciseSetup(s: Session, index: number, setup: string | null): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const t = setup?.trim() ?? '';
  if (t.length > 80) return fail('Setting too long.');
  return done(replaceAt(s, index, { ...s.exercises[index]!, setup: t || null }));
}

/* ----------------------------------------------------------------- séries */

export interface SetInput {
  kind?: SetKind;
  weight?: number | null;
  reps?: number | null;
  repsMax?: number | null;
  approx?: boolean;
  tags?: SetTag[];
  note?: string | null;
}

function checkSet(i: SetInput): string | null {
  if (i.weight !== undefined && i.weight !== null && !(Number.isFinite(i.weight) && i.weight >= 0 && i.weight <= MAX_WEIGHT)) {
    return `Invalid weight (0 to ${MAX_WEIGHT} kg).`;
  }
  for (const r of [i.reps, i.repsMax]) {
    if (r !== undefined && r !== null && !(Number.isInteger(r) && r >= 0 && r <= MAX_REPS)) {
      return `Invalid reps (whole number from 0 to ${MAX_REPS}).`;
    }
  }
  if (i.note != null && i.note.length > 200) return 'Set note too long.';
  return null;
}

const toSet = (i: SetInput, drop: boolean): SetEntry => ({
  kind: i.kind ?? 'work',
  weight: i.weight ?? null,
  reps: i.reps ?? null,
  repsMax: i.repsMax ?? null,
  approx: i.approx ?? false,
  drop,
  tags: [...(i.tags ?? [])],
  note: i.note?.trim() || null,
});

export function addSet(s: Session, index: number, input: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const bad = checkSet(input);
  if (bad) return fail(bad);
  const cur = s.exercises[index]!;
  if (cur.sets.length >= MAX_SETS) return fail('Too many sets for this exercise.');
  return done(replaceAt(s, index, { ...cur, sets: [...cur.sets, toSet(input, false)] }));
}

/** Ajoute une série dégressive : enchaînée sans repos à la dernière série de travail. */
export function addDropSet(s: Session, index: number, input: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const bad = checkSet(input);
  if (bad) return fail(bad);
  const cur = s.exercises[index]!;
  if (!cur.sets.some((x) => x.kind === 'work')) {
    return fail('A drop set follows a work set: add a work set first.');
  }
  if (cur.sets.length >= MAX_SETS) return fail('Too many sets for this exercise.');
  return done(replaceAt(s, index, { ...cur, sets: [...cur.sets, toSet({ ...input, kind: 'work' }, true)] }));
}

export type SetType = 'warmup' | 'work' | 'drop' | 'eccentric';

const BLANK: SetInput = { weight: null, reps: null };

/**
 * Ajoute une série VIDE d'un type donné : warm-up, dégressive, excentrique ou série de travail.
 * Aucune valeur n'est proposée : l'utilisateur remplit les cases. Un warm-up s'insère avant
 * la première série de travail ; une dégressive suit une série de travail.
 */
export function addTypedSet(s: Session, index: number, type: SetType): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  if (type === 'drop') return addDropSet(s, index, BLANK);
  if (type === 'eccentric') return addSet(s, index, { ...BLANK, tags: ['eccentric'] });
  const added = addSet(s, index, { ...BLANK, kind: type === 'warmup' ? 'warmup' : 'work' });
  if (!added.ok || type !== 'warmup') return added;
  const sets = added.session.exercises[index]!.sets;
  const warm = sets[sets.length - 1]!;
  const rest = sets.slice(0, -1);
  const firstWork = rest.findIndex((x) => x.kind === 'work');
  const at = firstWork < 0 ? rest.length : firstWork;
  return done(replaceAt(shiftTimer(added.session, index, at, 1), index, { ...added.session.exercises[index]!, sets: [...rest.slice(0, at), warm, ...rest.slice(at)] }));
}

export function updateSet(s: Session, index: number, setIndex: number, patch: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (!Number.isInteger(setIndex) || setIndex < 0 || setIndex >= cur.sets.length) return fail('Set not found.');
  const bad = checkSet(patch);
  if (bad) return fail(bad);
  const old = cur.sets[setIndex]!;
  const next: SetEntry = {
    ...old,
    ...(patch.kind !== undefined && { kind: patch.kind }),
    ...(patch.weight !== undefined && { weight: patch.weight }),
    ...(patch.reps !== undefined && { reps: patch.reps }),
    ...(patch.repsMax !== undefined && { repsMax: patch.repsMax }),
    ...(patch.approx !== undefined && { approx: patch.approx }),
    ...(patch.tags !== undefined && { tags: [...patch.tags] }),
    ...(patch.note !== undefined && { note: patch.note?.trim() || null }),
  };
  return done(replaceAt(s, index, { ...cur, sets: cur.sets.map((x, k) => (k === setIndex ? next : x)) }));
}

export function removeSet(s: Session, index: number, setIndex: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (!Number.isInteger(setIndex) || setIndex < 0 || setIndex >= cur.sets.length) return fail('Set not found.');
  return done(replaceAt(shiftTimer(s, index, setIndex, -1), index, { ...cur, sets: cur.sets.filter((_, k) => k !== setIndex) }));
}

/* ------------------------------------------------------------------ notes */

function cleanNote(text: string): Result<{ text: string }> {
  const t = text.trim();
  if (t.length === 0) return fail('The note is empty.');
  if (t.length > MAX_NOTE) return fail(`Note too long (${MAX_NOTE} characters maximum).`);
  return { ok: true, text: t };
}

export function addNote(s: Session, text: string): SessionResult {
  const n = cleanNote(text);
  if (!n.ok) return n;
  if (s.notes.length >= 50) return fail('Too many notes.');
  return done({ ...s, notes: [...s.notes, n.text] });
}

/** Note à revoir au début de la prochaine séance de cette playlist. Vide = effacer. */
export function setSessionNextTime(s: Session, text: string): SessionResult {
  if (text.trim() === '') return done({ ...s, nextTime: null });
  const n = cleanNote(text);
  return n.ok ? done({ ...s, nextTime: n.text }) : n;
}

export function setExerciseNextTime(s: Session, index: number, text: string): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (text.trim() === '') return done(replaceAt(s, index, { ...cur, nextTime: null }));
  const n = cleanNote(text);
  return n.ok ? done(replaceAt(s, index, { ...cur, nextTime: n.text })) : n;
}

const chrono = (a: Session, b: Session): number =>
  (a.date ?? '').localeCompare(b.date ?? '') ||
  (a.startedAt ?? '').localeCompare(b.startedAt ?? '') ||
  (a.importIndex ?? 0) - (b.importIndex ?? 0) ||
  a.id.localeCompare(b.id);

/**
 * Notes à reprendre au début d'une séance : celle de la dernière séance de la playlist,
 * et pour chaque exo la note du dernier passage (quelle que soit la playlist).
 */
export function carryOverNotes(
  history: readonly Session[],
  playlistId: string,
  exerciseIds: readonly string[],
): { session: string | null; exercises: Record<string, string> } {
  const sorted = [...history].sort(chrono);
  let session: string | null = null;
  for (const s of sorted) if (s.playlistId === playlistId && s.nextTime) session = s.nextTime;
  const wanted = new Set(exerciseIds);
  const exercises: Record<string, string> = {};
  for (const s of sorted) {
    for (const e of s.exercises) {
      if (!wanted.has(e.exerciseId)) continue;
      // un passage plus récent remplace le précédent, même s'il n'a pas de note (la note est « consommée »)
      if (e.nextTime) exercises[e.exerciseId] = e.nextTime;
      else delete exercises[e.exerciseId];
    }
  }
  return { session, exercises };
}

/* ------------------------------------------------------------------ fin */

/** Termine la séance : retire les exos sans série et fixe l'heure de fin. */
export function finishSession(s: Session, now: string): SessionResult {
  // les séries restées vides (ni charge ni reps) sont retirées, puis les exos sans série
  const exercises = s.exercises.map((e) => ({ ...e, sets: e.sets.filter((x) => !isBlankSet(x)) })).filter((e) => e.sets.length > 0);
  if (exercises.length === 0) return fail('Add at least one set before finishing the workout.');
  if (s.startedAt !== null && now < s.startedAt) return fail("The end time is before the start of the workout.");
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  const { position: _position, timer: _timer, ...rest } = s;
  return done({ ...rest, exercises, endedAt: now });
}

/* ---------------------------------------------------- corriger une séance finie */

/** Où glisser un exo de plus : juste après celui qu'on fait, sans couper un superset. */
export function afterCurrent(s: Session): number {
  if (s.exercises.length === 0) return 0;
  let at = currentExercise(s) + 1;
  while (s.exercises[at]?.supersetWithPrevious) at++;
  return at;
}

/** Ce n'était pas le bon exo : les séries notées passent sur `to`. */
export function correctExercise(s: Session, index: number, to: string, setup: string | null = null): SessionResult {
  if (!inRange(s, index)) return fail('Exercise not found.');
  const cur = s.exercises[index]!;
  if (!to || to === cur.exerciseId) return fail('Unknown exercise.');
  if (s.exercises.some((e) => e.exerciseId === to)) return fail('This exercise is already in the workout.');
  return done(replaceAt(s, index, { ...cur, exerciseId: to, setup, options: cur.options.filter((id) => id !== to) }));
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;

/** Change le jour d'une séance ; ses heures suivent, la durée ne bouge pas. */
export function moveSessionTo(s: Session, date: string, today: string): SessionResult {
  if (!DAY.test(date) || date > today || !Number.isFinite(Date.parse(date))) return fail('Enter a real date.');
  if (s.date === null) return fail('Enter a real date.');
  const shift = Date.parse(date) - Date.parse(s.date);
  const later = (x: string): string => new Date(Date.parse(x) + shift).toISOString();
  return done({ ...s, date, ...(s.startedAt !== null && s.endedAt !== null && { startedAt: later(s.startedAt), endedAt: later(s.endedAt) }) });
}

/** Les séries sans chiffres d'une séance. */
export const blankSets = (s: Session): Set<SetEntry> => new Set(s.exercises.flatMap((e) => e.sets.filter(isBlankSet)));

/**
 * Ce qu'on enregistre d'une séance finie en train d'être corrigée : les cases encore vides n'y entrent pas.
 * `keep` : les séries sans chiffres d'un carnet importé (« drop set » noté seul), déjà là à l'ouverture.
 * `saved` est la version du moment : ce qui a pu y changer entre-temps (les amis présents) est gardé.
 */
export function editedSession(saved: Session, draft: Session, now: string, keep: ReadonlySet<SetEntry> = new Set()): SessionResult {
  // un carnet importé a parfois un exo sans série chiffrée : ce qui y est écrit reste
  const empty = new Set(saved.exercises.filter((e) => e.sets.every(isBlankSet)).map((e) => e.exerciseId));
  const exercises = draft.exercises
    .map((e) => ({ ...e, sets: e.sets.filter((x) => !isBlankSet(x) || keep.has(x)) }))
    .filter((e) => e.sets.length > 0 || e.notes.length > 0 || empty.has(e.exerciseId));
  if (!exercises.some((e) => e.sets.length > 0)) return fail('Keep at least one set, or delete the workout.');
  if (exercises[0]!.supersetWithPrevious) exercises[0] = { ...exercises[0]!, supersetWithPrevious: false };
  return done({ ...saved, exercises, date: draft.date, startedAt: draft.startedAt, endedAt: draft.endedAt, ...(draft.gym && { gym: draft.gym }), editedAt: now });
}

/** Durée en minutes (arrondie), null si séance importée ou en cours. */
export function sessionDurationMin(s: Pick<Session, 'startedAt' | 'endedAt'>): number | null {
  if (!s.startedAt || !s.endedAt) return null;
  const ms = Date.parse(s.endedAt) - Date.parse(s.startedAt);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 60000) : null;
}
