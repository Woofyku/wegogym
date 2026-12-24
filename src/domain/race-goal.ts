/** Objectif de course : une distance, un temps, une date si on veut ; et où on en est, semaine après semaine. Fonctions pures. */
import { addDays, weekdayOf } from './planning';
import { bestEstimate, STRETCH } from './run-insights';
import { isRealDate } from './runs';
import type { Plan, RaceGoal, Run } from './types';

export const RACE_KM: readonly number[] = [5, 10, 21.1, 42.2];
/** Entre le record du monde et la marche (s/km). */
const FASTEST = 150;
const SLOWEST = 900;
const WEEKS = 12;

/**
 * « 50 » = 50 min ; « 49:30 » = 49 min 30 ; « 1:45:00 » = 1 h 45.
 * « 1:45 » sur un semi ne peut pas être 1 min 45 : c'est 1 h 45. null si ce n'est pas un temps.
 */
export function parseRaceTime(text: string, km: number): number | null {
  const m = /^(\d{1,3})(?:[:h](\d{2}))?(?::(\d{2}))?$/.exec(text.trim().replace(/\s+/g, ''));
  if (!m) return null;
  const [a, b, c] = [Number(m[1]), m[2] === undefined ? null : Number(m[2]), m[3] === undefined ? null : Number(m[3])];
  if ((b ?? 0) > 59 || (c ?? 0) > 59) return null;
  if (b === null) return c === null ? a * 60 : null;
  if (c !== null) return a * 3600 + b * 60 + c;
  const short = a * 60 + b;
  return text.includes('h') || short < km * FASTEST ? a * 3600 + b * 60 : short;
}

export type RaceGoalResult = { ok: true; plan: Plan } | { ok: false; error: string };

export function setRaceGoal(plan: Plan, goal: RaceGoal | null, today: string): RaceGoalResult {
  const { raceGoal: _old, ...rest } = plan;
  if (goal === null) return { ok: true, plan: rest };
  if (!RACE_KM.includes(goal.km)) return { ok: false, error: 'Unknown distance.' };
  const pace = goal.seconds / goal.km;
  if (!Number.isInteger(goal.seconds) || pace < FASTEST || pace > SLOWEST) return { ok: false, error: 'Check the time: for example 49:30 or 1:45:00.' };
  if (goal.date !== null && !isRealDate(goal.date)) return { ok: false, error: 'Enter a real date.' };
  if (goal.date !== null && goal.date < today) return { ok: false, error: 'The race date is in the past.' };
  return { ok: true, plan: { ...rest, raceGoal: { ...goal } } };
}

export interface RaceProgress {
  goal: RaceGoal;
  /** Temps qu'on peut viser aujourd'hui ; null sans course récente assez longue. */
  estimate: { run: Run; seconds: number } | null;
  /** Secondes à gagner (0 ou moins : l'objectif est à portée). */
  gap: number | null;
  /** Jours avant la course (0 = aujourd'hui) ; null sans date. */
  daysLeft: number | null;
  /** Allure à tenir, en s/km. */
  pace: number;
  /** Distance minimale d'une course pour pouvoir estimer. */
  minKm: number;
  /** Estimation à la fin de chaque semaine, de la plus ancienne à aujourd'hui. */
  points: { date: string; seconds: number }[];
}

export function raceProgress(goal: RaceGoal, runs: readonly Run[], today: string): RaceProgress {
  const at = (day: string) => bestEstimate(runs, goal.km, day);
  const lastSunday = addDays(today, -weekdayOf(today) - 1);
  const days = [...Array.from({ length: WEEKS - 1 }, (_, i) => addDays(lastSunday, -7 * (WEEKS - 2 - i))), today];
  const estimate = at(today);
  return {
    goal,
    estimate,
    gap: estimate && estimate.seconds - goal.seconds,
    daysLeft: goal.date === null ? null : Math.round((Date.parse(goal.date) - Date.parse(today)) / 86_400_000),
    pace: Math.round(goal.seconds / goal.km),
    minKm: Math.max(3, Math.ceil((goal.km / STRETCH) * 10) / 10),
    points: days.flatMap((date) => { const e = at(date); return e ? [{ date, seconds: e.seconds }] : []; }),
  };
}
