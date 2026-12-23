/**
 * Nettoyage des données issues des carnets : chaque nom personnel (« Presse oblique »,
 * « Pulldown prise arc »…) rejoint l'exo standard correspondant, et les noms qui ne
 * décrivent aucun exercice connu quittent le dictionnaire. Leurs séries ne sont pas perdues :
 * elles deviennent une note de la séance d'origine.
 * Pur et idempotent : sert à l'import ET à la mise à jour des téléphones déjà remplis.
 */
import { formatSetParts } from '../format';
import { LIBRARY, RENAMED } from '../library';
import { nameKey } from '../names';
import type { Exercise, Playlist, PlaylistSlot, Session, SessionExercise, SetEntry, SlotReference } from '../types';
import { onLadder } from '../weights';
import { importDocuments, type ImportInput, type ImportResult } from './importer';

export interface DataSet {
  exercises: Exercise[];
  playlists: Playlist[];
  sessions: Session[];
}

const LAT_PULLDOWN = 'lib-lat-pulldown';
const STRAIGHT_ARM = 'lib-straight-arm-pulldown';
const PUSHDOWN_1 = 'lib-single-arm-cable-pushdown';
const OVERHEAD_EXT = 'lib-cable-overhead-triceps-extension';
const CABLE_CURL = 'lib-cable-curl';
const EZ_CURL = 'lib-ez-bar-curl';
const INCLINE_DB = 'lib-inclined-dumbbell-press';
const INCLINE_SHRUG = 'lib-incline-bench-dumbbell-shrug';

/** Nom de carnet → exo standard. Les noms absents de cette table ne sont jamais touchés. */
const TO_STANDARD: Readonly<Record<string, string>> = {
  'ex-pulldown-prise-dorsaux': LAT_PULLDOWN,
  'ex-lat-vertical-pull': LAT_PULLDOWN,
  'ex-pulldown-prise-arc': 'lib-neutral-grip-lat-pulldown',
  'ex-poulie-barre-corde': STRAIGHT_ARM,
  'ex-poulie-corde-barre': STRAIGHT_ARM,
  'ex-rowing-vertical-unilateral': 'lib-single-arm-high-row',
  'ex-seated-row-prise-sup': 'lib-reverse-grip-seated-row',
  'ex-seated-dip-prise-verticale': 'lib-seated-dip',
  'ex-poulie-corde-unilaterale': PUSHDOWN_1,
  'ex-poulie-unilateral': PUSHDOWN_1,
  'ex-version-proche-poulie': OVERHEAD_EXT,
  'ex-cable-pull-up-triceps': OVERHEAD_EXT,
  'ex-curl-poulie-fin-de-seance': CABLE_CURL,
  'ex-curl-grip-poulie': CABLE_CURL,
  'ex-traps-bench': INCLINE_SHRUG,
  'ex-banc-incline': INCLINE_SHRUG,
  'ex-arriere-d-epaule': 'lib-rear-delt-poulie',
  'ex-cbum-method': INCLINE_DB,
  'ex-curl-marteau-unilateral': 'lib-hammer-curl',
  'ex-curl-supination': 'lib-dumbbell-curl',
  'ex-curl-pupitre-de-dos': 'lib-preacher-curl',
  'ex-barre-squat': 'lib-barbell-shrug',
  'ex-presse-oblique': 'lib-leg-press',
  'ex-squat-depth': 'lib-squat',
  'ex-bulgarian-split-squat-plate': 'lib-bulgarian-split-squat',
  'ex-poulie-barre': 'lib-cable-shrug',
  'ex-same-bar-curl': EZ_CURL,
  'ex-ez-curl-tempo-2s-chaque-phase': EZ_CURL,
  'lib-barbell-hamstring-curl': 'lib-romanian-deadlift',
};

