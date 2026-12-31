/**
 * Grades : le meilleur de chaque exo, rapporté au poids du corps, face à des barèmes publiés. Fonctions pures.
 *
 * Barèmes : 1RM ÷ poids du corps chez les pratiquants de Strength Level (strengthlevel.com, relevés en décembre 2026).
 * Cinq seuils par exo : plus fort que 5 %, 20 %, 50 %, 80 % et 95 % d'entre eux. Quand le site ne donne que des livres,
 * elles sont divisées par le poids moyen de sa table (170 lb pour les hommes, 140 lb pour les femmes).
 * Un haltère compte seul ; tractions et dips comptent le poids du corps en plus du lest.
 */
import { isVariant } from './one-side';
import { LIBRARY } from './library';
import { compareSessions, estimate1RM } from './stats';
import type { BodyEntry, Exercise, Session, SetEntry } from './types';

export const TIERS = ['bronze', 'silver', 'gold', 'platinum', 'diamond', 'unicorn'] as const;
export type Tier = (typeof TIERS)[number];
export const TIER_LABEL = { bronze: 'Bronze', silver: 'Silver', gold: 'Gold', platinum: 'Platinum', diamond: 'Diamond', unicorn: 'Unicorn' } as const satisfies Record<Tier, string>;

export const RANK_GROUPS = ['chest', 'back', 'shoulders', 'arms', 'quads', 'hamstrings'] as const;
export type RankGroup = (typeof RANK_GROUPS)[number];

