/**
 * Construction d'une séance à partir d'une playlist.
 * La playlist est un GABARIT fixe : la séance en est une copie modulable
 * (choix d'une alternative « OU », ajout/retrait d'exos, de séries, dégressives, superset)
 * et la playlist n'est jamais modifiée. Toutes les fonctions sont pures et immuables.
 */
import type { Exercise, Playlist, Session, SessionExercise, SetEntry, SetKind, SetTag } from './types';

export type Result<T> = ({ ok: true } & T) | { ok: false; error: string };
type SessionResult = Result<{ session: Session }>;

const MAX_NOTE = 500;
const MAX_WEIGHT = 1000;
const MAX_REPS = 1000;
const MAX_PLUS = 10;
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
  now: string;
  /** Alternative choisie par créneau : { slotId: exerciseId }. */
  choices?: Record<string, string>;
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
    startedAt: input.now,
    endedAt: null,
  };
}

/* ------------------------------------------------------------- exercices */

const inRange = (s: Session, i: number): boolean => Number.isInteger(i) && i >= 0 && i < s.exercises.length;

function replaceAt(s: Session, i: number, ex: SessionExercise): Session {
  return { ...s, exercises: s.exercises.map((e, k) => (k === i ? ex : e)) };
}

/** Bascule un exo sur une autre alternative de son créneau (« OU »), tant qu'aucune série n'est faite. */
export function swapExercise(s: Session, index: number, to: string): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const cur = s.exercises[index]!;
  if (!cur.options.includes(to)) return fail("Cet exercice n'est pas une alternative proposée.");
  if (cur.sets.length > 0) return fail('Impossible de changer : des séries sont déjà enregistrées pour cet exercice.');
  const options = [cur.exerciseId, ...cur.options.filter((id) => id !== to)];
  return done(replaceAt(s, index, { ...cur, exerciseId: to, options, setup: null }));
}

/** Alternative proposée par défaut pour cet exo (la première des options « OU »). */
export function defaultReplacement(e: Pick<SessionExercise, 'options'>): string | null {
  return e.options[0] ?? null;
}

/** Bascule sur l'alternative par défaut. */
export function swapToDefault(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const to = defaultReplacement(s.exercises[index]!);
  if (to === null) return fail('Aucune alternative définie pour cet exercice.');
  return swapExercise(s, index, to);
}

export interface AddExerciseOptions {
  at?: number;
  setup?: string | null;
  supersetWithPrevious?: boolean;
}

/** Ajoute un exo en plus de la playlist (sans modifier le gabarit). */
export function addExercise(s: Session, exerciseId: string, opts: AddExerciseOptions = {}): SessionResult {
  if (!exerciseId) return fail('Exercice inconnu.');
  if (s.exercises.length >= MAX_EXERCISES) return fail('Trop d’exercices dans cette séance.');
  if (s.exercises.some((e) => e.exerciseId === exerciseId || e.options.includes(exerciseId))) {
    return fail('Cet exercice est déjà dans la séance.');
  }
  const at = opts.at ?? s.exercises.length;
  if (!Number.isInteger(at) || at < 0 || at > s.exercises.length) return fail('Position invalide.');
  const ex = blank({
    exerciseId,
    setup: opts.setup ?? null,
    supersetWithPrevious: at > 0 && !!opts.supersetWithPrevious,
  });
  const exercises = [...s.exercises.slice(0, at), ex, ...s.exercises.slice(at)];
  return done({ ...s, exercises });
}

export function removeExercise(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const exercises = s.exercises.filter((_, i) => i !== index);
  // si le premier exo change, il ne peut plus être lié à un précédent
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  return done({ ...s, exercises });
}

export function moveExercise(s: Session, from: number, to: number): SessionResult {
  if (!inRange(s, from) || !inRange(s, to)) return fail('Position invalide.');
  const exercises = [...s.exercises];
  const [item] = exercises.splice(from, 1);
  exercises.splice(to, 0, item!);
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  return done({ ...s, exercises });
}

export function toggleSuperset(s: Session, index: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  if (index === 0) return fail('Le premier exercice ne peut pas être en superset avec le précédent.');
  const cur = s.exercises[index]!;
  return done(replaceAt(s, index, { ...cur, supersetWithPrevious: !cur.supersetWithPrevious }));
}

export function setExerciseSetup(s: Session, index: number, setup: string | null): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const t = setup?.trim() ?? '';
  if (t.length > 80) return fail('Réglage trop long.');
  return done(replaceAt(s, index, { ...s.exercises[index]!, setup: t || null }));
}

/* ----------------------------------------------------------------- séries */

