/** Stagnation : un exo toujours pratiqué qui n'avance plus, et une piste pour le débloquer. Fonctions pures. */
import { setPrefix } from './format';
import { addDays } from './planning';
import { defaultStep } from './progression';
import { compareSessions, estimate1RM, weekStartOf } from './stats';
import type { Exercise, Plan, Playlist, Session } from './types';

/** Séances sans progrès avant d'alerter. */
export const STALL_AFTER = 4;
/** Au-delà, changer d'exo vaut mieux que changer de reps. */
const LONG_STALL = 7;
const LOOK_BACK = 12;
/** Une séance de référence plus vieille ne dit plus rien de la forme actuelle. */
const WINDOW_DAYS = 120;
/** Exo laissé de côté depuis plus longtemps : pas d'alerte. */
const STILL_USED_DAYS = 30;

export type PlateauTip =
  | { kind: 'lighter'; kg: number }
  | { kind: 'more_reps' | 'fewer_reps'; reps: [number, number]; kg: number }
  | { kind: 'variant'; exerciseId: string }
  | { kind: 'extra_set' };

export interface Plateau {
  exerciseId: string;
  /** Séances depuis la dernière fois où il y a eu un progrès. */
  sessions: number;
  tip: PlateauTip;
}

export interface PlateauInput {
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  playlists: readonly Playlist[];
  /** Les séances d'une semaine légère ne comptent pas : on y fait moins exprès. */
  plan?: Pick<Plan, 'lightWeeks'>;
  today: string;
}

interface Point {
  date: string;
  /** Charge la plus lourde (0 = sans charge), et le plus de reps faites avec elle. */
  top: number;
  reps: number;
  /** 1RM estimé, 0 si on ne peut pas l'estimer (plus de 12 reps, sans charge). */
  e1: number;
}

/** Séries normales seulement : une dégressive ou une excentrique fausserait la comparaison. */
function pointsByExercise(sessions: readonly Session[], today: string): Map<string, Point[]> {
  const out = new Map<string, Point[]>();
  for (const s of sessions.filter((x) => x.date !== null && x.date <= today).sort(compareSessions)) {
    const here = new Map<string, Point>();
    for (const e of s.exercises) for (const x of e.sets) {
      if (x.kind !== 'work' || setPrefix(x) !== null || x.reps === 0 || (x.weight === null && x.reps === null)) continue;
      const p = here.get(e.exerciseId) ?? { date: s.date!, top: 0, reps: 0, e1: 0 };
      const w = x.weight ?? 0;
      if (w > p.top) p.reps = 0;
      p.top = Math.max(p.top, w);
      if (w === p.top) p.reps = Math.max(p.reps, x.reps ?? 0);
      if (w > 0 && x.reps !== null && x.reps <= 12) p.e1 = Math.max(p.e1, estimate1RM(w, x.reps) ?? 0);
      here.set(e.exerciseId, p);
    }
    for (const [id, p] of here) out.set(id, [...(out.get(id) ?? []), p]);
  }
  return out;
}

const beats = (b: Point, a: Point): boolean =>
  b.top > a.top + 0.05 || (a.e1 > 0 && b.e1 > a.e1 + 0.25) || (Math.abs(b.top - a.top) <= 0.05 && b.reps > a.reps);

/** La dernière séance en progrès, si rien ne l'a battue depuis au moins STALL_AFTER séances ; sinon null. */
function stall(all: readonly Point[]): { ref: Point; since: Point[] } | null {
  const last = all.at(-1)!;
  const list = all.slice(-LOOK_BACK).filter((p) => p.date >= addDays(last.date, -WINDOW_DAYS));
  const i = list.findIndex((p, k) => list.slice(k + 1).every((q) => !beats(q, p)));
  const ref = list[i]!;
  const since = list.slice(i + 1);
  if (since.length < STALL_AFTER) return null;
  if (since.slice(0, -1).every((p) => beats(last, p))) return null; // en train de remonter (reprise après une pause)
  if (last.top < ref.top * 0.93) return null; // déjà allégé : on laisse la piste faire son effet
  return { ref, since };
}

