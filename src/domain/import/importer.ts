/**
 * Importeur : transforme les documents du carnet en dictionnaire d'exos,
 * playlists (séances types) et séances d'historique.
 * Pur et déterministe : mêmes documents → même résultat (ids stables).
 */
import { parseDocument } from '../parser/document';
import { findLibraryExercise, guessEquipment, guessMuscle } from '../library';
import { distance, nameKey, slug } from '../names';
import { defaultSteps, onLadder } from '../weights';
import {
  type Exercise,
  type ParsedDocument,
  type ParsedExercise,
  type Playlist,
  type PlaylistSlot,
  type Session,
  type SessionExercise,
} from '../types';

export interface ImportInput {
  name: string;
  text: string;
}

export interface ReviewItem {
  kind: 'exercise' | 'orphan';
  doc: string;
  line: number;
  raw: string;
  status: 'review' | 'unparsed' | 'orphan';
  warnings: string[];
}

export interface MergeSuggestion {
  a: string;
  b: string;
  distance: number;
}

export interface AmbiguousName {
  name: string;
  contexts: string[];
}

export interface ImportResult {
  exercises: Exercise[];
  playlists: Playlist[];
  sessions: Session[];
  principles: { doc: string; text: string }[];
  review: ReviewItem[];
  mergeSuggestions: MergeSuggestion[];
  ambiguousNames: AmbiguousName[];
  stats: {
    documents: number;
    exercises: number;
    sessions: number;
    playlists: number;
    sets: number;
    toReview: number;
  };
}

/** Date fixe pour garder l'import déterministe (pas de Date.now() dans le domaine). */
export const IMPORT_EPOCH = '1970-01-01T00:00:00.000Z';

const stripPrefix = (title: string): string =>
  title
    .replace(/^gym\s*\/\/\s*/i, '')
    .replace(/^s[ée]ance\s+/i, '')
    .trim() || title;

/** Mouvements opposés qui ne doivent jamais être proposés à la fusion. */
function opposite(ka: string, kb: string): boolean {
  const dir = (k: string) => (/\badduction\b/.test(k) ? 'ad' : /\babduction\b/.test(k) ? 'ab' : null);
  const slope = (k: string) => (/\bincline[d]?\b|\binclin/.test(k) ? 'in' : /\bdecline[d]?\b|\bdeclin/.test(k) ? 'de' : null);
  const a = dir(ka);
  const b = dir(kb);
  const sa = slope(ka);
  const sb = slope(kb);
  return (a !== null && b !== null && a !== b) || (sa !== null && sb !== null && sa !== sb);
}

export interface ImportOptions {
  /** Sections dont les exos n'entrent pas dans les playlists (vieilles notes). Défaut : LEGS. */
  legacySections?: string[];
}

/** Vieilles notes de l'utilisateur : conservées en historique, jamais proposées en playlist. */
export const LEGACY_SECTIONS: readonly string[] = ['LEGS'];

