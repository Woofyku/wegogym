import type { Exercise, Muscle, Session, SetEntry } from './types';

export const ALL_MUSCLES: readonly Muscle[] = [
  'chest', 'lats', 'upper_back', 'traps', 'front_delts', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors',
  'abductors', 'calves', 'abs', 'lower_back',
];

/** Volume d'une série de travail (dégressives incluses, warm-up exclus). */
export function setVolume(s: SetEntry): number {
  if (s.kind !== 'work' || s.reps === null || s.weight === null) return 0;
  return Math.round(s.weight * s.reps * 100) / 100;
}

/** 1RM estimé (Epley). Fiable jusqu'à ~20 reps. */
export function estimate1RM(weight: number, reps: number): number | null {
  if (!(reps >= 1) || reps > 20) return null;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

/** Ordre chronologique : séances sans date d'abord (ordre du carnet), puis par date, heure de début, id. */
export function compareSessions(a: Session, b: Session): number {
  if (a.date === null && b.date !== null) return -1;
  if (a.date !== null && b.date === null) return 1;
  if (a.date === null || b.date === null) return (a.importIndex ?? 0) - (b.importIndex ?? 0) || a.id.localeCompare(b.id);
  return (
    a.date.localeCompare(b.date) ||
    (a.startedAt ?? '').localeCompare(b.startedAt ?? '') ||
    a.id.localeCompare(b.id)
  );
}

export interface ExerciseSessionStats {
  sessionId: string;
  date: string | null;
  importIndex: number | null;
  workSets: number;
  volume: number;
  topWeight: number | null;
  bestE1RM: number | null;
  maxReps: number | null;
}

/** Historique d'un exo : séances sans date d'abord (ordre du carnet), puis chronologique. */
export function exerciseHistory(sessions: Session[], exerciseId: string): ExerciseSessionStats[] {
  const out: ExerciseSessionStats[] = [];
  for (const s of sessions) {
    const sets = s.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets);
    if (sets.length === 0 && !s.exercises.some((e) => e.exerciseId === exerciseId)) continue;
    const work = sets.filter((x) => x.kind === 'work');
    let top: number | null = null;
    let best: number | null = null;
    let maxReps: number | null = null;
    let volume = 0;
    for (const x of work) {
      const w = x.weight;
      if (w !== null && (top === null || w > top)) top = w;
      if (w !== null && x.reps !== null) {
        const e = estimate1RM(w, x.reps);
        if (e !== null && (best === null || e > best)) best = e;
      }
      if (x.reps !== null && (maxReps === null || x.reps > maxReps)) maxReps = x.reps;
      volume += setVolume(x);
    }
    out.push({
      sessionId: s.id,
      date: s.date,
      importIndex: s.importIndex,
      workSets: work.length,
      volume: Math.round(volume * 100) / 100,
      topWeight: top,
      bestE1RM: best,
      maxReps,
    });
  }
  return out.sort((a, b) => {
    if (a.date === null && b.date !== null) return -1;
    if (a.date !== null && b.date === null) return 1;
    if (a.date === null && b.date === null) {
      return (a.importIndex ?? 0) - (b.importIndex ?? 0) || a.sessionId.localeCompare(b.sessionId);
    }
    return (a.date as string).localeCompare(b.date as string) || a.sessionId.localeCompare(b.sessionId);
  });
}

export interface Record1 {
  value: number;
  date: string | null;
}
export interface PersonalRecords {
  maxWeight: Record1 | null;
  bestE1RM: Record1 | null;
  bestVolume: Record1 | null;
}

export function personalRecords(history: ExerciseSessionStats[]): PersonalRecords {
  const pick = (get: (h: ExerciseSessionStats) => number | null): Record1 | null => {
    let best: Record1 | null = null;
    for (const h of history) {
      const v = get(h);
      if (v !== null && v > 0 && (best === null || v > best.value)) best = { value: v, date: h.date };
    }
    return best;
  };
  const r = (n: Record1 | null): Record1 | null =>
    n ? { value: Math.round(n.value * 100) / 100, date: n.date } : null;
  return {
    maxWeight: r(pick((h) => h.topWeight)),
    bestE1RM: r(pick((h) => h.bestE1RM)),
    bestVolume: r(pick((h) => (h.volume > 0 ? h.volume : null))),
  };
}