/** Un badge par muscle. */
export const RANK_MUSCLES = ['chest', 'back', 'shoulders', 'arms', 'legs'] as const;
export type RankMuscle = (typeof RANK_MUSCLES)[number];
export const RANK_MUSCLE_LABEL = { chest: 'Chest', back: 'Back', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs' } as const satisfies Record<RankMuscle, string>;
export const muscleOf = (g: RankGroup): RankMuscle => (g === 'quads' || g === 'hamstrings' ? 'legs' : g);

export const SCALES = ['men', 'women'] as const;
export type Scale = (typeof SCALES)[number];

type Levels = readonly [number, number, number, number, number];
type Standard = readonly [group: RankGroup, men: Levels, women: Levels];

const BENCH: Standard = ['chest', [0.5, 1, 1.25, 1.5, 2], [0.3, 0.5, 0.75, 1.1, 1.45]];
const INCLINE: Standard = ['chest', [0.5, 0.75, 1, 1.5, 1.75], [0.25, 0.4, 0.65, 0.95, 1.25]];
const DUMBBELL_BENCH: Standard = ['chest', [0.2, 0.35, 0.5, 0.7, 0.9], [0.1, 0.2, 0.3, 0.45, 0.6]];
const CHEST_MACHINE: Standard = ['chest', [0.42, 0.74, 1.16, 1.69, 2.29], [0.15, 0.33, 0.59, 0.94, 1.33]];
const PULLDOWN: Standard = ['back', [0.5, 0.75, 1, 1.5, 1.75], [0.3, 0.45, 0.7, 0.95, 1.25]];
const SEATED_ROW: Standard = ['back', [0.52, 0.78, 1.11, 1.49, 1.91], [0.31, 0.5, 0.74, 1.04, 1.36]];
const DUMBBELL_PRESS: Standard = ['shoulders', [0.15, 0.25, 0.4, 0.55, 0.7], [0.1, 0.15, 0.25, 0.35, 0.45]];
const BARBELL_CURL: Standard = ['arms', [0.25, 0.4, 0.6, 0.8, 1.05], [0.1, 0.25, 0.4, 0.55, 0.75]];
const DUMBBELL_CURL: Standard = ['arms', [0.1, 0.15, 0.3, 0.4, 0.55], [0.05, 0.1, 0.2, 0.3, 0.4]];
const PUSHDOWN: Standard = ['arms', [0.25, 0.45, 0.7, 1.05, 1.4], [0.15, 0.25, 0.45, 0.7, 0.95]];
const ROPE: Standard = ['arms', [0.2, 0.37, 0.58, 0.85, 1.15], [0.13, 0.25, 0.39, 0.59, 0.8]];
const HIP_THRUST: Standard = ['hamstrings', [0.59, 1.11, 1.82, 2.71, 3.71], [0.56, 1, 1.61, 2.35, 3.2]];

/** Par nom de la bibliothèque. Les isolations d'épaule, mollets, abdos et câbles à une main n'ont pas de repère fiable : pas de grade. */
export const STANDARDS: Readonly<Record<string, Standard>> = {
  'Bench press': BENCH,
  'Decline bench press': BENCH,
  'Smith machine bench press': BENCH,
  'Incline bench press': INCLINE,
  'Dumbbell bench press': DUMBBELL_BENCH,
  'Incline dumbbell press': DUMBBELL_BENCH,
  'Decline dumbbell press': DUMBBELL_BENCH,
  'Chest press machine': CHEST_MACHINE,
  'Incline chest press machine': CHEST_MACHINE,
  Dips: ['chest', [1.04, 1.31, 1.64, 2.01, 2.41], [0.76, 0.99, 1.26, 1.59, 1.93]],

  'Lat pulldown': PULLDOWN,
  'Wide grip lat pulldown': PULLDOWN,
  'Neutral grip lat pulldown': PULLDOWN,
  'Pull-up': ['back', [0.96, 1.17, 1.41, 1.67, 1.95], [0.74, 0.92, 1.13, 1.36, 1.6]],
  'Seated row': SEATED_ROW,
  'Reverse grip seated row': SEATED_ROW,
  'Wide grip seated row': SEATED_ROW,
  'Bent over barbell row': ['back', [0.55, 0.81, 1.13, 1.5, 1.91], [0.29, 0.47, 0.7, 0.98, 1.29]],
  'T-bar row': ['back', [0.44, 0.7, 1.04, 1.46, 1.92], [0.24, 0.44, 0.7, 1.02, 1.39]],
  'Dumbbell row': ['back', [0.21, 0.35, 0.54, 0.76, 1.01], [0.14, 0.23, 0.34, 0.48, 0.63]],
  Deadlift: ['back', [1, 1.5, 2, 2.5, 3.25], [0.75, 1, 1.5, 2, 2.5]],

  'Overhead press': ['shoulders', [0.35, 0.55, 0.8, 1.05, 1.35], [0.2, 0.35, 0.5, 0.7, 0.95]],
  'Dumbbell shoulder press': DUMBBELL_PRESS,
  'Shoulder press machine': ['shoulders', [0.32, 0.61, 1, 1.49, 2.06], [0.12, 0.29, 0.54, 0.87, 1.26]],

  'Barbell curl': BARBELL_CURL,
  'EZ bar curl': BARBELL_CURL,
  'Preacher curl': BARBELL_CURL,
  'Cable curl': ['arms', [0.25, 0.42, 0.64, 0.92, 1.25], [0.14, 0.25, 0.4, 0.61, 0.85]],
  'Dumbbell curl': DUMBBELL_CURL,
  'Incline dumbbell curl': DUMBBELL_CURL,
  'Hammer curl': DUMBBELL_CURL,
  'Straight bar pushdown': PUSHDOWN,
  'V-bar pushdown': PUSHDOWN,
  'Rope pushdown': ROPE,
  'Cable overhead triceps extension': ROPE,
  'Skull crusher': ['arms', [0.2, 0.35, 0.54, 0.76, 1], [0.1, 0.2, 0.33, 0.49, 0.65]],

  Squat: ['quads', [0.75, 1.25, 1.75, 2.25, 2.75], [0.5, 0.75, 1.25, 1.75, 2.25]],
  'Smith machine squat': ['quads', [0.75, 1, 1.5, 2.25, 3], [0.35, 0.65, 1.05, 1.55, 2.1]],
  'Leg press': ['quads', [1.24, 1.98, 2.94, 4.09, 5.37], [0.82, 1.48, 2.38, 3.49, 4.75]],
  'Hack squat': ['quads', [0.76, 1.28, 1.97, 2.81, 3.75], [0.41, 0.84, 1.45, 2.24, 3.14]],
  'Leg extension': ['quads', [0.55, 0.88, 1.29, 1.78, 2.32], [0.36, 0.61, 0.96, 1.39, 1.87]],

  'Romanian deadlift': ['hamstrings', [0.75, 1, 1.5, 2, 2.75], [0.5, 0.75, 1, 1.5, 2]],
  'Seated leg curl': ['hamstrings', [0.45, 0.71, 1.04, 1.43, 1.86], [0.31, 0.51, 0.77, 1.09, 1.44]],
  'Lying leg curl': ['hamstrings', [0.34, 0.56, 0.84, 1.16, 1.51], [0.24, 0.39, 0.58, 0.82, 1.1]],
  'Hip thrust': HIP_THRUST,
  'Barbell hip thrust': HIP_THRUST,
};

const BY_ID: ReadonlyMap<string, Standard> = new Map(LIBRARY.flatMap((e) => (STANDARDS[e.name] ? [[e.id, STANDARDS[e.name]!] as const] : [])));

/** Les exos qui comptent pour ce muscle, dans l'ordre du barème. */
export const gradedNames = (m: RankMuscle): string[] => Object.keys(STANDARDS).filter((n) => muscleOf(STANDARDS[n]![0]) === m);

/* ------------------------------------------------------------------ grade */

/** Trois divisions par palier, puis la licorne : 16 marches, de 0 (Bronze III) à 15. */
export const LAST_STEP = 15;
const r2 = (n: number): number => Math.round(n * 100) / 100;

export interface Grade {
  tier: Tier;
  /** III, II puis I ; null pour la licorne. */
  division: 1 | 2 | 3 | null;
}

export const stepOf = (score: number): number => Math.max(0, Math.min(LAST_STEP, Math.floor(score * 3 + 1e-9)));

export function gradeAt(step: number): Grade {
  const s = Math.max(0, Math.min(LAST_STEP, Math.trunc(step)));
  return s === LAST_STEP ? { tier: 'unicorn', division: null } : { tier: TIERS[Math.floor(s / 3)]!, division: (3 - (s % 3)) as 1 | 2 | 3 };
}

/** Avancée dans la marche en cours, de 0 à 1 ; 1 à la licorne. */
export const progressOf = (score: number): number => (stepOf(score) === LAST_STEP ? 1 : Math.max(0, score * 3 - stepOf(score)));

/** Un point par seuil franchi, réparti entre deux seuils ; au-delà du dernier, un point de plus au maximum. */
function scoreOf(ratio: number, levels: Levels): number {
  let from = 0;
  for (let i = 0; i < levels.length; i++) {
    const to = levels[i]!;
    if (ratio < to) return i + (ratio - from) / (to - from);
    from = to;
  }
  return Math.min(6, 5 + (ratio - levels[4]) / (levels[4] - levels[3]));
}

/** Rapport à atteindre pour cette marche. */
function ratioFor(step: number, levels: Levels): number {
  const i = Math.floor(step / 3);
  const from = i === 0 ? 0 : levels[i - 1]!;
  return i >= levels.length ? levels[4] : from + ((step % 3) / 3) * (levels[i]! - from);
}

/** Une série qui vaut le grade ; `weight` null : au poids du corps, sans lest. */
export interface Need {
  reps: number;
  weight: number | null;
}

/** Les reps d'une série ordinaire : c'est elle qu'on vise, plus que la répétition unique. */
const NEED_REPS = 8;

/** Le barème de l'exo ; aucun pour une variante à un bras ou une jambe, qui se compare à deux. */
const standard = (e: Pick<Exercise, 'id' | 'libraryId'>) => (isVariant(e.id) ? undefined : BY_ID.get(e.libraryId ?? e.id));

/**
 * Ce qu'il faut soulever sur cet exo pour cette marche, à ce poids de corps : en une rep, et en série de 8 (arrondie au
 * poids qui existe dans la salle). null si l'exo n'a pas de barème, ou à la première marche : toute série notée la donne.
 */
export function needFor(ex: Pick<Exercise, 'id' | 'libraryId' | 'bodyweight' | 'weightSteps'>, step: number, scale: Scale, bodyKg: number): { one: Need; set: Need } | null {
  const st = standard(ex);
  if (!st || step < 1 || !(bodyKg > 0)) return null;
  const max = ratioFor(Math.min(LAST_STEP, step), scale === 'men' ? st[1] : st[2]) * bodyKg;
  const own = ex.bodyweight ? bodyKg : 0;
  const up = (kg: number): number => Math.ceil(kg * 2 - 1e-6) / 2;
  const at = (reps: number): Need => {
    const kg = up(max / estimate1RM(1, reps)! - own);
    if (kg > 0) return { reps, weight: (reps > 1 && ex.weightSteps?.find((s) => s >= kg)) || kg };
    // le corps seul suffit : combien de fois
    let n = 1;
    while (n < reps && estimate1RM(own, n)! < max - 1e-6) n++;
    return { reps: n, weight: null };
  };
  return { one: at(1), set: at(NEED_REPS) };
}

/* --------------------------------------------------------------- meilleurs */

/** Au-delà de 12 reps, le 1RM estimé s'emballe : la série compte comme 12. */
const MAX_REPS = 12;

export interface ExerciseGrade {
  exerciseId: string;
  group: RankGroup;
  score: number;
  /** La série qui donne le grade. */
  set: SetEntry;
  /** Kilos à ajouter sur une rep pour la marche suivante, au poids d'aujourd'hui ; null tout en haut, ou si refaire la même série suffit. */
  toNext: number | null;
}

export interface Rank {
  /** Moyenne des six groupes ; un groupe jamais travaillé compte zéro. */
  score: number;
  groups: { group: RankGroup; best: ExerciseGrade | null }[];
  /** Tous les exos notés, du meilleur au moins bon. */
  exercises: ExerciseGrade[];
}

export interface RankInput {
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  body: readonly BodyEntry[];
  scale: Scale;
}

/** La pesée la plus proche de ce jour ; sans date (carnets), la plus ancienne. */
function weighing(body: readonly BodyEntry[]): { on: (date: string | null) => number; now: number } | null {
  const all = body.filter((b) => b.weightKg !== null).sort((a, b) => a.date.localeCompare(b.date));
  if (all.length === 0) return null;
  const on = (date: string | null): number => {
    if (date === null) return all[0]!.weightKg!;
    const gap = (b: BodyEntry): number => Math.abs(Date.parse(b.date) - Date.parse(date));
    return all.reduce((best, b) => (gap(b) < gap(best) ? b : best)).weightKg!;
  };
  return { on, now: all.at(-1)!.weightKg! };
}

/** 1RM estimé d'une série, poids du corps compris s'il est soulevé ; 0 si elle ne dit rien de la force. */
function maxOf(s: SetEntry, bodyKg: number | null): number {
  if (s.kind !== 'work' || !s.reps || s.tags.includes('eccentric') || s.tags.includes('assisted')) return 0;
  const load = (s.weight ?? 0) + (bodyKg ?? 0);
  return load > 0 ? (estimate1RM(load, Math.min(MAX_REPS, s.reps)) ?? 0) : 0;
}

/** null sans aucune pesée : il n'y a rien à quoi rapporter les poids. */
export function rank({ sessions, exercises, body, scale }: RankInput): Rank | null {
  const weigh = weighing(body);
  if (!weigh) return null;
  const graded = new Map(exercises.flatMap((e) => { const st = standard(e); return st ? [[e.id, { lifted: e.bodyweight, st }] as const] : []; }));
  const best = new Map<string, { ratio: number; max: number; set: SetEntry }>();
  for (const s of sessions) {
    let kg: number | null = null;
    for (const e of s.exercises) {
      const g = graded.get(e.exerciseId);
      if (!g) continue;
      kg ??= weigh.on(s.date);
      for (const set of e.sets) {
        const max = maxOf(set, g.lifted ? kg : null);
        if (max > 0 && max / kg > (best.get(e.exerciseId)?.ratio ?? 0)) best.set(e.exerciseId, { ratio: max / kg, max, set });
      }
    }
  }
  const list = [...best].map(([exerciseId, b]): ExerciseGrade => {
    const [group, men, women] = graded.get(exerciseId)!.st;
    const levels = scale === 'men' ? men : women;
    const score = scoreOf(b.ratio, levels);
    const step = stepOf(score);
    const missing = step === LAST_STEP ? 0 : Math.ceil((ratioFor(step + 1, levels) * weigh.now - b.max) * 2 - 1e-6) / 2;
    return { exerciseId, group, score, set: b.set, toNext: missing > 0 ? missing : null };
  }).sort((a, b) => b.score - a.score || a.exerciseId.localeCompare(b.exerciseId));
  const groups = RANK_GROUPS.map((group) => ({ group, best: list.find((x) => x.group === group) ?? null }));
  return { score: r2(groups.reduce((n, g) => n + (g.best?.score ?? 0), 0) / groups.length), groups, exercises: list };
}

export interface MuscleRank {
  muscle: RankMuscle;
  /** L'exo qui donne le badge ; null sur un muscle jamais noté. */
  best: ExerciseGrade | null;
  /** Tous les exos notés de ce muscle, du meilleur au moins bon. */
  exercises: ExerciseGrade[];
}

/** Un badge par muscle : celui de son meilleur exo. */
export const muscleRanks = (r: Rank | null): MuscleRank[] =>
  RANK_MUSCLES.map((muscle) => {
    const exercises = (r?.exercises ?? []).filter((e) => muscleOf(e.group) === muscle);
    return { muscle, best: exercises[0] ?? null, exercises };
  });

/** Les mêmes badges à partir des marches d'une carte d'ami (ordre de RANK_GROUPS). */
export const muscleSteps = (steps: readonly (number | null)[]): Record<RankMuscle, number | null> =>
  Object.fromEntries(RANK_MUSCLES.map((m) => {
    const known = RANK_GROUPS.flatMap((g, i) => (muscleOf(g) === m && steps[i] != null ? [steps[i]!] : []));
    return [m, known.length > 0 ? Math.max(...known) : null];
  })) as Record<RankMuscle, number | null>;

/* --------------------------------------------------------- montée de grade */

export interface RankUps {
  /** Les badges de muscle gagnés ; `from` null : le premier pour ce muscle. */
  muscles: { muscle: RankMuscle; from: number | null; to: number }[];
  /** `from` null : premier grade sur cet exo. Marches, du plus haut au plus bas. */
  exercises: { exerciseId: string; muscle: RankMuscle; from: number | null; to: number }[];
}

/** Les grades gagnés pendant cette séance, face à tout ce qui la précède ; null s'il n'y en a pas. */
export function rankUps(session: Session, i: RankInput): RankUps | null {
  if (session.date === null) return null;
  const earlier = i.sessions.filter((s) => s.id !== session.id && compareSessions(s, session) < 0);
  const before = rank({ ...i, sessions: earlier });
  const after = rank({ ...i, sessions: [...earlier, session] });
  if (!before || !after) return null;
  const was = new Map(before.exercises.map((e) => [e.exerciseId, stepOf(e.score)]));
  const exercises = after.exercises
    .map((e) => ({ exerciseId: e.exerciseId, muscle: muscleOf(e.group), from: was.get(e.exerciseId) ?? null, to: stepOf(e.score) }))
    .filter((e) => e.from === null || e.to > e.from);
  const had = muscleRanks(before);
  const muscles = muscleRanks(after).flatMap(({ muscle, best }, i) => {
    const old = had[i]!.best;
    const [from, to] = [old && stepOf(old.score), best && stepOf(best.score)];
    return to !== null && (from === null || to > from) ? [{ muscle, from, to }] : [];
  });
  return exercises.length > 0 ? { muscles, exercises } : null;
}