/** Le plus grand poids disponible sous `kg` : échelon de la machine, sinon multiple du pas habituel. */
function stepBelow(ex: Exercise, kg: number): number | null {
  if (ex.weightSteps) return ex.weightSteps.filter((w) => w <= kg + 0.05).at(-1) ?? null;
  const step = defaultStep(ex.equipment) || 2.5;
  const w = Math.floor(kg / step + 1e-6) * step;
  return w > 0 ? Math.round(w * 100) / 100 : null;
}

/** Alternative « OU » d'une playlist, sinon l'exo du même muscle déjà le plus pratiqué ; jamais un exo fait pendant la stagnation. */
function variantOf(ex: Exercise, i: PlateauInput, points: Map<string, Point[]>, since: string): string | null {
  const known = new Map(i.exercises.map((e) => [e.id, e]));
  const free = (id: string): boolean => id !== ex.id && known.has(id) && !points.get(id)?.some((p) => p.date >= since);
  const or = i.playlists.flatMap((p) => p.slots).filter((s) => s.exerciseIds.includes(ex.id)).flatMap((s) => s.exerciseIds).find(free);
  if (or) return or;
  const times = new Map<string, number>();
  for (const s of i.sessions) for (const e of s.exercises) times.set(e.exerciseId, (times.get(e.exerciseId) ?? 0) + 1);
  const same = [...times].filter(([id]) => free(id) && ex.muscle !== null && known.get(id)!.muscle === ex.muscle);
  return same.sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0]?.[0] ?? null;
}

function tipFor(ex: Exercise, ref: Point, since: readonly Point[], i: PlateauInput, points: Map<string, Point[]>): PlateauTip {
  // même charge mais nettement moins de reps, deux fois de suite : fatigue
  if (ref.e1 > 0 && since.slice(-2).every((p) => p.e1 > 0 && p.e1 <= ref.e1 * 0.95)) {
    const kg = stepBelow(ex, ref.top * 0.9);
    if (kg !== null) return { kind: 'lighter', kg };
  }
  const variant = variantOf(ex, i, points, ref.date);
  if (variant && since.length >= LONG_STALL) return { kind: 'variant', exerciseId: variant };
  const max = ref.top > 0 && ref.reps > 0 ? estimate1RM(ref.top, ref.reps) : null;
  if (max !== null && ref.reps <= 7) {
    const kg = stepBelow(ex, max / (1 + 11 / 30));
    if (kg !== null) return { kind: 'more_reps', reps: [10, 12], kg };
  }
  if (max !== null && ref.reps >= 8) {
    // à 2 % près : un palier juste au-dessus du calcul reste faisable
    const kg = stepBelow(ex, (max / (1 + 6 / 30)) * 1.02);
    if (kg !== null && kg > ref.top + 0.05) return { kind: 'fewer_reps', reps: [5, 6], kg };
  }
  return { kind: 'extra_set' };
}

/** Exos bloqués, du plus ancien blocage au plus récent. Séances datées seulement. */
export function plateaus(i: PlateauInput): Plateau[] {
  const light = new Set(i.plan?.lightWeeks);
  const points = pointsByExercise(light.size === 0 ? i.sessions : i.sessions.filter((s) => s.date === null || !light.has(weekStartOf(s.date))), i.today);
  const out: Plateau[] = [];
  for (const ex of i.exercises) {
    const all = points.get(ex.id);
    if (!all || all.length <= STALL_AFTER || all.at(-1)!.date < addDays(i.today, -STILL_USED_DAYS)) continue;
    const s = stall(all);
    if (s) out.push({ exerciseId: ex.id, sessions: s.since.length, tip: tipFor(ex, s.ref, s.since, i, points) });
  }
  return out.sort((a, b) => b.sessions - a.sessions || a.exerciseId.localeCompare(b.exerciseId));
}
