/**
 * Courses à pied : suivi simple (date, distance et durée facultatives) et objectif par semaine.
 * Fonctions pures, jamais d'exception : { ok: true, run } | { ok: false, error }.
 */
import { addDays } from './planning';
import { weekStartOf } from './stats';
import type { Plan, Run } from './types';

export type RunResult = { ok: true; run: Run } | { ok: false; error: string };
export interface RunInput {
  distanceKm?: number | null;
  durationMin?: number | null;
  note?: string | null;
  /** null : aucune paire. */
  shoeId?: string | null;
}

const MAX_KM = 300;
const MAX_MIN = 1440;
const r2 = (n: number): number => Math.round(n * 100) / 100;
const r1 = (n: number): number => Math.round(n * 10) / 10;

export const isRealDate = (iso: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(iso) && addDays(iso, 0) === iso;

function check(date: string, i: RunInput): string | null {
  if (!isRealDate(date)) return 'Enter a real date.';
  if (i.distanceKm != null && !(Number.isFinite(i.distanceKm) && i.distanceKm > 0 && i.distanceKm <= MAX_KM)) return `Distance must be between 0 and ${MAX_KM} km.`;
  if (i.durationMin != null && !(Number.isFinite(i.durationMin) && i.durationMin > 0 && i.durationMin <= MAX_MIN)) return 'Duration must be between 1 minute and 24 hours.';
  if (i.note != null && i.note.trim().length > 200) return 'Note is too long (200 characters max).';
  return null;
}

export function newRun(id: string, date: string, input: RunInput): RunResult {
  if (!id) return { ok: false, error: 'A run needs an id.' };
  const bad = check(date, input);
  if (bad) return { ok: false, error: bad };
  return {
    ok: true,
    run: {
      id,
      date,
      distanceKm: input.distanceKm == null ? null : r2(input.distanceKm),
      durationMin: input.durationMin == null ? null : r2(input.durationMin),
      note: input.note?.trim() ? input.note.trim() : null,
      ...(input.shoeId && { shoeId: input.shoeId }),
    },
  };
}

/** Modifie une course : seuls les champs fournis changent ; null efface distance, durée ou note. */
export function updateRun(run: Run, patch: RunInput & { date?: string }): RunResult {
  const date = patch.date ?? run.date;
  const merged: RunInput = {
    distanceKm: patch.distanceKm !== undefined ? patch.distanceKm : run.distanceKm,
    durationMin: patch.durationMin !== undefined ? patch.durationMin : run.durationMin,
    note: patch.note !== undefined ? patch.note : run.note,
    shoeId: patch.shoeId !== undefined ? patch.shoeId : run.shoeId,
  };
  const r = newRun(run.id, date, merged);
  return r.ok && run.detail ? { ok: true, run: { ...r.run, detail: run.detail } } : r;
}

/** Allure en secondes par km (null s'il manque la distance ou la durée). */
export function paceSec(r: Pick<Run, 'distanceKm' | 'durationMin'>): number | null {
  if (r.distanceKm === null || r.durationMin === null) return null;
  return Math.round((r.durationMin * 60) / r.distanceKm);
}

export interface PaceTrend {
  /** Allure moyenne des 4 dernières semaines (temps total / distance totale). */
  pace: number;
  /** Écart avec les 4 semaines d'avant, en secondes par km (négatif = plus rapide) ; null sans course à comparer. */
  change: number | null;
}

const average = (runs: readonly Run[]): number | null => {
  const full = runs.filter((r) => paceSec(r) !== null);
  if (full.length === 0) return null;
  return paceSec({ distanceKm: full.reduce((n, r) => n + r.distanceKm!, 0), durationMin: full.reduce((n, r) => n + r.durationMin!, 0) });
};

export function paceTrend(runs: readonly Run[], today: string): PaceTrend | null {
  const between = (from: number, to: number): Run[] => runs.filter((r) => r.date > addDays(today, -from) && r.date <= addDays(today, -to));
  const pace = average(between(28, 0));
  if (pace === null) return null;
  const before = average(between(56, 28));
  return { pace, change: before === null ? null : pace - before };
}

/** Une allure ne compte comme record qu'à partir de cette distance. */
export const PACE_RECORD_KM = 3;

export interface RunRecords {
  longest: Run | null;
  fastest: Run | null;
  /** Kilomètre le plus rapide (courses avec une trace GPS). */
  bestKm: { run: Run; seconds: number } | null;
}

export function runRecords(runs: readonly Run[]): RunRecords {
  const byDate = [...runs].sort((a, b) => a.date.localeCompare(b.date)); // à égalité, la première fois compte
  const out: RunRecords = { longest: null, fastest: null, bestKm: null };
  for (const r of byDate) {
    if (r.distanceKm !== null && r.distanceKm > (out.longest?.distanceKm ?? 0)) out.longest = r;
    const p = paceSec(r);
    if (p !== null && r.distanceKm! >= PACE_RECORD_KM && p < (out.fastest ? paceSec(out.fastest)! : Infinity)) out.fastest = r;
    for (const s of r.detail?.splits ?? []) if (s < (out.bestKm?.seconds ?? Infinity)) out.bestKm = { run: r, seconds: s };
  }
  return out;
}

/** Kilomètres des `n` dernières semaines, de la plus ancienne à celle d'aujourd'hui. */
export function weeklyKm(runs: readonly Run[], today: string, n = 8): { weekStart: string; km: number; runs: number }[] {
  const now = weekStartOf(today);
  return Array.from({ length: n }, (_, i) => {
    const weekStart = addDays(now, -7 * (n - 1 - i));
    const week = runsInWeek(runs, weekStart);
    return { weekStart, km: r1(week.reduce((k, r) => k + (r.distanceKm ?? 0), 0)), runs: week.length };
  });
}

/** Courses d'une semaine (du lundi au dimanche), triées par date. */
export function runsInWeek(runs: readonly Run[], weekStart: string): Run[] {
  const end = addDays(weekStart, 6);
  return runs.filter((r) => r.date >= weekStart && r.date <= end).sort((a, b) => a.date.localeCompare(b.date) || a.id.localeCompare(b.id));
}

export interface RunProgress {
  /** Objectif de la semaine, null si non défini. */
  target: number | null;
  done: number;
  remaining: number | null;
  reached: boolean;
  km: number;
  minutes: number;
}

/** Courses faites cette semaine par rapport à l'objectif. null s'il n'y a ni objectif ni course. */
export function runProgress(plan: Plan, runs: readonly Run[], weekStart: string): RunProgress | null {
  const week = runsInWeek(runs, weekStart);
  const target = plan.weeklyRuns;
  if (target === null && week.length === 0) return null;
  return {
    target,
    done: week.length,
    remaining: target === null ? null : Math.max(0, target - week.length),
    reached: target !== null && week.length >= target,
    km: r2(week.reduce((n, r) => n + (r.distanceKm ?? 0), 0)),
    minutes: r1(week.reduce((n, r) => n + (r.durationMin ?? 0), 0)),
  };
}
