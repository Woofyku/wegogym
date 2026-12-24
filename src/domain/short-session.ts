/** Séance courte : les exos les plus importants d'une playlist qui tiennent dans le temps donné. Fonctions pures. */
import { compareSessions } from './stats';
import type { Exercise, Playlist, PlaylistSlot, Session } from './types';

export const SHORT_MINUTES: readonly number[] = [20, 30, 45, 60];

const DEFAULT_PER_SET = 3;
const DEFAULT_SETS = 3;
/** « 30 min » peut en faire 33. */
const TOLERANCE = 0.1;
/** Séances récentes lues pour connaître le rythme. */
const LOOK_BACK = 10;

const filled = (s: Session, exerciseId?: string): number =>
  s.exercises.filter((e) => exerciseId === undefined || e.exerciseId === exerciseId).reduce((n, e) => n + e.sets.filter((x) => x.weight !== null || x.reps !== null).length, 0);

/** Minutes par série, repos et installation compris, d'après les dernières séances chronométrées ; 3 min sans séance pour le savoir. */
export function minutesPerSet(history: readonly Session[]): number {
  const rates: number[] = [];
  for (const s of [...history].sort(compareSessions).reverse()) {
    if (rates.length >= LOOK_BACK) break;
    if (!s.startedAt || !s.endedAt) continue;
    const min = (Date.parse(s.endedAt) - Date.parse(s.startedAt)) / 60_000;
    const sets = filled(s);
    // séance notée après coup, ou restée ouverte toute la journée : ça ne dit rien du rythme
    if (sets < 6 || min < sets * 1 || min > sets * 7) continue;
    rates.push(min / sets);
  }
  rates.sort((a, b) => a - b);
  return rates.length < 2 ? DEFAULT_PER_SET : rates[Math.floor(rates.length / 2)]!;
}

export interface ShortItem {
  slotId: string;
  exerciseId: string;
  minutes: number;
  /** Retenu d'office pour ce temps. */
  keep: boolean;
}

export interface ShortInput {
  playlist: Playlist;
  exercises: readonly Exercise[];
  history: readonly Session[];
  minutes: number;
}

/**
 * Tous les exos de la playlist, dans l'ordre, avec ceux à garder : d'abord un exo par muscle, puis les exos
 * qui font travailler plusieurs muscles, ceux qui ont un objectif, et les premiers de la playlist.
 */
export function shortSession({ playlist, exercises, history, minutes }: ShortInput): ShortItem[] {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const perSet = minutesPerSet(history);
  const recent = [...history].sort(compareSessions).reverse();
  const items = playlist.slots.flatMap((slot) => {
    const ex = slot.exerciseIds.map((id) => byId.get(id)).find((e): e is Exercise => !!e);
    if (!ex) return [];
    const last = recent.find((s) => filled(s, ex.id) > 0);
    return [{ slot, ex, minutes: (last ? filled(last, ex.id) : DEFAULT_SETS) * perSet }];
  });
  const kept = new Set<string>();
  const muscles = new Set<string>();
  let left = minutes * (1 + TOLERANCE);
  const score = (x: (typeof items)[number], i: number): number =>
    (x.ex.muscle !== null && !muscles.has(x.ex.muscle) ? 3 : 0) + (x.ex.secondary.length >= 2 ? 2 : 0) + (x.ex.goalKg !== null ? 1.5 : 0) + 1.5 * (1 - i / items.length);
  for (;;) {
    const next = items
      .map((x, i) => ({ x, n: score(x, i) }))
      .filter(({ x }) => !kept.has(x.slot.id) && (x.minutes <= left || kept.size === 0))
      .sort((a, b) => b.n - a.n)[0]?.x;
    if (!next) break;
    kept.add(next.slot.id);
    if (next.ex.muscle) muscles.add(next.ex.muscle);
    left -= next.minutes;
  }
  return items.map((x) => ({ slotId: x.slot.id, exerciseId: x.ex.id, minutes: x.minutes, keep: kept.has(x.slot.id) }));
}

/** La playlist réduite à ces créneaux. Un superset dont le premier exo est retiré redevient un exo seul. */
export function onlySlots(p: Playlist, slotIds: readonly string[]): Playlist {
  const keep = new Set(slotIds);
  const slots = p.slots.flatMap((s, i): PlaylistSlot[] => (keep.has(s.id) ? [{ ...s, supersetWithPrevious: s.supersetWithPrevious && i > 0 && keep.has(p.slots[i - 1]!.id) }] : []));
  return { ...p, slots };
}
