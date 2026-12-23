/** Bilan d'une semaine, du lundi au dimanche, avec une seule chose à améliorer. Fonctions pures. */
import { weekIntakes } from './intakes';
import { mealFacts, weekMeals, type MealFacts, type MealWeek } from './meals';
import { periodReview, type PeriodReview } from './period';
import { addDays, quotaProgress, weekPlan, type QuotaProgress } from './planning';
import { plateaus, type Plateau } from './plateau';
import { runProgress } from './runs';
import type { BodyEntry, Exercise, Intake, Meal, Muscle, Plan, Playlist, Run, Session } from './types';

export type WeekTip =
  | { kind: 'sessions'; missing: number }
  | { kind: 'muscle'; muscle: Muscle }
  | { kind: 'protein' | 'veg'; done: number; total: number }
  | { kind: 'plateau'; plateau: Plateau }
  | { kind: 'creatine'; days: number }
  | { kind: 'runs'; missing: number }
  | { kind: 'none' };

export interface WeekReview extends PeriodReview {
  weekStart: string;
  /** Rien de noté cette semaine-là. */
  empty: boolean;
  quota: QuotaProgress | null;
  runTarget: number | null;
  meals: Pick<MealWeek, 'total' | 'byTag'>;
  facts: MealFacts;
  /** Jours déjà passés dans la semaine (7 pour une semaine finie). */
  days: number;
  /** Jours avec créatine ; null si elle n'est pas prise en ce moment. */
  creatine: number | null;
  whey: number;
  bodyWeight: { from: number | null; to: number } | null;
  /** À partir du dimanche ; null avant, la semaine n'est pas finie. */
  tip: WeekTip | null;
}

export interface WeekReviewInput {
  /** Un lundi. */
  weekStart: string;
  today: string;
  plan: Plan;
  sessions: readonly Session[];
  exercises: readonly Exercise[];
  playlists: readonly Playlist[];
  runs: readonly Run[];
  body: readonly BodyEntry[];
  meals: readonly Meal[];
  intakes: readonly Intake[];
}

/** Trop peu de repas notés : aucune conclusion. */
const ENOUGH_MEALS = 5;

/** La semaine à relire maintenant : celle-ci le dimanche, la précédente le lundi, sinon null. */
export function weekToReview(today: string, weekStart: string): string | null {
  if (today === addDays(weekStart, 6)) return weekStart;
  return today === weekStart ? addDays(weekStart, -7) : null;
}

export function weekReview(i: WeekReviewInput): WeekReview {
  const start = i.weekStart;
  const end = addDays(start, 6);
  const inWeek = (x: { date: string }): boolean => x.date >= start && x.date <= end;
  // muscles attendus : le planning de la semaine et ce qui a été travaillé les deux semaines d'avant
  const planned = new Set(weekPlan(i.plan, start).flatMap((d) => d.playlistIds));
  const p = periodReview({ ...i, start, end, prevStart: addDays(start, -7), lookStart: addDays(start, -14), playlists: i.playlists.filter((x) => planned.has(x.id)) });

  const week = weekMeals(i.meals, start);
  const meals = { total: week.total, byTag: week.byTag };
  const intakes = weekIntakes(i.intakes, start);
  const taken = intakes.filter((x) => x.creatine).length;
  const habit = i.intakes.some((x) => x.creatine && x.date >= addDays(start, -28) && x.date <= end);
  const whey = intakes.filter((x) => x.whey).length;

  const weights = i.body.filter((b) => b.weightKg !== null && b.date <= end && b.date >= addDays(start, -35)).sort((a, b) => a.date.localeCompare(b.date));
  const now = weights.filter(inWeek);
  const from = weights.filter((b) => b.date < start).at(-1) ?? (now.length > 1 ? now[0] : undefined);
  const quota = quotaProgress(i.plan, i.sessions, start);
  const runTarget = runProgress(i.plan, i.runs, start)?.target ?? null;

  const r: Omit<WeekReview, 'tip'> = {
    ...p,
    weekStart: start,
    empty: p.sessions + p.runs + week.days.length + taken + whey + now.length === 0,
    quota,
    runTarget,
    meals,
    facts: mealFacts(week.days.flatMap((d) => d.meals)),
    days: i.today > end ? 7 : Array.from({ length: 7 }, (_, d) => addDays(start, d)).filter((d) => d <= i.today).length,
    creatine: habit ? taken : null,
    whey,
    bodyWeight: now.length === 0 ? null : { from: from?.weightKg ?? null, to: now.at(-1)!.weightKg! },
  };
  return { ...r, tip: i.today < end || r.empty ? null : tipOf(r, i, end) };
}

/** Une seule chose, la plus utile d'abord. */
function tipOf(r: Omit<WeekReview, 'tip'>, i: WeekReviewInput, end: string): WeekTip {
  if (r.quota && r.quota.remaining > 0) return { kind: 'sessions', missing: r.quota.remaining };
  if (r.forgotten[0]) return { kind: 'muscle', muscle: r.forgotten[0] };
  const { total, byTag } = r.meals;
  if (total >= ENOUGH_MEALS && byTag.protein < total * 0.7) return { kind: 'protein', done: byTag.protein, total };
  const trained = new Set(i.sessions.filter((s) => s.date !== null && s.date >= i.weekStart && s.date <= end).flatMap((s) => s.exercises.map((e) => e.exerciseId)));
  const plateau = plateaus({ ...i, today: end }).find((x) => trained.has(x.exerciseId));
  if (plateau) return { kind: 'plateau', plateau };
  if (r.creatine !== null && r.creatine < 5) return { kind: 'creatine', days: r.creatine };
  if (total >= ENOUGH_MEALS && byTag.veg < total * 0.5) return { kind: 'veg', done: byTag.veg, total };
  if (r.runTarget !== null && r.runs < r.runTarget) return { kind: 'runs', missing: r.runTarget - r.runs };
  return { kind: 'none' };
}
