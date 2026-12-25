/**
 * Récapitulatifs et séries pour l'écran d'accueil, l'historique et les graphiques.
 * Fonctions pures : aucune donnée brute n'est affichée telle quelle, on calcule des résumés.
 */
import { addDays, nextPlanned, quotaProgress, sanitizePlan, weekProgress, type QuotaProgress, type WeekProgress } from './planning';
import { defaultStep, suggestNext, type Suggestion } from './progression';
import { sessionDurationMin } from './session-builder';
import {
  ALL_MUSCLES,
  compareSessions,
  exerciseHistory,
  lastHeavySets,
  setVolume,
  weekStartOf,
  type ExerciseSessionStats,
} from './stats';
import type { Exercise, Muscle, Plan, Playlist, Run, Session, SetEntry } from './types';
import { playlistOf } from './playlist-editor';
import { runProgress, type RunProgress } from './runs';

const r1 = (n: number): number => Math.round(n * 10) / 10;
const r2 = (n: number): number => Math.round(n * 100) / 100;
/* ------------------------------------------------------------------ recap */

export interface RecordHit {
  exerciseId: string;
  kind: 'weight' | 'e1rm';
  value: number;
  previous: number;
}

export interface SessionRecap {
  durationMin: number | null;
  exerciseCount: number;
  workSets: number;
  /** Volume en kg (poids poulie inclus), warm-up exclu. */
  volume: number;
  /** Muscles principaux travaillés, avec le nombre de séries, du plus au moins sollicité. */
  muscles: { muscle: Muscle; sets: number }[];
  /** Records battus par rapport à l'historique (jamais pour une première fois). */
  records: RecordHit[];
  vsPrevious: { sessionId: string; date: string; volumeDelta: number; volumePct: number | null; setsDelta: number } | null;
}

function totals(s: Session): { workSets: number; volume: number } {
  let workSets = 0;
  let volume = 0;
  for (const e of s.exercises) {
    for (const x of e.sets) {
      if (x.kind !== 'work') continue;
      workSets += 1;
      volume += setVolume(x);
    }
  }
  return { workSets, volume: r2(volume) };
}

/** Tout ce qui a été fait avant une séance datée, carnets sans date compris : les vrais meilleurs poids y sont. */
const everBefore = (s: Session, history: readonly Session[]): Session[] => (s.date === null ? [] : history.filter((h) => h.id !== s.id && compareSessions(h, s) < 0));

/** Séances datées strictement antérieures à `s`. */
function priorTo(s: Session, history: readonly Session[]): Session[] {
  if (s.date === null) return [];
  return history.filter((h) => h.id !== s.id && h.date !== null && compareSessions(h, s) < 0);
}

function recordsOf(s: Session, prior: readonly Session[]): RecordHit[] {
  const out: RecordHit[] = [];
  for (const e of s.exercises) {
    const before = exerciseHistory(prior as Session[], e.exerciseId);
    if (before.length === 0) continue;
    const cur = exerciseHistory([s], e.exerciseId)[0];
    if (!cur) continue;
    const prevTop = Math.max(0, ...before.map((b) => b.topWeight ?? 0));
    const prevE1 = Math.max(0, ...before.map((b) => b.bestE1RM ?? 0));
    if (cur.topWeight !== null && prevTop > 0 && cur.topWeight > prevTop + 1e-9) {
      out.push({ exerciseId: e.exerciseId, kind: 'weight', value: r2(cur.topWeight), previous: r2(prevTop) });
    }
    if (cur.bestE1RM !== null && prevE1 > 0 && cur.bestE1RM > prevE1 + 1e-9) {
      out.push({ exerciseId: e.exerciseId, kind: 'e1rm', value: r2(cur.bestE1RM), previous: r2(prevE1) });
    }
  }
  return out;
}

