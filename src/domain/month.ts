/** Bilan d'un mois : séances, muscles oubliés, progrès. Fonctions pures. */
import { bests, roundHalf } from './live';
import { playlistMuscles } from './playlist-editor';
import { ALL_MUSCLES, compareSessions, setVolume } from './stats';
import { sessionDurationMin } from './session-builder';
import type { BodyEntry, Exercise, Muscle, Playlist, Run, Session } from './types';

/** « 2026-11 » */
export type MonthKey = string;
export const isMonthKey = (m: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const monthOf = (dateISO: string): MonthKey => dateISO.slice(0, 7);
export function shiftMonth(m: MonthKey, n: number): MonthKey {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const t = y * 12 + (mo - 1) + n;
  return `${String(Math.floor(t / 12)).padStart(4, '0')}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export interface MonthReview {
  month: MonthKey;
  sessions: number;
  sets: number;
  volume: number;
  minutes: number;
  runs: number;
  km: number;
  /** Écart avec le mois d'avant ; null s'il n'y avait aucune séance. */
  vsPrevious: { sessions: number; volumePct: number | null } | null;
  /** Séries de travail par muscle principal, du plus au moins travaillé. */
  muscles: { muscle: Muscle; sets: number }[];
  /** Muscles des playlists (ou travaillés les deux mois d'avant) sans aucune série ce mois-ci. */
  forgotten: Muscle[];
  /** Exos dont le meilleur poids a dépassé tout ce qui précède, du plus gros gain relatif au plus petit. */
  progress: { exerciseId: string; from: number; to: number }[];
  /** Meilleur 1RM estimé du mois. */
  bestLift: { exerciseId: string; oneRepMax: number } | null;
  /** Évolution du poids du corps pendant le mois. */
  bodyWeight: { from: number; to: number } | null;
}

export interface MonthInput {
  month: MonthKey;
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  playlists: readonly Playlist[];
  runs: readonly Run[];
  body: readonly BodyEntry[];
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Mois qui contiennent au moins une séance datée ou une course, du plus récent au plus ancien. */
export function activeMonths(sessions: readonly Session[], runs: readonly Run[]): MonthKey[] {
  return [...new Set([...sessions.flatMap((s) => (s.date ? [monthOf(s.date)] : [])), ...runs.map((r) => monthOf(r.date))])].sort().reverse();
}

function totals(list: readonly Session[]): { sets: number; volume: number; minutes: number } {
  let sets = 0;
  let volume = 0;
  let minutes = 0;
  for (const s of list) {
    minutes += sessionDurationMin(s) ?? 0;
    for (const e of s.exercises) for (const x of e.sets) if (x.kind === 'work') {
      sets += 1;
      volume += setVolume(x);
    }
  }
  return { sets, volume: r2(volume), minutes };
}

export function monthReview(i: MonthInput): MonthReview {
  const inMonth = (m: MonthKey): Session[] => i.sessions.filter((s) => s.date !== null && monthOf(s.date) === m);
  const cur = inMonth(i.month);
  const prev = inMonth(shiftMonth(i.month, -1));
  const t = totals(cur);
  const tp = totals(prev);
  const byId = new Map(i.exercises.map((e) => [e.id, e]));

  const muscleSets = (list: readonly Session[]): Map<Muscle, number> => {
    const out = new Map<Muscle, number>();
    for (const s of list) for (const e of s.exercises) {
      const m = byId.get(e.exerciseId)?.muscle;
      const n = e.sets.filter((x) => x.kind === 'work').length;
      if (m && n > 0) out.set(m, (out.get(m) ?? 0) + n);
    }
    return out;
  };
  const worked = muscleSets(cur);
  const expected = new Set<Muscle>([...i.playlists.flatMap((p) => playlistMuscles(p, i.exercises as Exercise[])), ...muscleSets([...prev, ...inMonth(shiftMonth(i.month, -2))]).keys()]);

  const before = i.sessions.filter((s) => s.date === null || monthOf(s.date) < i.month).sort(compareSessions);
  const setsOf = (list: readonly Session[], id: string) => list.flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets));
  const progress: MonthReview['progress'] = [];
  let bestLift: MonthReview['bestLift'] = null;
  for (const id of new Set(cur.flatMap((s) => s.exercises.map((e) => e.exerciseId)))) {
    const now = bests(setsOf(cur, id));
    const from = bests(setsOf(before, id)).weight;
    if (from > 0 && now.weight > from) progress.push({ exerciseId: id, from, to: now.weight });
    if (now.oneRepMax > (bestLift?.oneRepMax ?? 0)) bestLift = { exerciseId: id, oneRepMax: now.oneRepMax };
  }
  progress.sort((a, b) => b.to / b.from - a.to / a.from || a.exerciseId.localeCompare(b.exerciseId));

  const runs = i.runs.filter((r) => monthOf(r.date) === i.month);
  const w = i.body.filter((b) => b.weightKg !== null && monthOf(b.date) === i.month).sort((a, b) => a.date.localeCompare(b.date));
  return {
    month: i.month,
    sessions: cur.length,
    ...t,
    runs: runs.length,
    km: r2(runs.reduce((n, r) => n + (r.distanceKm ?? 0), 0)),
    vsPrevious: prev.length === 0 ? null : { sessions: cur.length - prev.length, volumePct: tp.volume > 0 ? Math.round(((t.volume - tp.volume) / tp.volume) * 100) : null },
    muscles: [...worked].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets || ALL_MUSCLES.indexOf(a.muscle) - ALL_MUSCLES.indexOf(b.muscle)),
    forgotten: cur.length === 0 ? [] : ALL_MUSCLES.filter((m) => expected.has(m) && !worked.has(m)),
    progress,
    bestLift: bestLift && { ...bestLift, oneRepMax: roundHalf(bestLift.oneRepMax) },
    bodyWeight: w.length < 2 ? null : { from: w[0]!.weightKg!, to: w.at(-1)!.weightKg! },
  };
}