/** Noms qui ne décrivent aucun exercice connu : retirés du dictionnaire et des playlists. */
const UNKNOWN: ReadonlySet<string> = new Set([
  'ex-rowing-horizontal-au-bout-du-banc', 'ex-sur-le-banc', 'ex-bench-lats-cable', 'ex-poulie-unilaterale-preach',
  'ex-curl-focus-brachial', 'ex-superset', 'ex-nyan', 'ex-nyan-unilateral', 'ex-nyan-curl-barre', 'ex-double-poulie',
  'ex-avec-fat-gripz-en-meme-temps', 'ex-fat-gripz-unilateral', 'ex-halteres-banc', 'ex-split-side-legs-plate',
  'ex-chest-repos', 'ex-shoulders-banc', 'ex-prise-banc', 'lib-overhead-cable-curl', 'lib-standing-leg-curl',
]);

/** Méthodes notées comme un exo : ce sont des séries de référence de l'exo visé. */
const METHODS: Readonly<Record<string, string>> = { 'ex-cbum-method': 'Cbum method' };

/** Exo standard d'un id (null = retiré). « Smith » seul : squat dans LEGS, shrug dans les trapèzes. */
function standardId(id: string, legs: boolean): string | null {
  if (id === 'ex-smith') return legs ? 'lib-smith-squat' : 'lib-smith-shrug';
  if (UNKNOWN.has(id)) return null;
  return TO_STANDARD[id] ?? id;
}

const filled = (sets: readonly SetEntry[]): SetEntry[] => sets.filter((s) => s.weight !== null || s.reps !== null);

const setText = (s: SetEntry): string => {
  const p = formatSetParts(s);
  return `${p.prefix ? `${p.prefix} ` : ''}${[p.reps, p.weight && `${p.weight} kg`].filter(Boolean).join(' × ')}`;
};

const LIB = new Map(LIBRARY.map((e) => [e.id, e]));
const copy = (e: Exercise): Exercise => ({ ...e, aliases: [...e.aliases], secondary: [...e.secondary], weightSteps: e.weightSteps ? [...e.weightSteps] : null });

function withAliases(e: Exercise, names: readonly string[]): Exercise {
  const seen = new Set([e.name, ...e.aliases].map(nameKey));
  const add: string[] = [];
  for (const n of names) {
    if (seen.has(nameKey(n))) continue;
    seen.add(nameKey(n));
    add.push(n);
  }
  return add.length ? { ...e, aliases: [...e.aliases, ...add].slice(0, 50) } : e;
}

/** Le même document donne `se-<doc>-n` et `pl-<doc>`. */
const fromDoc = (s: Session, p: Playlist): boolean => s.source === 'import' && s.id.replace(/^se-/, '').replace(/-\d+$/, '') === p.id.replace(/^pl-/, '');

