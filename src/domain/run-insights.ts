/**
 * Ce que les courses racontent : forme à cardio égal, temps sur 5 et 10 km, régularité, effet des séances jambes.
 * Fonctions pures ; null quand il n'y a pas assez de courses pour dire quelque chose d'honnête.
 */
import { addDays } from './planning';
import { paceSec } from './runs';
import type { Exercise, Muscle, Run, Session } from './types';

/** Plus court, l'allure et le cœur ne disent rien de stable. */
const MIN_KM = 3;
/** Plus vite que ça, c'est une faute de frappe ou un GPS perdu (s/km). */
const IMPOSSIBLE = 150;
const usable = (r: Run): boolean => r.distanceKm !== null && r.distanceKm >= MIN_KM && (paceSec(r) ?? 0) >= IMPOSSIBLE;
const oldestFirst = (a: Run, b: Run): number => a.date.localeCompare(b.date) || a.id.localeCompare(b.id);

/* ---------------------------------------------------------------- forme */

export interface Fitness {
  /** Cœur de référence, en bpm. */
  hr: number;
  /** Allure ramenée à ce cœur, de la plus ancienne à la plus récente. */
  points: { run: Run; pace: number }[];
  /** 4 dernières semaines contre les 4 d'avant, en s/km (négatif = plus rapide) ; null sans rien à comparer. */
  change: number | null;
}

const FITNESS_RUNS = 40;

/** Allure à cardio égal : à cœur proche, la vitesse suit le cœur. On écarte les courses trop loin du cœur habituel. */
export function fitness(runs: readonly Run[], today: string): Fitness | null {
  const withHr = runs.filter((r) => usable(r) && r.detail?.avgHr != null).sort(oldestFirst).slice(-FITNESS_RUNS);
  if (withHr.length < 2) return null;
  const sorted = withHr.map((r) => r.detail!.avgHr!).sort((a, b) => a - b);
  const hr = Math.round(sorted[Math.floor(sorted.length / 2)]! / 5) * 5;
  const points = withHr.filter((r) => Math.abs(r.detail!.avgHr! - hr) <= hr * 0.15).map((run) => ({ run, pace: Math.round((paceSec(run)! * run.detail!.avgHr!) / hr) }));
  if (points.length < 2) return null;
  const mean = (from: number, to: number): number | null => {
    const l = points.filter((p) => p.run.date > addDays(today, -from) && p.run.date <= addDays(today, -to));
    return l.length === 0 ? null : l.reduce((n, p) => n + p.pace * p.run.distanceKm!, 0) / l.reduce((n, p) => n + p.run.distanceKm!, 0);
  };
  const now = mean(28, 0);
  const before = mean(56, 28);
  return { hr, points, change: now === null || before === null ? null : Math.round(now - before) };
}

/* ------------------------------------------------------- 5 et 10 km */

export interface RaceTime {
  km: number;
  /** Ce qu'on peut viser aujourd'hui, d'après les 3 derniers mois. */
  estimate: { run: Run; seconds: number } | null;
  /** Meilleur temps vraiment couru. */
  best: { run: Run; seconds: number } | null;
}

const RECENT_DAYS = 90;
/** Formule de Riegel : on ralentit un peu quand la distance augmente. */
const riegel = (seconds: number, from: number, to: number): number => seconds * (to / from) ** 1.06;
/** Au-delà de ce rapport de distance, l'estimation ne vaut plus rien. */
export const STRETCH = 2.5;

/** Temps de `km` kilomètres dans cette course : les plus rapides d'affilée, ou la course entière si elle fait la distance. */
function timeOver(r: Run, km: number): number | null {
  const splits = r.detail?.splits ?? [];
  let best = Infinity;
  if (Number.isInteger(km)) for (let i = 0; i + km <= splits.length; i++) best = Math.min(best, splits.slice(i, i + km).reduce((a, b) => a + b, 0));
  if (r.distanceKm! >= km && r.distanceKm! <= km * 1.05) best = Math.min(best, (r.durationMin! * 60 * km) / r.distanceKm!);
  return best >= km * IMPOSSIBLE && best < Infinity ? Math.round(best) : null;
}

/** Le temps qu'on pouvait viser ce jour-là, d'après les 3 mois d'avant. */
export function bestEstimate(runs: readonly Run[], km: number, day: string): RaceTime['estimate'] {
  const since = addDays(day, -RECENT_DAYS);
  let out: RaceTime['estimate'] = null;
  for (const run of runs.filter((r) => r.date > since && r.date <= day && usable(r)).sort(oldestFirst)) {
    const guess = run.distanceKm! * STRETCH >= km ? Math.round(riegel(run.durationMin! * 60, run.distanceKm!, km)) : Infinity;
    const seconds = Math.min(guess, timeOver(run, km) ?? Infinity);
    if (seconds < (out?.seconds ?? Infinity)) out = { run, seconds };
  }
  return out;
}