export interface SetInput {
  kind?: SetKind;
  weight?: number | null;
  plus?: number;
  reps?: number | null;
  repsMax?: number | null;
  approx?: boolean;
  tags?: SetTag[];
  note?: string | null;
}

function checkSet(i: SetInput): string | null {
  if (i.weight !== undefined && i.weight !== null && !(Number.isFinite(i.weight) && i.weight >= 0 && i.weight <= MAX_WEIGHT)) {
    return `Poids invalide (0 à ${MAX_WEIGHT} kg).`;
  }
  for (const r of [i.reps, i.repsMax]) {
    if (r !== undefined && r !== null && !(Number.isInteger(r) && r >= 0 && r <= MAX_REPS)) {
      return `Répétitions invalides (entier de 0 à ${MAX_REPS}).`;
    }
  }
  if (i.plus !== undefined && !(Number.isInteger(i.plus) && i.plus >= 0 && i.plus <= MAX_PLUS)) {
    return `Poids poulie invalide (0 à ${MAX_PLUS}).`;
  }
  if (i.note != null && i.note.length > 200) return 'Note de série trop longue.';
  return null;
}

const toSet = (i: SetInput, drop: boolean): SetEntry => ({
  kind: i.kind ?? 'work',
  weight: i.weight ?? null,
  plus: i.plus ?? 0,
  reps: i.reps ?? null,
  repsMax: i.repsMax ?? null,
  approx: i.approx ?? false,
  drop,
  tags: [...(i.tags ?? [])],
  note: i.note?.trim() || null,
});

export function addSet(s: Session, index: number, input: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const bad = checkSet(input);
  if (bad) return fail(bad);
  const cur = s.exercises[index]!;
  if (cur.sets.length >= MAX_SETS) return fail('Trop de séries pour cet exercice.');
  return done(replaceAt(s, index, { ...cur, sets: [...cur.sets, toSet(input, false)] }));
}

/** Ajoute une série dégressive : enchaînée sans repos à la dernière série de travail. */
export function addDropSet(s: Session, index: number, input: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const bad = checkSet(input);
  if (bad) return fail(bad);
  const cur = s.exercises[index]!;
  if (!cur.sets.some((x) => x.kind === 'work')) {
    return fail('Une dégressive suit une série de travail : ajoutez d’abord une série.');
  }
  if (cur.sets.length >= MAX_SETS) return fail('Trop de séries pour cet exercice.');
  return done(replaceAt(s, index, { ...cur, sets: [...cur.sets, toSet({ ...input, kind: 'work' }, true)] }));
}

export type SetType = 'warmup' | 'work' | 'drop';

const roundStep = (n: number, step: number): number => Math.round(n / step) * step;
const WARMUP_FACTORS = [0.5, 0.7, 0.85] as const;

/**
 * Série pré-remplie selon le type choisi (warm-up, dégressive ou série de travail).
 * Valeurs modifiables ensuite. null si ce type n'a pas de sens (dégressive sans série avant).
 */
export function proposeSet(sets: readonly SetEntry[], type: SetType, plusKg: number, step = 2.5): SetInput | null {
  const work = sets.filter((x) => x.kind === 'work');
  const lastWork = work.at(-1);
  const top = work.reduce<number | null>((m, x) => {
    if (x.weight === null) return m;
    const w = x.weight + x.plus * plusKg;
    return m === null || w > m ? w : m;
  }, null);
  const cap = (w: number | null): number | null => (w === null ? null : Math.min(MAX_WEIGHT, Math.max(0, Math.round(w * 100) / 100)));
  if (type === 'drop') {
    if (!lastWork) return null;
    return { kind: 'work', weight: cap(lastWork.weight === null ? null : Math.max(0, Math.floor((lastWork.weight * 0.75) / step) * step)), plus: 0, reps: lastWork.reps }; // arrondi vers le bas : une dégressive ne dépasse jamais ~75 %
  }
  if (type === 'warmup') {
    const n = sets.filter((x) => x.kind === 'warmup').length;
    const factor = WARMUP_FACTORS[Math.min(n, WARMUP_FACTORS.length - 1)]!;
    return { kind: 'warmup', weight: top === null ? null : cap(Math.max(step, roundStep(top * factor, step))), plus: 0, reps: top === null ? 15 : 12 };
  }
  const lastStraight = [...work].reverse().find((x) => !x.drop) ?? lastWork;
  if (!lastStraight) return { kind: 'work', weight: null, plus: 0, reps: 12 };
  return { kind: 'work', weight: cap(lastStraight.weight), plus: lastStraight.plus, reps: lastStraight.reps };
}

/**
 * Ajoute une série d'un type donné (chauffe, dégressive, travail), pré-remplie
 * par proposeSet sauf valeurs fournies. Une chauffe s'insère avant la première série de travail.
 */