export function sessionRecap(s: Session, exercises: readonly Exercise[], history: readonly Session[]): SessionRecap {
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const { workSets, volume } = totals(s);
  const sets = new Map<Muscle, number>();
  for (const e of s.exercises) {
    const m = byId.get(e.exerciseId)?.muscle;
    if (!m) continue;
    const n = e.sets.filter((x) => x.kind === 'work').length;
    if (n > 0) sets.set(m, (sets.get(m) ?? 0) + n);
  }
  const muscles = [...sets]
    .map(([muscle, n]) => ({ muscle, sets: n }))
    .sort((a, b) => b.sets - a.sets || ALL_MUSCLES.indexOf(a.muscle) - ALL_MUSCLES.indexOf(b.muscle));

  const prior = priorTo(s, history);
  let vsPrevious: SessionRecap['vsPrevious'] = null;
  if (s.playlistId !== null) {
    const prev = prior.filter((h) => h.playlistId === s.playlistId).sort(compareSessions).at(-1);
    if (prev && prev.date !== null) {
      const t = totals(prev);
      vsPrevious = {
        sessionId: prev.id,
        date: prev.date,
        volumeDelta: r2(volume - t.volume),
        volumePct: t.volume > 0 ? r1(((volume - t.volume) / t.volume) * 100) : null,
        setsDelta: workSets - t.workSets,
      };
    }
  }
  return {
    durationMin: sessionDurationMin(s),
    exerciseCount: s.exercises.length,
    workSets,
    volume,
    muscles,
    records: recordsOf(s, everBefore(s, history)),
    vsPrevious,
  };
}

/* ------------------------------------------------- face à la dernière fois */

export interface ExerciseChange {
  exerciseId: string;
  /** Meilleure série de travail de la séance. */
  now: SetEntry;
  trend: 'up' | 'same' | 'down' | 'new';
  /** Écart avec la dernière fois : en kilos, ou en reps quand le poids n'a pas bougé. */
  by: { unit: 'kg' | 'reps'; value: number } | null;
}
export interface SessionComparison {
  previous: { id: string; date: string | null };
  changes: ExerciseChange[];
}

/** La série la plus lourde, puis celle qui a le plus de reps. */
function bestSet(sets: readonly SetEntry[]): SetEntry | null {
  const work = sets.filter((x) => x.kind === 'work' && (x.weight !== null || x.reps !== null));
  return work.reduce<SetEntry | null>((best, x) => {
    if (!best) return x;
    const kg = (x.weight ?? 0) - (best.weight ?? 0);
    return kg > 0 || (kg === 0 && (x.reps ?? 0) > (best.reps ?? 0)) ? x : best;
  }, null);
}

/** Chaque exo face à la même séance d'avant (même playlist, carnets compris). null s'il n'y en a pas. */
export function compareWithPrevious(s: Session, history: readonly Session[], playlists: readonly Playlist[]): SessionComparison | null {
  const list = playlistOf(s, playlists)?.id ?? s.playlistId;
  if (!list) return null;
  const previous = history
    .filter((h) => h.id !== s.id && (playlistOf(h, playlists)?.id ?? h.playlistId) === list && compareSessions(h, s) < 0)
    .sort(compareSessions)
    .at(-1);
  if (!previous) return null;
  const changes = s.exercises.flatMap((e): ExerciseChange[] => {
    const now = bestSet(e.sets);
    if (!now) return [];
    const before = bestSet(previous.exercises.filter((x) => x.exerciseId === e.exerciseId).flatMap((x) => x.sets));
    if (!before) return [{ exerciseId: e.exerciseId, now, trend: 'new', by: null }];
    const kg = r2((now.weight ?? 0) - (before.weight ?? 0));
    const reps = now.reps !== null && before.reps !== null ? now.reps - before.reps : 0;
    const by = kg !== 0 ? { unit: 'kg' as const, value: kg } : reps !== 0 ? { unit: 'reps' as const, value: reps } : null;
    return [{ exerciseId: e.exerciseId, now, trend: !by ? 'same' : by.value > 0 ? 'up' : 'down', by }];
  });
  return changes.length > 0 ? { previous: { id: previous.id, date: previous.date }, changes } : null;
}

/** Ce qui était connu le jour de la séance : une séance ajoutée après coup ne se compare pas au futur. */
export const upTo = (history: readonly Session[], s: Pick<Session, 'date'>): Session[] =>
  history.filter((h) => h.date === null || s.date === null || h.date <= s.date);

/* ------------------------------------------------------------ historique */

export interface SessionFilter {
  /** undefined = toutes ; null = séances libres (sans playlist) ; sinon une playlist. */
  playlistId?: string | null;
  exerciseId?: string;
  /** Bornes incluses (YYYY-MM-DD). Les séances sans date sont exclues dès qu'une borne est donnée. */
  from?: string;
  to?: string;
}