export function raceTimes(runs: readonly Run[], today: string): RaceTime[] {
  const list = runs.filter(usable).sort(oldestFirst);
  return [5, 10].map((km) => {
    const out: RaceTime = { km, estimate: bestEstimate(list, km, today), best: null };
    for (const run of list) {
      const real = timeOver(run, km);
      if (real !== null && real < (out.best?.seconds ?? Infinity)) out.best = { run, seconds: real };
    }
    return out;
  }).filter((x) => x.estimate !== null || x.best !== null);
}

/* ------------------------------------------------------- régularité */

export type PacingKind = 'steady' | 'fade' | 'strong';
export interface Pacing {
  kind: PacingKind;
  /** Écart entre les deux moitiés, en s/km. */
  seconds: number;
}

const STEADY = 0.025;
/** Au-delà (mètres de montée par km), c'est la côte qui décide, pas la gestion de l'effort. */
const HILLY = 15;
const mean = (l: readonly number[]): number => l.reduce((a, b) => a + b, 0) / l.length;

/** Première moitié contre seconde moitié (le kilomètre du milieu ne compte pas). */
export function pacing(r: Run): Pacing | null {
  const splits = r.detail?.splits ?? [];
  if (splits.length < 3 || (r.detail?.elevationM ?? 0) > HILLY * splits.length) return null;
  const half = Math.floor(splits.length / 2);
  const first = mean(splits.slice(0, half));
  const diff = mean(splits.slice(-half)) - first;
  return { kind: Math.abs(diff) <= first * STEADY ? 'steady' : diff > 0 ? 'fade' : 'strong', seconds: Math.round(Math.abs(diff)) };
}

const PACING_RUNS = 10;
/** Compte des dernières courses de chaque sorte ; null en dessous de 3. */
export function pacingSummary(runs: readonly Run[]): Record<PacingKind, number> | null {
  const kinds = [...runs].sort(oldestFirst).flatMap((r) => pacing(r)?.kind ?? []).slice(-PACING_RUNS);
  if (kinds.length < 3) return null;
  const count = (k: PacingKind): number => kinds.filter((x) => x === k).length;
  return { steady: count('steady'), fade: count('fade'), strong: count('strong') };
}

/* ------------------------------------------------- séances jambes */

const LEGS: ReadonlySet<Muscle> = new Set(['quads', 'hamstrings', 'glutes', 'calves', 'adductors', 'abductors']);
const LEG_SETS = 3;

/** Jours où une séance a vraiment travaillé les jambes. */
export function legDays(sessions: readonly Session[], exercises: readonly Exercise[]): Set<string> {
  const legs = new Set(exercises.filter((e) => e.muscle !== null && LEGS.has(e.muscle)).map((e) => e.id));
  const days = new Set<string>();
  for (const s of sessions) {
    if (s.date === null) continue;
    const sets = s.exercises.reduce((n, e) => n + (legs.has(e.exerciseId) ? e.sets.filter((x) => x.kind === 'work' && (x.reps !== null || x.weight !== null)).length : 0), 0);
    if (sets >= LEG_SETS) days.add(s.date);
  }
  return days;
}

export interface LegsEffect {
  /** Allure moyenne le lendemain d'une séance jambes, et jambes reposées. */
  after: number;
  rested: number;
  runs: number;
}

const LEGS_DAYS = 180;
const LEGS_RUNS = 3;

export function legsEffect(runs: readonly Run[], days: ReadonlySet<string>, today: string): LegsEffect | null {
  const recent = runs.filter((r) => usable(r) && r.date > addDays(today, -LEGS_DAYS) && r.date <= today);
  const after = recent.filter((r) => days.has(addDays(r.date, -1)));
  // reposées : rien le jour même ni les deux jours d'avant
  const rested = recent.filter((r) => ![0, -1, -2].some((n) => days.has(addDays(r.date, n))));
  if (after.length < LEGS_RUNS || rested.length < LEGS_RUNS) return null;
  const pace = (l: readonly Run[]): number => paceSec({ distanceKm: l.reduce((n, r) => n + r.distanceKm!, 0), durationMin: l.reduce((n, r) => n + r.durationMin!, 0) })!;
  return { after: pace(after), rested: pace(rested), runs: after.length };
}
