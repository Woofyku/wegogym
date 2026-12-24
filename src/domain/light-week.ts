/** Semaine légère : mêmes poids, moitié moins de séries, quand plusieurs exos n'avancent plus. Fonctions pures. */
import type { Plateau } from './plateau';
import { addDays, weekdayOf } from './planning';
import { compareSessions, weekStartOf } from './stats';
import type { Plan, Session } from './types';

/** Un exo bloqué, c'est l'exo ; trois en même temps, c'est la fatigue. */
export const LIGHT_MIN_STUCK = 3;
/** Pas deux semaines légères trop proches. */
const APART_WEEKS = 5;
/** « Pas maintenant » : on n'en reparle pas pendant ce temps. */
const SNOOZE_DAYS = 14;
/** Semaines d'entraînement d'affilée avant d'en avoir besoin. */
const TRAINED_WEEKS = 3;
const KEEP = 60;

type LightPlan = Pick<Plan, 'lightWeeks'>;

export const isLightWeek = (plan: LightPlan, date: string): boolean => plan.lightWeeks?.includes(weekStartOf(date)) ?? false;

/** La semaine légère en cours ou à venir (son lundi), sinon null. */
export const lightWeekAhead = (plan: LightPlan, today: string): string | null => plan.lightWeeks?.find((w) => w >= weekStartOf(today)) ?? null;

export function setLightWeek(plan: Plan, monday: string, on: boolean): Plan {
  const { lightWeeks = [], ...rest } = plan;
  if (weekdayOf(monday) !== 0) return plan;
  const next = [...lightWeeks.filter((w) => w !== monday), ...(on ? [monday] : [])].sort().slice(-KEEP);
  return next.length > 0 ? { ...rest, lightWeeks: next } : rest;
}

export interface LightAdvice {
  /** Exos bloqués en même temps. */
  stuck: number;
  /** Lundi de la semaine proposée : celle-ci si aucune séance n'y est faite, sinon la suivante. */
  start: string;
}

export interface LightInput {
  plateaus: readonly Plateau[];
  plan: Plan;
  sessions: readonly Session[];
  today: string;
  /** Dernier « Pas maintenant ». */
  snoozedAt: string | null;
}

export function lightWeekAdvice(i: LightInput): LightAdvice | null {
  if (i.plateaus.length < LIGHT_MIN_STUCK) return null;
  if (i.snoozedAt !== null && i.today < addDays(i.snoozedAt.slice(0, 10), SNOOZE_DAYS)) return null;
  const week = weekStartOf(i.today);
  if (i.plan.lightWeeks?.some((w) => w > addDays(week, -7 * APART_WEEKS))) return null;
  const trained = new Set(i.sessions.flatMap((s) => (s.date === null ? [] : [weekStartOf(s.date)])));
  // une pause récente a déjà reposé
  for (let n = 1; n <= TRAINED_WEEKS; n++) if (!trained.has(addDays(week, -7 * n))) return null;
  return { stuck: i.plateaus.length, start: trained.has(week) ? addDays(week, 7) : week };
}

export interface LightTarget {
  sets: number;
  usual: number;
}

/** Séries de travail à faire cette semaine : la moitié de la dernière séance normale. null si l'exo est nouveau ou n'avait qu'une série. */
export function lightTarget(history: readonly Session[], plan: LightPlan, exerciseId: string): LightTarget | null {
  const last = [...history].sort(compareSessions).reverse().find((s) => (s.date === null || !isLightWeek(plan, s.date)) && workSets(s, exerciseId) > 0);
  const usual = last ? workSets(last, exerciseId) : 0;
  return usual < 2 ? null : { sets: Math.ceil(usual / 2), usual };
}

const workSets = (s: Session, exerciseId: string): number =>
  s.exercises.filter((e) => e.exerciseId === exerciseId).reduce((n, e) => n + e.sets.filter((x) => x.kind === 'work' && !x.drop && (x.weight !== null || x.reps !== null)).length, 0);
