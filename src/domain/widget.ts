/** Ce que l'appli Android montre dans ses widgets, et rien de plus : ni poids du corps, ni nom, ni historique. */
import { dayFacts, type DayTarget } from './nutrition';
import { addDays, plannedFor, quotaProgress, sanitizePlan, trainingDays } from './planning';
import { weekStartOf } from './stats';
import type { Intake, Meal, Plan, Playlist, Session } from './types';

export const WIDGET_VERSION = 1;
/** Le widget avance seul d'un jour à l'autre, appli fermée, pendant ce temps-là. */
export const WIDGET_DAYS = 14;

export interface WidgetState {
  v: typeof WIDGET_VERSION;
  lang: 'fr' | 'en';
  today: string;
  /** Séance commencée, pas finie. */
  active: string | null;
  /** Séances à venir, la plus proche d'abord ; celles déjà faites n'y sont pas. */
  next: { date: string; title: string; exercises: number }[];
  /** `days` : du lundi au dimanche, fait (2), prévu (1) ou rien (0). */
  week: { start: string; days: number[]; done: number; goal: number };
  food: { kcal: number; protein: number; kcalGoal: number | null; proteinGoal: number | null };
}

const TITLE_MAX = 60;

export function widgetState(i: { plan: Plan; playlists: readonly Playlist[]; sessions: readonly Session[]; active: Session | null; meals: readonly Meal[]; intakes: readonly Intake[]; target: DayTarget | null; lang: 'fr' | 'en'; today: string }): WidgetState {
  const { today } = i;
  const names = new Map(i.playlists.map((p) => [p.id, p]));
  const plan = sanitizePlan(i.plan, [...names.keys()]);
  const done = i.sessions.filter((s) => s.date !== null && s.date <= today);
  const next = Array.from({ length: WIDGET_DAYS }, (_, d) => addDays(today, d)).flatMap((date) =>
    plannedFor(plan, date)
      .filter((id) => !done.some((s) => s.date === date && s.playlistId === id))
      .map((id) => ({ date, title: names.get(id)!.name.slice(0, TITLE_MAX), exercises: names.get(id)!.slots.length })));
  const start = weekStartOf(today);
  const open = trainingDays(plan, start) ?? [];
  const days = Array.from({ length: 7 }, (_, d) => {
    const date = addDays(start, d);
    return done.some((s) => s.date === date) ? 2 : open.includes(d) || plannedFor(plan, date).length > 0 ? 1 : 0;
  });
  const quota = quotaProgress(plan, done, start);
  const food = dayFacts(i.meals, today, i.intakes);
  return {
    v: WIDGET_VERSION,
    lang: i.lang,
    today,
    active: i.active ? i.active.title.slice(0, TITLE_MAX) : null,
    next,
    week: { start, days, done: quota?.done ?? days.filter((x) => x === 2).length, goal: quota?.target ?? 0 },
    food: { kcal: Math.round(food.kcal), protein: Math.round(food.protein), kcalGoal: i.target ? Math.round(i.target.kcal) : null, proteinGoal: i.target ? Math.round(i.target.protein) : null },
  };
}
