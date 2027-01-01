/** Créatine et whey : pris ou non dans la journée. */
import { addDays } from './planning';
import type { Intake, Portion } from './types';

export type Supplement = 'creatine' | 'whey';
export const SUPPLEMENTS: readonly Supplement[] = ['creatine', 'whey'];
export const SUPPLEMENT_LABEL = { creatine: 'Creatine', whey: 'Whey shake' } as const satisfies Record<Supplement, string>;

export const intakeOf = (all: readonly Intake[], date: string): Intake => all.find((x) => x.date === date) ?? { id: `intake-${date}`, date, creatine: false, whey: false };

/** La dose de whey : celle du dernier shaker noté avec ses valeurs. null = jamais réglée. */
export const usualShake = (all: readonly Intake[]): Portion | null =>
  all.reduce<Intake | null>((last, x) => (x.shake && (!last || x.date > last.date) ? x : last), null)?.shake ?? null;

/** Coche ou décoche ; la whey prend la dose habituelle, ou la perd. */
export const toggleIntake = (all: readonly Intake[], date: string, what: Supplement): Intake => {
  const now = intakeOf(all, date);
  if (what === 'creatine') return { ...now, creatine: !now.creatine };
  return withShake(now, !now.whey, usualShake(all));
};

export function withShake(x: Intake, whey: boolean, shake: Portion | null): Intake {
  const { shake: _, ...rest } = x;
  return { ...rest, whey, ...(whey && shake && { shake }) };
}

/** Les sept jours à partir du lundi `weekStart`. */
export const weekIntakes = (all: readonly Intake[], weekStart: string): Intake[] => Array.from({ length: 7 }, (_, i) => intakeOf(all, addDays(weekStart, i)));