export function importDocuments(inputs: ImportInput[], options: ImportOptions = {}): ImportResult {
  const parsed: { input: ImportInput; doc: ParsedDocument; label: string }[] = inputs.map((input) => {
    const doc = parseDocument(input.text);
    return { input, doc, label: stripPrefix(doc.title || input.name) };
  });

  /* ---------- dictionnaire ---------- */
  const byKey = new Map<string, Exercise>();
  const byLibId = new Map<string, Exercise>();
  const contexts = new Map<string, Set<string>>();

  const resolve = (ex: ParsedExercise): Exercise => {
    const key = nameKey(ex.name);
    let e = byKey.get(key);
    if (!e) {
      const lib = findLibraryExercise(ex.name);
      const sameLib = lib ? byLibId.get(lib.id) : undefined;
      if (lib && sameLib) {
        e = sameLib; // autre graphie du même exo de bibliothèque
        if (!e.aliases.some((a) => nameKey(a) === key)) e.aliases.push(ex.name);
      } else if (lib) {
        // nom anglais de la bibliothèque ; la graphie de l'utilisateur reste en alias (recherchable)
        e = { ...lib, aliases: [...lib.aliases], secondary: [...lib.secondary] };
        if (nameKey(lib.name) !== key && !e.aliases.some((a) => nameKey(a) === key)) e.aliases.push(ex.name);
        byLibId.set(lib.id, e);
      } else {
        e = {
          id: `ex-${slug(ex.name)}`,
          name: ex.name,
          aliases: [],
          muscle: guessMuscle(ex.name),
          secondary: [],
          equipment: guessEquipment(ex.name),
          bodyweight: ex.bodyweight,
          weightSteps: defaultSteps(guessEquipment(ex.name)),
          defaultSetup: null,
          libraryId: null,
          custom: true,
          goalKg: null,
          description: null,
          imageId: null,
        };
      }
      byKey.set(key, e);
    }
    if (ex.bodyweight) e.bodyweight = true;
    if (ex.setup) e.defaultSetup = ex.setup;
    if (ex.section) {
      const set = contexts.get(e.id) ?? new Set<string>();
      set.add(ex.section);
      contexts.set(e.id, set);
    }
    return e;
  };

  /* ---------- séances (historique) ---------- */
  const sessions: Session[] = [];
  let importIndex = 0;
  const toSessionExercise = (ex: ParsedExercise): SessionExercise => ({
    exerciseId: resolve(ex).id,
    setup: ex.setup,
    sets: ex.sets.map((s) => ({ ...s, tags: [...s.tags] })),
    notes: [...ex.notes],
    supersetWithPrevious: ex.supersetWithPrevious,
    alternativeOfPrevious: ex.alternativeOfPrevious,
    slotId: null,
    options: [],
    nextTime: null,
  });

  for (const { input, doc, label } of parsed) {
    const docSlug = slug(input.name);
    doc.blocks.forEach((block, bi) => {
      const sec = block.exercises[0]?.section;
      sessions.push({
        id: `se-${docSlug}-${bi + 1}`,
        title: sec && sec !== label ? `${label} · ${sec}` : label,
        date: block.date,
        playlistId: null,
        source: 'import',
        importIndex: importIndex++,
        exercises: block.exercises.map(toSessionExercise),
        notes: [],
        nextTime: null,
        startedAt: null,
        endedAt: null,
      });
    });
  }

  /* ---------- playlists ---------- */
  // Une playlist par document : tous ses exos, sans tenir compte des dates,
  // dédoublonnés dans l'ordre de première apparition. Les sections « legacy »
  // (vieilles notes, ex. LEGS) restent dans l'historique mais pas dans les playlists.
  const legacy = new Set((options.legacySections ?? LEGACY_SECTIONS).map((x) => x.toUpperCase()));
  const playlists: Playlist[] = [];
  for (const { input, doc, label } of parsed) {
    const slots: PlaylistSlot[] = [];
    const seen = new Set<string>();
    for (const block of doc.blocks) {
      for (const ex of block.exercises) {
        if (ex.section && legacy.has(ex.section.toUpperCase())) continue;
        const id = resolve(ex).id;
        const prev = slots[slots.length - 1];
        if (ex.alternativeOfPrevious && prev) {
          if (!prev.exerciseIds.includes(id)) prev.exerciseIds.push(id);
          seen.add(id);
        } else if (!seen.has(id)) {
          seen.add(id);
          slots.push({
            id: `sl-${slots.length + 1}`,
            exerciseIds: [id],
            supersetWithPrevious: ex.supersetWithPrevious,
          });
        }
      }
    }
    if (slots.length === 0) continue;
    playlists.push({
      id: `pl-${slug(input.name)}`,
      name: label,
      slots,
      muscles: null,
      createdAt: IMPORT_EPOCH,
      updatedAt: IMPORT_EPOCH,
    });
  }

  /* ---------- revue ---------- */
  const review: ReviewItem[] = [];
  const principles: ImportResult['principles'] = [];
  for (const { input, doc, label } of parsed) {
    for (const b of doc.blocks) {
      for (const ex of b.exercises) {
        if (ex.status !== 'ok') {
          review.push({
            kind: 'exercise',
            doc: input.name,
            line: ex.line,
            raw: ex.raw,
            status: ex.status === 'unparsed' ? 'unparsed' : 'review',
            warnings: [...ex.warnings],
          });
        }
      }
    }
    for (const o of doc.orphanLines) {
      review.push({
        kind: 'orphan',
        doc: input.name,
        line: o.line,
        raw: o.text,
        status: 'orphan',
        warnings: ['Text not attached to an exercise'],
      });
    }
    for (const p of doc.principles) principles.push({ doc: label, text: p });
  }

  const exercises = [...new Map([...byKey.values()].map((e) => [e.id, e])).values()];

  // Une échelle (stack de poulie, haltères) n'est gardée que si TOUS les poids relevés dans les carnets y figurent ;
  // sinon l'exo passe en poids libre plutôt que de proposer de faux échelons (ex. une machine aux stacks différents).
  const used = new Map<string, Set<number>>();
  for (const s of sessions) for (const x of s.exercises) for (const set of x.sets) {
    if (set.weight !== null) (used.get(x.exerciseId) ?? used.set(x.exerciseId, new Set()).get(x.exerciseId)!).add(set.weight);
  }
  for (const e of exercises) {
    if (e.weightSteps && [...(used.get(e.id) ?? [])].some((w) => !onLadder(e.weightSteps!, w))) e.weightSteps = null;
  }

  const mergeSuggestions: MergeSuggestion[] = [];
  for (let i = 0; i < exercises.length; i++) {
    for (let j = i + 1; j < exercises.length; j++) {
      const a = exercises[i] as Exercise;
      const b = exercises[j] as Exercise;
      // on compare toutes les graphies connues (nom + alias) : une faute de frappe
      // proche d'un alias (ex. "Poulie unilatéral") doit rester repérable
      let best: number | null = null;
      for (const ka of [a.name, ...a.aliases].map(nameKey)) {
        for (const kb of [b.name, ...b.aliases].map(nameKey)) {
          if (Math.min(ka.length, kb.length) < 6) continue;
          if (opposite(ka, kb)) continue;
          const d = distance(ka, kb);
          const near = d === 1 || (d === 2 && Math.min(ka.length, kb.length) >= 20);
          if (near && (best === null || d < best)) best = d;
        }
      }
      if (best !== null) mergeSuggestions.push({ a: a.name, b: b.name, distance: best });
    }
  }

  const ambiguousNames: AmbiguousName[] = [];
  for (const e of exercises) {
    const ctx = contexts.get(e.id);
    if (e.custom && ctx && ctx.size > 1) ambiguousNames.push({ name: e.name, contexts: [...ctx].sort() });
  }

  const sets = sessions.reduce(
    (n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0),
    0,
  );

  return {
    exercises,
    playlists,
    sessions,
    principles,
    review,
    mergeSuggestions,
    ambiguousNames,
    stats: {
      documents: inputs.length,
      exercises: exercises.length,
      sessions: sessions.length,
      playlists: playlists.length,
      sets,
      toReview: review.length,
    },
  };
}