export function filterSessions(sessions: readonly Session[], f: SessionFilter): Session[] {
  return sessions.filter((s) => {
    if (f.playlistId !== undefined && s.playlistId !== f.playlistId) return false;
    if (f.exerciseId !== undefined && !s.exercises.some((e) => e.exerciseId === f.exerciseId)) return false;
    if (f.from !== undefined && (s.date === null || s.date < f.from)) return false;
    if (f.to !== undefined && (s.date === null || s.date > f.to)) return false;
    return true;
  });
}

/* ---------------------------------------------------------------- graphes */

export interface SeriesPoint {
  sessionId: string;
  date: string | null;
  topWeight: number | null;
  e1rm: number | null;
  volume: number;
  workSets: number;
}

export interface ExerciseSeries {
  /** Un point par séance ; anciennes notes (sans date) d'abord. */
  points: SeriesPoint[];
  /** Évolution de la charge max entre la première et la dernière séance datée. */
  change: { from: number; to: number; pct: number } | null;
}

export function exerciseSeries(sessions: readonly Session[], exerciseId: string): ExerciseSeries {
  const stats: ExerciseSessionStats[] = exerciseHistory(sessions as Session[], exerciseId);
  const points = stats.map((h) => ({
    sessionId: h.sessionId,
    date: h.date,
    topWeight: h.topWeight,
    e1rm: h.bestE1RM === null ? null : r2(h.bestE1RM),
    volume: h.volume,
    workSets: h.workSets,
  }));
  const dated = points.filter((p) => p.date !== null && p.topWeight !== null);
  let change: ExerciseSeries['change'] = null;
  if (dated.length >= 2) {
    const from = dated[0]!.topWeight as number;
    const to = dated[dated.length - 1]!.topWeight as number;
    if (from > 0) change = { from, to, pct: r1(((to - from) / from) * 100) };
  }
  return { points, change };
}

export interface WeekStat {
  weekStart: string;
  sessions: number;
  sets: number;
  volume: number;
  byMuscle: Record<Muscle, number>;
}

export function weeklySeries(
  sessions: readonly Session[],
  exercises: readonly Exercise[],
  endWeekStart: string,
  weeks: number,
): WeekStat[] {
  if (weekStartOf(endWeekStart) !== endWeekStart) throw new RangeError(`${endWeekStart} is not a Monday`);
  if (!Number.isInteger(weeks) || weeks < 1 || weeks > 156) throw new RangeError('Invalid number of weeks (1 to 156).');
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const empty = (): Record<Muscle, number> => Object.fromEntries(ALL_MUSCLES.map((m) => [m, 0])) as Record<Muscle, number>;
  const out: WeekStat[] = Array.from({ length: weeks }, (_, i) => ({
    weekStart: addDays(endWeekStart, -7 * (weeks - 1 - i)),
    sessions: 0,
    sets: 0,
    volume: 0,
    byMuscle: empty(),
  }));
  const index = new Map(out.map((w, i) => [w.weekStart, i]));
  for (const s of sessions) {
    if (s.date === null) continue;
    const w = out[index.get(weekStartOf(s.date)) ?? -1];
    if (!w) continue;
    w.sessions += 1;
    for (const e of s.exercises) {
      const ex = byId.get(e.exerciseId);
      for (const x of e.sets) {
        if (x.kind !== 'work') continue;
        w.sets += 1;
        w.volume += setVolume(x);
        if (ex?.muscle) w.byMuscle[ex.muscle] += 1;
      }
    }
  }
  for (const w of out) w.volume = r2(w.volume);
  return out;
}

/** Séries par muscle sur la période, du plus au moins travaillé (muscles à zéro omis). */
export function muscleBalance(weeks: readonly WeekStat[]): { muscle: Muscle; sets: number }[] {
  const total = new Map<Muscle, number>();
  for (const w of weeks) for (const m of ALL_MUSCLES) total.set(m, (total.get(m) ?? 0) + w.byMuscle[m]);
  return ALL_MUSCLES.map((muscle) => ({ muscle, sets: total.get(muscle) ?? 0 }))
    .filter((x) => x.sets > 0)
    .sort((a, b) => b.sets - a.sets || ALL_MUSCLES.indexOf(a.muscle) - ALL_MUSCLES.indexOf(b.muscle));
}