/** Lundi de la semaine contenant la date (YYYY-MM-DD, calcul en UTC). */
export function weekStartOf(dateISO: string): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  const dow = (d.getUTCDay() + 6) % 7; // lundi = 0
  d.setUTCDate(d.getUTCDate() - dow);
  return d.toISOString().slice(0, 10);
}

export function weeklyMuscleLoad(
  sessions: Session[],
  exercises: Exercise[],
  weekStart: string,
): Record<Muscle, { sets: number; volume: number }> {
  const out = Object.fromEntries(ALL_MUSCLES.map((m) => [m, { sets: 0, volume: 0 }])) as Record<
    Muscle,
    { sets: number; volume: number }
  >;
  const byId = new Map(exercises.map((e) => [e.id, e]));
  for (const s of sessions) {
    if (s.date === null || weekStartOf(s.date) !== weekStart) continue;
    for (const se of s.exercises) {
      const ex = byId.get(se.exerciseId);
      if (!ex || ex.muscle === null) continue;
      for (const x of se.sets) {
        if (x.kind !== 'work') continue;
        out[ex.muscle].sets += 1;
        out[ex.muscle].volume += setVolume(x);
      }
    }
  }
  for (const m of ALL_MUSCLES) out[m].volume = Math.round(out[m].volume * 100) / 100;
  return out;
}

export interface LastHeavySets {
  sessionId: string;
  date: string | null;
  /** Les séries les plus lourdes, dans l'ordre où elles ont été faites. */
  sets: SetEntry[];
}

/**
 * Rappel pour la séance en cours : la ou les `n` (2 par défaut) séries de travail les plus lourdes
 * de la dernière séance qui contient cet exo (charge réelle, puis nombre de reps).
 * Les séances sans date passent avant toutes les séances datées (ordre du carnet).
 */
export function lastHeavySets(sessions: readonly Session[], exerciseId: string, n = 2): LastHeavySets | null {
  const ordered = [...sessions].sort(compareSessions);
  for (let i = ordered.length - 1; i >= 0; i--) {
    const s = ordered[i]!;
    const work = s.exercises
      .filter((e) => e.exerciseId === exerciseId)
      .flatMap((e) => e.sets)
      .filter((x) => x.kind === 'work' && (x.weight !== null || x.reps !== null));
    if (work.length === 0) continue;
    const rank = (x: SetEntry) => [x.weight ?? -1, x.reps ?? -1] as const;
    const top = [...work.entries()]
      .sort(([ai, a], [bi, b]) => rank(b)[0] - rank(a)[0] || rank(b)[1] - rank(a)[1] || ai - bi)
      .slice(0, Math.max(1, n))
      .sort(([ai], [bi]) => ai - bi)
      .map(([, x]) => x);
    return { sessionId: s.id, date: s.date, sets: top };
  }
  return null;
}

/** La meilleure série de travail de chaque exo : la plus lourde, puis celle qui a le plus de reps. */
export function topSets(sessions: readonly Session[]): Map<string, SetEntry> {
  const top = new Map<string, SetEntry>();
  for (const s of sessions) for (const e of s.exercises) for (const x of e.sets) {
    if (x.kind !== 'work' || (x.reps === null && x.weight === null) || x.reps === 0) continue;
    const t = top.get(e.exerciseId);
    const more = !t || (x.weight ?? 0) > (t.weight ?? 0) || ((x.weight ?? 0) === (t.weight ?? 0) && (x.reps ?? 0) > (t.reps ?? 0));
    if (more) top.set(e.exerciseId, x);
  }
  return top;
}

/** Les muscles tels qu'on les cherche : un groupe, puis son détail. */
export const MUSCLE_GROUPS = {
  back: ['lats', 'upper_back', 'traps', 'lower_back'],
  chest: ['chest'],
  shoulders: ['front_delts', 'side_delts', 'rear_delts'],
  arms: ['biceps', 'triceps', 'forearms'],
  legs: ['quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves'],
  core: ['abs'],
} as const satisfies Record<string, readonly Muscle[]>;
export type MuscleGroup = keyof typeof MUSCLE_GROUPS;
export const MUSCLE_GROUP_LABEL = { back: 'Back', chest: 'Chest', shoulders: 'Shoulders', arms: 'Arms', legs: 'Legs', core: 'Core' } as const satisfies Record<MuscleGroup, string>;
