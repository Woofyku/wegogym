/** Calendrier de l'année : une case par jour, séances et courses. Fonctions pures. */
import { addDays } from './planning';
import { weekStartOf } from './stats';
import type { Run, Session } from './types';

export interface YearDay {
  date: string;
  sessions: number;
  runs: number;
}
export interface YearMonth {
  /** YYYY-MM */
  key: string;
  /** Cases vides avant le 1er (semaine du lundi au dimanche). */
  offset: number;
  days: YearDay[];
  sessions: number;
  runs: number;
}
export interface YearView {
  months: YearMonth[];
  sessions: number;
  runs: number;
  km: number;
  /** Plus longue suite de semaines avec au moins une séance ou une course dans l'année. */
  bestStreak: number;
}

/** Années avec au moins une séance ou une course datée, de la plus récente à la plus ancienne. */
export function activeYears(sessions: readonly Session[], runs: readonly Run[]): string[] {
  return [...new Set([...sessions.flatMap((s) => (s.date ? [s.date.slice(0, 4)] : [])), ...runs.map((r) => r.date.slice(0, 4))])].sort().reverse();
}

export function yearView(year: string, sessions: readonly Session[], runs: readonly Run[]): YearView {
  const count = (dates: readonly string[]): Map<string, number> => {
    const m = new Map<string, number>();
    for (const d of dates) if (d.startsWith(`${year}-`)) m.set(d, (m.get(d) ?? 0) + 1);
    return m;
  };
  const gym = count(sessions.flatMap((s) => (s.date ? [s.date] : [])));
  const run = count(runs.map((r) => r.date));
  const months: YearMonth[] = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, '0')}`;
    const first = `${key}-01`;
    const days: YearDay[] = [];
    for (let d = first; d.startsWith(key); d = addDays(d, 1)) days.push({ date: d, sessions: gym.get(d) ?? 0, runs: run.get(d) ?? 0 });
    const offset = Math.round((Date.parse(`${first}T00:00:00Z`) - Date.parse(`${weekStartOf(first)}T00:00:00Z`)) / 86_400_000);
    return { key, offset, days, sessions: days.reduce((n, d) => n + d.sessions, 0), runs: days.reduce((n, d) => n + d.runs, 0) };
  });
  const weeks = [...new Set([...gym.keys(), ...run.keys()].map(weekStartOf))].sort();
  let bestStreak = 0;
  let streak = 0;
  weeks.forEach((w, i) => {
    streak = i > 0 && addDays(weeks[i - 1]!, 7) === w ? streak + 1 : 1;
    bestStreak = Math.max(bestStreak, streak);
  });
  return {
    months,
    sessions: months.reduce((n, m) => n + m.sessions, 0),
    runs: months.reduce((n, m) => n + m.runs, 0),
    km: Math.round(runs.filter((r) => r.date.startsWith(`${year}-`)).reduce((n, r) => n + (r.distanceKm ?? 0), 0) * 10) / 10,
    bestStreak,
  };
}
