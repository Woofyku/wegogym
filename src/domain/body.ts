/** Poids du corps et mensurations : une mesure par jour. Fonctions pures, jamais d'exception. */
import { addDays } from './planning';
import { isRealDate } from './runs';
import type { BodyEntry, BodyPart } from './types';

export const BODY_PARTS: readonly BodyPart[] = ['waist', 'hips', 'chest', 'arm', 'thigh', 'calf'];
export const BODY_PART_LABEL = { waist: 'Waist', hips: 'Hips', chest: 'Chest', arm: 'Arm', thigh: 'Thigh', calf: 'Calf' } as const satisfies Record<BodyPart, string>;

export type BodyResult = { ok: true; entry: BodyEntry } | { ok: false; error: string };
export interface BodyInput {
  weightKg: number | null;
  parts: Partial<Record<BodyPart, number | null>>;
}

const r1 = (n: number): number => Math.round(n * 10) / 10;

/** Une mesure par jour : l'id est la date, enregistrer deux fois le même jour remplace. */
export function newBodyEntry(date: string, i: BodyInput): BodyResult {
  if (!isRealDate(date)) return { ok: false, error: 'Enter a real date.' };
  if (i.weightKg !== null && !(Number.isFinite(i.weightKg) && i.weightKg >= 20 && i.weightKg <= 400)) return { ok: false, error: 'Weight must be between 20 and 400 kg.' };
  const parts: Partial<Record<BodyPart, number>> = {};
  for (const p of BODY_PARTS) {
    const v = i.parts[p];
    if (v == null) continue;
    if (!(Number.isFinite(v) && v >= 5 && v <= 300)) return { ok: false, error: `${BODY_PART_LABEL[p]} must be between 5 and 300 cm.` };
    parts[p] = r1(v);
  }
  if (i.weightKg === null && Object.keys(parts).length === 0) return { ok: false, error: 'Enter at least one value.' };
  return { ok: true, entry: { id: `body-${date}`, date, weightKg: i.weightKg === null ? null : r1(i.weightKg), parts } };
}

export interface BodyStat {
  value: number;
  date: string;
  /** Écart avec la mesure d'il y a environ un mois (la plus récente à 28 jours ou plus, sinon la première). null = seule mesure. */
  change: number | null;
  since: string | null;
}

export function bodyStat(entries: readonly BodyEntry[], what: 'weight' | BodyPart): BodyStat | null {
  const v = (e: BodyEntry): number | null => (what === 'weight' ? e.weightKg : (e.parts[what] ?? null));
  const all = entries.filter((e) => v(e) !== null).sort((a, b) => a.date.localeCompare(b.date));
  const last = all.at(-1);
  if (!last) return null;
  const limit = addDays(last.date, -28);
  const ref = all.filter((e) => e.date <= limit).at(-1) ?? all[0]!;
  return ref === last ? { value: v(last)!, date: last.date, change: null, since: null } : { value: v(last)!, date: last.date, change: r1(v(last)! - v(ref)!), since: ref.date };
}
