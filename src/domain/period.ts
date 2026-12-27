/** Calculs communs aux bilans de la semaine et du mois. Fonctions pures. */
import { gymOf, sameEverywhere } from './gyms';
import { bests, roundHalf } from './live';
import { playlistMuscles } from './playlist-editor';
import { sessionDurationMin } from './session-builder';
import { ALL_MUSCLES, setVolume } from './stats';
import type { Exercise, Muscle, Playlist, Run, Session } from './types';

export interface PeriodReview {
  sessions: number;
  sets: number;
  volume: number;
  minutes: number;
  runs: number;
  km: number;
  /** Écart avec la période d'avant ; null s'il n'y avait aucune séance. */
  vsPrevious: { sessions: number; volumePct: number | null } | null;
  /** Séries de travail par muscle principal, du plus au moins travaillé. */
  muscles: { muscle: Muscle; sets: number }[];
  /** Muscles attendus (playlists données, ou travaillés depuis `lookStart`) sans aucune série dans la période. */
  forgotten: Muscle[];
  /** Exos dont le meilleur poids a dépassé tout ce qui précède, du plus gros gain relatif au plus petit. */
  progress: { exerciseId: string; from: number; to: number }[];
  /** Meilleur 1RM estimé de la période. */
  bestLift: { exerciseId: string; oneRepMax: number } | null;
}

export interface PeriodInput {
  /** Dates comprises, AAAA-MM-JJ. */
  start: string;
  end: string;
  /** Début de la période d'avant, qui s'arrête la veille de `start`. */
  prevStart: string;
  /** Jusqu'où remonter pour savoir quels muscles sont habituels. */
  lookStart: string;
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  playlists: readonly Playlist[];
  runs: readonly Run[];
}

const r2 = (n: number): number => Math.round(n * 100) / 100;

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

export function periodReview(i: PeriodInput): PeriodReview {
  const between = (from: string, to: (d: string) => boolean): Session[] => i.sessions.filter((s) => s.date !== null && s.date >= from && to(s.date));
  const cur = between(i.start, (d) => d <= i.end);
  const prev = between(i.prevStart, (d) => d < i.start);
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
  const expected = new Set<Muscle>([...i.playlists.flatMap((p) => playlistMuscles(p, i.exercises as Exercise[])), ...muscleSets(between(i.lookStart, (d) => d < i.start)).keys()]);

  // les carnets sans date passent avant tout : les vrais meilleurs poids y sont
  const before = i.sessions.filter((s) => s.date === null || s.date < i.start);
  const setsOf = (list: readonly Session[], id: string) => list.flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets));
  const progress: PeriodReview['progress'] = [];
  let bestLift: PeriodReview['bestLift'] = null;
  for (const id of new Set(cur.flatMap((s) => s.exercises.map((e) => e.exerciseId)))) {
    const now = bests(setsOf(cur, id));
    // une machine ne se compare qu'à elle-même : salle par salle
    const ex = byId.get(id);
    const rooms = !ex || sameEverywhere(ex) ? [null] : [...new Set(cur.filter((s) => s.exercises.some((e) => e.exerciseId === id)).map(gymOf))];
    const gains = rooms.map((g) => {
      const here = (list: readonly Session[]) => bests(setsOf(g === null ? list : list.filter((s) => gymOf(s) === g), id)).weight;
      return { exerciseId: id, from: here(before), to: here(cur) };
    }).filter((x) => x.from > 0 && x.to > x.from).sort((a, b) => b.to / b.from - a.to / a.from);
    if (gains[0]) progress.push(gains[0]);
    if (now.oneRepMax > (bestLift?.oneRepMax ?? 0)) bestLift = { exerciseId: id, oneRepMax: now.oneRepMax };
  }
  progress.sort((a, b) => b.to / b.from - a.to / a.from || a.exerciseId.localeCompare(b.exerciseId));

  const runs = i.runs.filter((r) => r.date >= i.start && r.date <= i.end);
  return {
    sessions: cur.length,
    ...t,
    runs: runs.length,
    km: r2(runs.reduce((n, r) => n + (r.distanceKm ?? 0), 0)),
    vsPrevious: prev.length === 0 ? null : { sessions: cur.length - prev.length, volumePct: tp.volume > 0 ? Math.round(((t.volume - tp.volume) / tp.volume) * 100) : null },
    muscles: [...worked].map(([muscle, sets]) => ({ muscle, sets })).sort((a, b) => b.sets - a.sets || ALL_MUSCLES.indexOf(a.muscle) - ALL_MUSCLES.indexOf(b.muscle)),
    forgotten: cur.length === 0 ? [] : ALL_MUSCLES.filter((m) => expected.has(m) && !worked.has(m)),
    progress,
    bestLift: bestLift && { ...bestLift, oneRepMax: roundHalf(bestLift.oneRepMax) },
  };
}
