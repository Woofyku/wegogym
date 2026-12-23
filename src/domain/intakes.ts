/** Créatine et whey : pris ou non dans la journée. */
import { addDays } from './planning';
import type { Intake } from './types';

export type Supplement = 'creatine' | 'whey';
export const SUPPLEMENTS: readonly Supplement[] = ['creatine', 'whey'];
export const SUPPLEMENT_LABEL = { creatine: 'Creatine', whey: 'Whey shake' } as const satisfies Record<Supplement, string>;

export const intakeOf = (all: readonly Intake[], date: string): Intake => all.find((x) => x.date === date) ?? { id: `intake-${date}`, date, creatine: false, whey: false };

export const toggleIntake = (all: readonly Intake[], date: string, what: Supplement): Intake => {
  const now = intakeOf(all, date);
  return { ...now, [what]: !now[what] };
};

/** Les sept jours à partir du lundi `weekStart`. */
export const weekIntakes = (all: readonly Intake[], weekStart: string): Intake[] => Array.from({ length: 7 }, (_, i) => intakeOf(all, addDays(weekStart, i)));
