/** Bilan d'un mois : séances, muscles oubliés, progrès. Fonctions pures. */
import { periodReview, type PeriodReview } from './period';
import type { BodyEntry, Exercise, Playlist, Run, Session } from './types';

/** « 2026-11 » */
export type MonthKey = string;
export const isMonthKey = (m: string): boolean => /^\d{4}-(0[1-9]|1[0-2])$/.test(m);
export const monthOf = (dateISO: string): MonthKey => dateISO.slice(0, 7);
export function shiftMonth(m: MonthKey, n: number): MonthKey {
  const [y, mo] = m.split('-').map(Number) as [number, number];
  const t = y * 12 + (mo - 1) + n;
  return `${String(Math.floor(t / 12)).padStart(4, '0')}-${String((t % 12) + 1).padStart(2, '0')}`;
}

export interface MonthReview extends PeriodReview {
  month: MonthKey;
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

/** Mois qui contiennent au moins une séance datée ou une course, du plus récent au plus ancien. */
export function activeMonths(sessions: readonly Session[], runs: readonly Run[]): MonthKey[] {
  return [...new Set([...sessions.flatMap((s) => (s.date ? [monthOf(s.date)] : [])), ...runs.map((r) => monthOf(r.date))])].sort().reverse();
}

export function monthReview(i: MonthInput): MonthReview {
  const first = (n: number): string => `${shiftMonth(i.month, n)}-01`;
  const w = i.body.filter((b) => b.weightKg !== null && monthOf(b.date) === i.month).sort((a, b) => a.date.localeCompare(b.date));
  return {
    month: i.month,
    ...periodReview({ ...i, start: first(0), end: `${i.month}-31`, prevStart: first(-1), lookStart: first(-2) }),
    bodyWeight: w.length < 2 ? null : { from: w[0]!.weightKg!, to: w.at(-1)!.weightKg! },
  };
}