export function cleanData(d: DataSet): DataSet {
  const nameOf = new Map(d.exercises.map((e) => [e.id, e.name]));
  /** Exos retirés du dictionnaire, sauf si une séance enregistrée dans l'appli en a gardé des séries. */
  const keep = new Set<string>();
  const methods: { session: Session; reference: SlotReference }[] = [];

  /* ---------- séances ---------- */
  const sessions = d.sessions.map((s): Session => {
    const legs = /·\s*LEGS\b/i.test(s.title);
    const touched = s.exercises.some((e) => [e.exerciseId, ...e.options].some((id) => standardId(id, legs) !== id));
    if (!touched) return s;
    const notes = [...s.notes];
    const exercises: SessionExercise[] = [];
    let afterRemoved = false;
    let position = s.position;
    s.exercises.forEach((e, index) => {
      const to = standardId(e.exerciseId, legs);
      const own = s.source === 'app' && filled(e.sets).length > 0;
      // même exo déjà dans la séance de l'appli (deux noms du carnet réunis), encore vide : une seule ligne suffit
      const twin = s.source === 'app' && !own && to !== null && to !== e.exerciseId && exercises.some((x) => x.exerciseId === to);
      if (twin || (to === null && !own)) {
        const sets = filled(e.sets);
        const extra = e.notes.length ? ` (${e.notes.join(' ; ')})` : '';
        if (s.source === 'import' && (sets.length > 0 || extra)) notes.push(`${nameOf.get(e.exerciseId) ?? 'Exercise'}: ${sets.map(setText).join(' · ')}${extra}`.slice(0, 500));
        if (s.position !== undefined && index < s.position && position! > 0) position!--;
        afterRemoved = true;
        return;
      }
      const id = to ?? e.exerciseId;
      if (to === null) keep.add(id);
      const options = [...new Set(e.options.map((o) => standardId(o, legs)).filter((o): o is string => o !== null && o !== id))];
      const oldName = id !== e.exerciseId ? nameOf.get(e.exerciseId) : undefined;
      exercises.push({
        ...e,
        exerciseId: id,
        options,
        notes: oldName && s.source === 'import' ? [oldName, ...e.notes].slice(0, 50) : e.notes,
        supersetWithPrevious: e.supersetWithPrevious && !afterRemoved && exercises.length > 0,
        alternativeOfPrevious: e.alternativeOfPrevious && !afterRemoved && exercises.length > 0,
      });
      const method = METHODS[e.exerciseId];
      if (method && s.source === 'import' && filled(e.sets).length) methods.push({ session: s, reference: { exerciseId: id, label: method, sets: filled(e.sets) } });
      afterRemoved = false;
    });
    return { ...s, exercises, notes: notes.slice(0, 50), ...(position !== undefined && { position }) };
  });

  /* ---------- playlists ---------- */
  const playlists = d.playlists.map((p): Playlist => {
    const ids = p.slots.flatMap((s) => s.exerciseIds);
    const dirty = ids.some((id) => standardId(id, false) !== id) || new Set(ids).size !== ids.length;
    const mains = new Set<string>();
    const slots: PlaylistSlot[] = [];
    let afterRemoved = false;
    for (const slot of dirty ? p.slots : []) {
      const mapped = [...new Set(slot.exerciseIds.map((id) => standardId(id, false)).filter((id): id is string => id !== null))].filter((id) => !mains.has(id));
      if (mapped.length === 0) {
        afterRemoved = true;
        continue;
      }
      mains.add(mapped[0]!);
      const references = slot.references
        ?.map((r) => ({ ...r, exerciseId: standardId(r.exerciseId, false) ?? '' }))
        .filter((r, i, all) => mapped.includes(r.exerciseId) && all.findIndex((x) => x.exerciseId === r.exerciseId) === i);
      slots.push({ ...slot, exerciseIds: mapped, supersetWithPrevious: slot.supersetWithPrevious && !afterRemoved && slots.length > 0, ...(references && { references }) });
      afterRemoved = false;
    }
    // un exo n'apparaît qu'une fois : principal d'abord, sinon la première alternative
    const alts = new Set<string>();
    const unique = dirty
      ? slots.map((slot) => ({
          ...slot,
          exerciseIds: slot.exerciseIds.filter((id, i) => {
            if (i === 0) return true;
            if (mains.has(id) || alts.has(id)) return false;
            alts.add(id);
            return true;
          }),
        }))
      : p.slots;
    // séries de référence reprises du carnet, si rien n'a encore été renseigné
    const docSessions = sessions.filter((s) => fromDoc(s, p)).sort((a, b) => (b.importIndex ?? 0) - (a.importIndex ?? 0));
    const filledSlots = unique.map((slot): PlaylistSlot => {
      if (slot.references !== undefined) {
        const references = slot.references.filter((r) => slot.exerciseIds.includes(r.exerciseId));
        return references.length === slot.references.length ? slot : { ...slot, references };
      }
      const references: SlotReference[] = methods.filter((m) => fromDoc(m.session, p) && m.reference.exerciseId === slot.exerciseIds[0]).slice(0, 1).map((m) => m.reference);
      for (const id of slot.exerciseIds.slice(1)) {
        const done = docSessions.flatMap((s) => s.exercises).filter((e) => e.exerciseId === id && filled(e.sets).length > 0);
        const best = done.find((e) => e.alternativeOfPrevious) ?? done[0];
        if (best) references.push({ exerciseId: id, label: null, sets: filled(best.sets).slice(0, 20) });
      }
      return references.length ? { ...slot, references } : slot;
    });
    return dirty || filledSlots.some((s, i) => s !== unique[i]) ? { ...p, slots: filledSlots } : p;
  });

  /* ---------- dictionnaire ---------- */
  const out = new Map<string, Exercise>();
  const merged = new Map<string, Exercise[]>();
  for (const e of d.exercises) {
    // « Smith » seul rejoint deux exos ; ses alias ne vont nulle part (nom trop vague)
    const to = e.id === 'ex-smith' ? null : standardId(e.id, false);
    if (to === null) {
      if (keep.has(e.id)) out.set(e.id, e);
      continue;
    }
    if (to !== e.id) {
      merged.set(to, [...(merged.get(to) ?? []), e]);
      continue;
    }
    const lib = LIB.get(e.id);
    const old = lib ? RENAMED[lib.name] : undefined;
    // nom d'origine jamais changé par l'utilisateur → nom anglais usuel, l'ancien reste en alias
    out.set(e.id, lib && old && e.name === old ? withAliases({ ...e, name: lib.name, aliases: e.aliases.filter((a) => nameKey(a) !== nameKey(lib.name)) }, [...lib.aliases]) : e);
  }
  const used = new Map<string, Set<number>>();
  const referenced = new Set<string>();
  for (const p of playlists) for (const s of p.slots) for (const id of s.exerciseIds) referenced.add(id);
  for (const s of sessions) for (const e of s.exercises) {
    for (const id of [e.exerciseId, ...e.options]) referenced.add(id);
    for (const x of e.sets) if (x.weight !== null) used.set(e.exerciseId, (used.get(e.exerciseId) ?? new Set()).add(x.weight));
  }
  const targets = new Set(merged.keys());
  for (const id of referenced) if (!out.has(id) && LIB.has(id)) targets.add(id);
  for (const id of targets) {
    const lib = LIB.get(id);
    let e = out.get(id) ?? (lib ? copy(lib) : undefined);
    if (!e) continue;
    for (const from of merged.get(id) ?? []) {
      e = withAliases(e, [from.name, ...from.aliases]);
      e = {
        ...e,
        defaultSetup: e.defaultSetup ?? from.defaultSetup,
        goalKg: e.goalKg ?? from.goalKg,
        description: e.description ?? from.description,
        imageId: e.imageId ?? from.imageId,
      };
    }
    // un poids relevé hors de l'échelle : poids libre plutôt que de faux échelons (même règle que l'import)
    if (e.weightSteps && [...(used.get(id) ?? [])].some((w) => !onLadder(e!.weightSteps!, w))) e = { ...e, weightSteps: null };
    out.set(id, e);
  }
  return { exercises: [...out.values()], playlists, sessions };
}

/** Import complet des carnets : lecture puis nettoyage. */
export function importNotebooks(inputs: ImportInput[]): ImportResult {
  const raw = importDocuments(inputs);
  const { exercises, playlists, sessions } = cleanData(raw);
  const names = new Set(exercises.map((e) => e.name));
  return {
    ...raw,
    exercises,
    playlists: playlists.filter((p) => p.slots.length > 0),
    sessions,
    mergeSuggestions: raw.mergeSuggestions.filter((m) => names.has(m.a) && names.has(m.b)),
    ambiguousNames: raw.ambiguousNames.filter((a) => names.has(a.name)),
    stats: {
      ...raw.stats,
      exercises: exercises.length,
      playlists: playlists.length,
      sets: sessions.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0), 0),
    },
  };
}