export function addTypedSet(s: Session, index: number, type: SetType, plusKg: number, override?: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const cur = s.exercises[index]!;
  const proposal = proposeSet(cur.sets, type, plusKg);
  if (proposal === null) return fail('Une dégressive suit une série de travail : ajoutez d’abord une série.');
  const input: SetInput = { ...proposal, ...override };
  if (type === 'drop') return addDropSet(s, index, input);
  const added = addSet(s, index, { ...input, kind: type === 'warmup' ? 'warmup' : 'work' });
  if (!added.ok || type !== 'warmup') return added;
  // chauffe : on la remonte avant la première série de travail
  const sets = added.session.exercises[index]!.sets;
  const warm = sets[sets.length - 1]!;
  const rest = sets.slice(0, -1);
  const firstWork = rest.findIndex((x) => x.kind === 'work');
  const at = firstWork < 0 ? rest.length : firstWork;
  const ordered = [...rest.slice(0, at), warm, ...rest.slice(at)];
  return done(replaceAt(added.session, index, { ...added.session.exercises[index]!, sets: ordered }));
}

export function updateSet(s: Session, index: number, setIndex: number, patch: SetInput): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const cur = s.exercises[index]!;
  if (!Number.isInteger(setIndex) || setIndex < 0 || setIndex >= cur.sets.length) return fail('Série introuvable.');
  const bad = checkSet(patch);
  if (bad) return fail(bad);
  const old = cur.sets[setIndex]!;
  const next: SetEntry = {
    ...old,
    ...(patch.kind !== undefined && { kind: patch.kind }),
    ...(patch.weight !== undefined && { weight: patch.weight }),
    ...(patch.plus !== undefined && { plus: patch.plus }),
    ...(patch.reps !== undefined && { reps: patch.reps }),
    ...(patch.repsMax !== undefined && { repsMax: patch.repsMax }),
    ...(patch.approx !== undefined && { approx: patch.approx }),
    ...(patch.tags !== undefined && { tags: [...patch.tags] }),
    ...(patch.note !== undefined && { note: patch.note?.trim() || null }),
  };
  return done(replaceAt(s, index, { ...cur, sets: cur.sets.map((x, k) => (k === setIndex ? next : x)) }));
}

export function removeSet(s: Session, index: number, setIndex: number): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
  const cur = s.exercises[index]!;
  if (!Number.isInteger(setIndex) || setIndex < 0 || setIndex >= cur.sets.length) return fail('Série introuvable.');
  return done(replaceAt(s, index, { ...cur, sets: cur.sets.filter((_, k) => k !== setIndex) }));
}

/* ------------------------------------------------------------------ notes */

function cleanNote(text: string): Result<{ text: string }> {
  const t = text.trim();
  if (t.length === 0) return fail('La note est vide.');
  if (t.length > MAX_NOTE) return fail(`Note trop longue (${MAX_NOTE} caractères maximum).`);
  return { ok: true, text: t };
}

export function addNote(s: Session, text: string): SessionResult {
  const n = cleanNote(text);
  if (!n.ok) return n;
  if (s.notes.length >= 50) return fail('Trop de notes.');
  return done({ ...s, notes: [...s.notes, n.text] });
}

/** Note à revoir au début de la prochaine séance de cette playlist. Vide = effacer. */
export function setSessionNextTime(s: Session, text: string): SessionResult {
  if (text.trim() === '') return done({ ...s, nextTime: null });
  const n = cleanNote(text);
  return n.ok ? done({ ...s, nextTime: n.text }) : n;
}

export function setExerciseNextTime(s: Session, index: number, text: string): SessionResult {
  if (!inRange(s, index)) return fail('Exercice introuvable.');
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
  const exercises = s.exercises.filter((e) => e.sets.length > 0);
  if (exercises.length === 0) return fail('Ajoutez au moins une série avant de terminer la séance.');
  if (s.startedAt !== null && now < s.startedAt) return fail("L'heure de fin précède le début de la séance.");
  if (exercises[0]?.supersetWithPrevious) exercises[0] = { ...exercises[0], supersetWithPrevious: false };
  return done({ ...s, exercises, endedAt: now });
}

/** Durée en minutes (arrondie), null si séance importée ou en cours. */
export function sessionDurationMin(s: Pick<Session, 'startedAt' | 'endedAt'>): number | null {
  if (!s.startedAt || !s.endedAt) return null;
  const ms = Date.parse(s.endedAt) - Date.parse(s.startedAt);
  return Number.isFinite(ms) && ms >= 0 ? Math.round(ms / 60000) : null;
}