export interface MuscleFrequency {
  muscle: Muscle;
  /** Séances où ce muscle est le muscle principal d'un exo (avec au moins une série de travail). */
  sessions: number;
  /** Séries de travail sur ce muscle (principal). */
  sets: number;
  /** Séances où il n'a travaillé qu'en muscle secondaire. */
  indirect: number;
}

/** Combien de fois chaque muscle est travaillé dans la semaine (séances, séries, travail indirect). */
export function weeklyMuscleFrequency(sessions: readonly Session[], exercises: readonly Exercise[], weekStart: string): MuscleFrequency[] {
  if (weekStart !== weekStartOf(weekStart)) throw new RangeError(`${weekStart} is not a Monday`);
  const end = addDays(weekStart, 6);
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const acc = new Map<Muscle, MuscleFrequency>();
  const get = (m: Muscle): MuscleFrequency => {
    let v = acc.get(m);
    if (!v) acc.set(m, (v = { muscle: m, sessions: 0, sets: 0, indirect: 0 }));
    return v;
  };
  for (const s of sessions) {
    if (s.date === null || s.date < weekStart || s.date > end) continue;
    const direct = new Set<Muscle>();
    const secondary = new Set<Muscle>();
    for (const e of s.exercises) {
      const ex = byId.get(e.exerciseId);
      const n = e.sets.filter((x) => x.kind === 'work').length;
      if (!ex || n === 0) continue;
      if (ex.muscle) {
        direct.add(ex.muscle);
        get(ex.muscle).sets += n;
      }
      for (const m of ex.secondary) secondary.add(m);
    }
    for (const m of direct) get(m).sessions += 1;
    for (const m of secondary) if (!direct.has(m)) get(m).indirect += 1;
  }
  return [...acc.values()].sort(
    (a, b) => b.sessions - a.sessions || b.sets - a.sets || b.indirect - a.indirect || ALL_MUSCLES.indexOf(a.muscle) - ALL_MUSCLES.indexOf(b.muscle),
  );
}

export interface WeekDetail {
  weekStart: string;
  sessions: { session: Session; recap: SessionRecap }[];
  totals: { sessions: number; sets: number; volume: number };
}

/** Récap des séances d'une semaine : ouvert quand on clique sur une barre du graphique. */
export function weekDetail(sessions: readonly Session[], exercises: readonly Exercise[], weekStart: string): WeekDetail {
  if (weekStart !== weekStartOf(weekStart)) throw new RangeError(`${weekStart} is not a Monday`);
  const end = addDays(weekStart, 6);
  const inWeek = sessions.filter((s) => s.date !== null && s.date >= weekStart && s.date <= end).sort(compareSessions);
  const rows = inWeek.map((session) => ({ session, recap: sessionRecap(session, exercises, sessions) }));
  return {
    weekStart,
    sessions: rows,
    totals: {
      sessions: rows.length,
      sets: rows.reduce((n, r) => n + r.recap.workSets, 0),
      volume: r2(rows.reduce((n, r) => n + r.recap.volume, 0)),
    },
  };
}

/* ----------------------------------------------------------------- accueil */

/** Un exercice de la prochaine séance, tel qu'il s'affiche sur l'accueil. */
export interface NextWorkoutItem {
  exerciseId: string;
  name: string;
  muscle: Muscle | null;
  /** Les 2 séries de travail les plus lourdes de la dernière fois (vide si jamais fait). */
  lastSets: SetEntry[];
  lastDate: string | null;
  /** Ce que la progression conseille aujourd'hui (null si jamais fait). */
  suggestion: { action: Suggestion['action']; weight: number | null; reps: number | null } | null;
}

/** Combien d'exercices de la prochaine séance montrer sur l'accueil. */
export const NEXT_PREVIEW_COUNT = 3;

export interface HomeSummary {
  next: { date: string; playlistId: string; playlistName: string; isToday: boolean } | null;
  weekStart: string;
  week: WeekProgress;
  sessionsThisWeek: number;
  volumeThisWeek: number;
  volumeLastWeek: number;
  volumeChangePct: number | null;
  lastSession: { id: string; title: string; date: string; recap: SessionRecap } | null;
  /** Les premiers exercices de la prochaine séance, pour savoir ce qui m'attend. */
  nextPreview: NextWorkoutItem[];
  /** Exos de la prochaine séance où la progression conseille d'augmenter la charge. */
  toIncrease: { exerciseId: string; name: string; weight: number | null; reps: number | null; reason: string }[];
  recentRecords: (RecordHit & { date: string; sessionId: string })[];
  /** Séances faites cette semaine par rapport au quota (ou aux séances prévues). */
  quota: QuotaProgress | null;
  /** Combien de fois chaque muscle est travaillé cette semaine. */
  muscleFrequency: MuscleFrequency[];
  /** Courses de la semaine par rapport à l'objectif. */
  runs: RunProgress | null;
}

