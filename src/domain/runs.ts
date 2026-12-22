/**
 * Courses à pied : suivi simple (date, distance et durée facultatives) et objectif par semaine.
 * Fonctions pures, jamais d'exception : { ok: true, run } | { ok: false, error }.
 */
import { addDays } from './planning';
import type { Plan, Run } from './types';

export type RunResult = { ok: true; run: Run } | { ok: false; error: string };
export interface RunInput {
  distanceKm?: number | null;
  durationMin?: number | null;
  note?: string | null;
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
      durationMin: input.durationMin == null ? null : r1(input.durationMin),
      note: input.note?.trim() ? input.note.trim() : null,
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
  };
  return newRun(run.id, date, merged);
}

/** Allure en minutes par km (null s'il manque la distance ou la durée). */
export function paceMinPerKm(r: Pick<Run, 'distanceKm' | 'durationMin'>): number | null {
  if (r.distanceKm === null || r.durationMin === null) return null;
  return r1(r.durationMin / r.distanceKm);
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
