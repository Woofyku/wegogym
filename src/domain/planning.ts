/**
 * Planning hebdomadaire : un gabarit de semaine (quelle playlist quel jour)
 * que l'on peut ajuster semaine par semaine sans jamais le modifier.
 * Fonctions pures, plans immuables. Les dates sont des chaînes YYYY-MM-DD (UTC).
 */
import { weekStartOf } from './stats';
import type { Plan, Session } from './types';

export function emptyPlan(): Plan {
  return { template: Array.from({ length: 7 }, () => []), overrides: {}, defaultDays: null, weekDays: {}, weeklyRuns: null };
}

const dedupe = (ids: readonly string[]): string[] => [...new Set(ids)];

export function addDays(dateISO: string, n: number): string {
  const d = new Date(`${dateISO}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

/** 0 = lundi … 6 = dimanche. */
export function weekdayOf(dateISO: string): number {
  return (new Date(`${dateISO}T00:00:00Z`).getUTCDay() + 6) % 7;
}

export function setTemplateDay(plan: Plan, weekday: number, playlistIds: readonly string[]): Plan {
  if (!Number.isInteger(weekday) || weekday < 0 || weekday > 6) throw new RangeError(`Jour invalide : ${weekday}`);
  const template = plan.template.map((d, i) => (i === weekday ? dedupe(playlistIds) : [...d]));
  return { ...plan, template, overrides: { ...plan.overrides } };
}

/** Playlists prévues à une date : l'ajustement de ce jour prime sur le gabarit. */
export function plannedFor(plan: Plan, dateISO: string): string[] {
  const o = plan.overrides[dateISO];
  return [...(o ?? plan.template[weekdayOf(dateISO)] ?? [])];
}

export type MoveResult = { ok: true; plan: Plan } | { ok: false; error: string };

/** Déplace une séance prévue d'un jour à un autre (cette semaine seulement : le gabarit reste intact). */
export function moveSession(plan: Plan, fromDate: string, toDate: string, playlistId: string): MoveResult {
  const from = plannedFor(plan, fromDate);
  if (!from.includes(playlistId)) return { ok: false, error: "Cette séance n'est pas prévue ce jour-là." };
  if (fromDate === toDate) return { ok: true, plan };
  const to = plannedFor(plan, toDate);
  return {
    ok: true,
    plan: {
      ...plan,
      template: plan.template.map((d) => [...d]),
      overrides: {
        ...plan.overrides,
        [fromDate]: from.filter((id) => id !== playlistId),
        [toDate]: dedupe([...to, playlistId]),
      },
    },
  };
}

export function clearOverride(plan: Plan, dateISO: string): Plan {
  const overrides = { ...plan.overrides };
  delete overrides[dateISO];
  return { ...plan, template: plan.template.map((d) => [...d]), overrides };
}

/** Supprime les ajustements antérieurs à `beforeDate` (le plan ne doit pas grossir indéfiniment). */
export function pruneOverrides(plan: Plan, beforeDate: string): Plan {
  const overrides = Object.fromEntries(Object.entries(plan.overrides).filter(([d]) => d >= beforeDate));
  const weekDays = Object.fromEntries(Object.entries(plan.weekDays).filter(([w]) => addDays(w, 6) >= beforeDate));
  return { ...copyPlan(plan), overrides, weekDays };
}

/** Retire d'un plan les playlists qui n'existent plus. */
export function sanitizePlan(plan: Plan, existingPlaylistIds: readonly string[]): Plan {
  const keep = new Set(existingPlaylistIds);
  const f = (ids: readonly string[]): string[] => ids.filter((id) => keep.has(id));
  return {
    ...plan,
    template: plan.template.map(f),
    overrides: Object.fromEntries(Object.entries(plan.overrides).map(([d, ids]) => [d, f(ids)])),
  };
}

export interface PlannedDay {
  date: string;
  weekday: number;
  playlistIds: string[];
  overridden: boolean;
}

export function weekPlan(plan: Plan, weekStart: string): PlannedDay[] {
  if (weekStartOf(weekStart) !== weekStart) throw new RangeError(`${weekStart} n'est pas un lundi`);
  return Array.from({ length: 7 }, (_, i) => {
    const date = addDays(weekStart, i);
    return { date, weekday: i, playlistIds: plannedFor(plan, date), overridden: date in plan.overrides };
  });
}

const doneOn = (sessions: readonly Session[], date: string, playlistId: string): boolean =>
  sessions.some((s) => s.date === date && s.playlistId === playlistId);

/** Prochaine séance prévue à partir de `fromDate` (inclus), en sautant ce qui est déjà fait. */
export function nextPlanned(
  plan: Plan,
  fromDate: string,
  sessions: readonly Session[],
  lookaheadDays = 14,
): { date: string; playlistId: string } | null {
  for (let i = 0; i <= lookaheadDays; i++) {
    const date = addDays(fromDate, i);
    for (const playlistId of plannedFor(plan, date)) {
      if (!doneOn(sessions, date, playlistId)) return { date, playlistId };
    }
  }
  return null;
}

export type PlannedStatus = 'done' | 'missed' | 'today' | 'upcoming';

export interface WeekProgress {
  days: { date: string; weekday: number; overridden: boolean; planned: { playlistId: string; status: PlannedStatus }[] }[];
  plannedCount: number;
  doneCount: number;
  /** Séances faites cette semaine qui n'étaient pas prévues. */
  extra: Session[];
}

/**
 * Suivi d'une semaine. Une séance prévue est « faite » si la playlist a été faite
 * n'importe quel jour de la semaine (on peut décaler sans perdre le point).
 */
export function weekProgress(plan: Plan, sessions: readonly Session[], weekStart: string, today: string): WeekProgress {
  const end = addDays(weekStart, 6);
  const inWeek = sessions.filter((s) => s.date !== null && s.date >= weekStart && s.date <= end);
  const used = new Set<string>(); // séances déjà « consommées » par une séance prévue
  const days = weekPlan(plan, weekStart).map((d) => ({
    date: d.date,
    weekday: d.weekday,
    overridden: d.overridden,
    planned: d.playlistIds.map((playlistId) => {
      const match =
        inWeek.find((s) => !used.has(s.id) && s.playlistId === playlistId && s.date === d.date) ??
        inWeek.find((s) => !used.has(s.id) && s.playlistId === playlistId);
      if (match) used.add(match.id);
      const status: PlannedStatus = match
        ? 'done'
        : d.date < today
          ? 'missed'
          : d.date === today
            ? 'today'
            : 'upcoming';
      return { playlistId, status };
    }),
  }));
  const plannedCount = days.reduce((n, d) => n + d.planned.length, 0);
  const doneCount = days.reduce((n, d) => n + d.planned.filter((p) => p.status === 'done').length, 0);
  return { days, plannedCount, doneCount, extra: inWeek.filter((s) => !used.has(s.id)) };
}

export type PlanResult = { ok: true; plan: Plan } | { ok: false; error: string };

const copyPlan = (plan: Plan): Plan => ({
  ...plan,
  template: plan.template.map((d) => [...d]),
  overrides: { ...plan.overrides },
  defaultDays: plan.defaultDays ? [...plan.defaultDays] : null,
  weekDays: Object.fromEntries(Object.entries(plan.weekDays).map(([k, v]) => [k, [...v]])),
});

const isMonday = (iso: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(iso) && addDays(iso, 0) === iso && weekdayOf(iso) === 0;

/** Jours d'entraînement d'une semaine : ceux choisis pour cette semaine, sinon le défaut, sinon null. */
export function trainingDays(plan: Plan, weekStart: string): number[] | null {
  return plan.weekDays[weekStart] ?? plan.defaultDays;
}

/**
 * Choisit les jours d'entraînement (0 = lundi … 6 = dimanche).
 * `repeat` = chaque semaine (devient le défaut) ; sinon seulement pour la semaine qui commence ce lundi.
 * [] = semaine de repos (ou, avec `repeat`, plus de jours par défaut).
 */
export function setWeekDays(plan: Plan, weekStart: string, days: readonly number[], repeat: boolean): PlanResult {
  if (!isMonday(weekStart)) return { ok: false, error: 'A week starts on a Monday.' };
  if (!days.every((d) => Number.isInteger(d) && d >= 0 && d <= 6)) return { ok: false, error: 'Days must be between Monday and Sunday.' };
  const clean = [...new Set(days)].sort((a, b) => a - b);
  const next = copyPlan(plan);
  if (repeat) {
    next.defaultDays = clean.length ? clean : null;
    delete next.weekDays[weekStart];
  } else {
    next.weekDays[weekStart] = clean;
  }
  return { ok: true, plan: next };
}

/** Objectif de courses par semaine (1 à 7), ou null pour le retirer. */
export function setWeeklyRuns(plan: Plan, runs: number | null): PlanResult {
  if (runs !== null && !(Number.isInteger(runs) && runs >= 1 && runs <= 7)) {
    return { ok: false, error: 'Runs per week must be a whole number from 1 to 7.' };
  }
  return { ok: true, plan: { ...copyPlan(plan), weeklyRuns: runs } };
}

export interface QuotaProgress {
  target: number;
  done: number;
  remaining: number;
  /** 0 à 100, une décimale. */
  pct: number;
  reached: boolean;
  /** « days » = jours choisis ; « plan » = nombre de séances prévues cette semaine. */
  source: 'days' | 'plan';
}

/** Séances faites cette semaine (toutes playlists) par rapport aux jours choisis (ou aux séances prévues). null s'il n'y a aucun objectif. */
export function quotaProgress(plan: Plan, sessions: readonly Session[], weekStart: string): QuotaProgress | null {
  const days = trainingDays(plan, weekStart);
  const planned = weekPlan(plan, weekStart).reduce((n, d) => n + d.playlistIds.length, 0);
  const target = days !== null ? days.length : planned;
  if (target <= 0) return null;
  const end = addDays(weekStart, 6);
  const done = sessions.filter((s) => s.date !== null && s.date >= weekStart && s.date <= end).length;
  return {
    target,
    done,
    remaining: Math.max(0, target - done),
    pct: Math.min(100, Math.round((done / target) * 1000) / 10),
    reached: done >= target,
    source: days !== null ? 'days' : 'plan',
  };
}