export interface HomeInput {
  plan: Plan;
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  playlists: readonly Playlist[];
  /** Courses à pied (facultatif). */
  runs?: readonly Run[];
  today: string;
}

export function homeSummary(input: HomeInput): HomeSummary {
  const { sessions, exercises, playlists, today } = input;
  const plan = sanitizePlan(input.plan, playlists.map((p) => p.id));
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const weekStart = weekStartOf(today);

  const n = nextPlanned(plan, today, sessions);
  const next = n
    ? {
        date: n.date,
        playlistId: n.playlistId,
        playlistName: playlists.find((p) => p.id === n.playlistId)?.name ?? n.playlistId,
        isToday: n.date === today,
      }
    : null;

  const week = weekProgress(plan, sessions, weekStart, today);
  const [lastWeek, thisWeek] = weeklySeries(sessions, exercises, weekStart, 2) as [WeekStat, WeekStat];
  const volumeChangePct = lastWeek.volume > 0 ? r1(((thisWeek.volume - lastWeek.volume) / lastWeek.volume) * 100) : null;

  const dated = sessions.filter((s) => s.date !== null && s.date <= today).sort(compareSessions);
  const last = dated.at(-1);
  const lastSession = last
    ? { id: last.id, title: last.title, date: last.date as string, recap: sessionRecap(last, exercises, sessions) }
    : null;

  const toIncrease: HomeSummary['toIncrease'] = [];
  const nextPreview: NextWorkoutItem[] = [];
  const playlist = next ? playlists.find((p) => p.id === next.playlistId) : undefined;
  if (playlist) {
    const ordered = [...sessions].sort(compareSessions);
    for (const slot of playlist.slots) {
      const ex = slot.exerciseIds.map((id) => byId.get(id)).find((e): e is Exercise => !!e);
      if (!ex) continue;
      const lastTime = ordered.filter((s) => s.exercises.some((e) => e.exerciseId === ex.id)).at(-1);
      const lastSets = lastTime?.exercises.find((e) => e.exerciseId === ex.id)?.sets;
      const sug = lastSets ? suggestNext({ lastSets, steps: ex.weightSteps, step: defaultStep(ex.equipment) }) : null;
      if (sug?.action === 'increase') {
        toIncrease.push({ exerciseId: ex.id, name: ex.name, weight: sug.weight, reps: sug.reps, reason: sug.reason });
      }
      if (nextPreview.length < NEXT_PREVIEW_COUNT) {
        const heavy = lastHeavySets(sessions, ex.id);
        nextPreview.push({
          exerciseId: ex.id,
          name: ex.name,
          muscle: ex.muscle,
          lastSets: heavy?.sets ?? [],
          lastDate: heavy?.date ?? null,
          suggestion: sug ? { action: sug.action, weight: sug.weight, reps: sug.reps } : null,
        });
      }
    }
  }

  const since = addDays(today, -30);
  const recentRecords: HomeSummary['recentRecords'] = [];
  for (const s of dated.filter((x) => (x.date as string) >= since)) {
    for (const r of recordsOf(s, priorTo(s, sessions))) {
      recentRecords.push({ ...r, date: s.date as string, sessionId: s.id });
    }
  }
  recentRecords.sort((a, b) => b.date.localeCompare(a.date) || a.exerciseId.localeCompare(b.exerciseId));

  return {
    next,
    weekStart,
    week,
    sessionsThisWeek: thisWeek.sessions,
    volumeThisWeek: thisWeek.volume,
    volumeLastWeek: lastWeek.volume,
    volumeChangePct,
    lastSession,
    nextPreview,
    toIncrease,
    recentRecords: recentRecords.slice(0, 5),
    quota: quotaProgress(plan, sessions, weekStart),
    muscleFrequency: weeklyMuscleFrequency(sessions, exercises, weekStart),
    runs: runProgress(plan, input.runs ?? [], weekStart),
  };
}

