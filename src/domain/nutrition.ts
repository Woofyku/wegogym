/** Calories et nutriments : ce qu'une portion, un repas et une journée apportent, et l'objectif du jour. Fonctions pures, jamais d'exception. */
import { cleanLine } from './meals';
import type { Aim } from './profile';
import type { Scale } from './rank';
import type { Intake, Meal, MealTag, Per100, Portion } from './types';

export const NUTRIENTS = ['carbs', 'protein', 'fat'] as const;
export type Nutrient = (typeof NUTRIENTS)[number];
export const NUTRIENT_LABEL = { carbs: 'Carbs|nutrient', protein: 'Protein', fat: 'Fat' } as const satisfies Record<Nutrient, string>;

export const PORTION_NAME_MAX = 100;
export const PORTIONS_MAX = 30;
export const GRAMS_MAX = 5000;
export const KCAL_100_MAX = 950;

/* ---------------------------------------------------------------- portions */

const between = (x: unknown, max: number): number | null => (typeof x === 'number' && Number.isFinite(x) && x >= 0 && x <= max ? Math.round(x * 10) / 10 : null);

/** Valeurs pour 100 g ; null s'il en manque une ou si l'une n'a pas de sens. */
export function cleanPer100(v: { kcal: unknown; protein: unknown; carbs: unknown; fat: unknown } | null | undefined): Per100 | null {
  if (!v) return null;
  const [kcal, protein, carbs, fat] = [between(v.kcal, KCAL_100_MAX), between(v.protein, 100), between(v.carbs, 100), between(v.fat, 100)];
  return kcal === null || protein === null || carbs === null || fat === null ? null : { kcal, protein, carbs, fat };
}

/** « 150 », « 12,5 » : des grammes ; null si ce n'en est pas. */
export function readGrams(typed: string): number | null {
  const n = Number(typed.trim().replace(',', '.'));
  return typed.trim() !== '' && Number.isFinite(n) && n > 0 && n <= GRAMS_MAX ? Math.round(n * 10) / 10 : null;
}

export function cleanPortion(p: Portion): Portion | null {
  const name = cleanLine(p.name, PORTION_NAME_MAX);
  const grams = readGrams(String(p.grams));
  return name && grams !== null ? { ref: p.ref, name, grams, per100: cleanPer100(p.per100), ...(p.kind && { kind: p.kind }), ...(p.processed && { processed: true as const }) } : null;
}

const NOTHING: Per100 = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
const add = (a: Per100, b: Per100): Per100 => ({ kcal: a.kcal + b.kcal, protein: a.protein + b.protein, carbs: a.carbs + b.carbs, fat: a.fat + b.fat });

/** Ce qu'apporte cette quantité, sans arrondi. */
export const portionFacts = (p: Pick<Portion, 'grams' | 'per100'>): Per100 => {
  if (!p.per100) return NOTHING;
  const k = p.grams / 100;
  return { kcal: p.per100.kcal * k, protein: p.per100.protein * k, carbs: p.per100.carbs * k, fat: p.per100.fat * k };
};

export const sumPortions = (list: readonly Portion[]): Per100 => list.map(portionFacts).reduce(add, NOTHING);

/** null = aucun chiffre pour ce repas (une simple photo). */
export const mealFactsOf = (m: Pick<Meal, 'portions'>): Per100 | null => (m.portions?.some((p) => p.per100) ? sumPortions(m.portions) : null);

export interface DayFacts extends Per100 {
  /** Repas notés sans calories : la journée est incomplète. */
  uncounted: number;
  counted: number;
}

/** Les repas et le shaker du jour. */
export function dayFacts(meals: readonly Meal[], date: string, intakes: readonly Intake[] = []): DayFacts {
  const shake = intakes.find((x) => x.date === date)?.shake;
  let total = shake ? portionFacts(shake) : NOTHING;
  let [counted, uncounted] = [0, 0];
  for (const m of meals) {
    if (m.date !== date) continue;
    const f = mealFactsOf(m);
    if (f) { total = add(total, f); counted++; }
    else uncounted++;
  }
  return { ...total, counted, uncounted };
}

/** Moyenne par jour, sur les seuls jours où des calories sont notées. null = aucun. */
export function averageDay(meals: readonly Meal[], dates: readonly string[], intakes: readonly Intake[] = []): (Per100 & { days: number }) | null {
  const days = dates.map((d) => dayFacts(meals, d, intakes)).filter((d) => d.counted > 0);
  if (days.length === 0) return null;
  const sum = days.reduce<Per100>(add, NOTHING);
  const n = days.length;
  return { kcal: sum.kcal / n, protein: sum.protein / n, carbs: sum.carbs / n, fat: sum.fat / n, days: n };
}

/** Les cases du journal que ces portions cochent toutes seules. */
export function portionTags(list: readonly Portion[]): MealTag[] {
  const sum = sumPortions(list);
  const food = list.some((p) => p.kind !== 'drink');
  return [
    ...(sum.protein >= 15 ? ['protein' as const] : []),
    ...(list.some((p) => p.kind === 'veg') ? ['veg' as const] : []),
    ...(food && sum.carbs >= 20 ? ['carbs' as const] : []),
    ...(list.some((p) => p.kind === 'drink') ? ['drink' as const] : []),
  ];
}

/* ------------------------------------------------------- moments de la journée */

export const MEAL_SLOTS = ['breakfast', 'lunch', 'snack', 'dinner'] as const;
export type MealSlot = (typeof MEAL_SLOTS)[number];
export const SLOT_LABEL = { breakfast: 'Breakfast', lunch: 'Lunch', snack: 'Snack', dinner: 'Dinner' } as const satisfies Record<MealSlot, string>;
const USUAL_TIME: Record<MealSlot, string> = { breakfast: '08:00', lunch: '12:30', snack: '16:30', dinner: '20:00' };

export const slotOf = (time: string): MealSlot => (time < '04:00' ? 'dinner' : time < '11:00' ? 'breakfast' : time < '15:00' ? 'lunch' : time < '18:00' ? 'snack' : 'dinner');

/** L'heure d'un ajout : maintenant si c'est bien ce moment-là, sinon l'heure habituelle. */
export const slotTime = (slot: MealSlot, now: string | null): string => (now !== null && slotOf(now) === slot ? now : USUAL_TIME[slot]);

/** Un repas fait seulement d'aliments ajoutés un par un : le suivant s'y ajoute. */
const openMeal = (m: Meal): boolean => !!m.portions?.length && !m.name && !m.imageId && !m.detail && !m.product;

/** Ajoute ces portions au repas ouvert de ce moment, ou en commence un. `now` : l'heure si `date` est aujourd'hui, sinon null. */
export function addPortions(meals: readonly Meal[], i: { date: string; slot: MealSlot; portions: readonly Portion[]; now: string | null; id: string }): Meal {
  const open = meals.find((m) => m.date === i.date && slotOf(m.time) === i.slot && openMeal(m) && m.portions!.length + i.portions.length <= PORTIONS_MAX);
  if (open) return withPortions(open, [...open.portions!, ...i.portions]);
  return withPortions({ id: i.id, date: i.date, time: slotTime(i.slot, i.now), tags: [], name: null, imageId: null, detail: null, product: null }, i.portions);
}

/** Le même repas avec d'autres portions ; les cases suivent, celles cochées à la main restent. */
export function withPortions(m: Meal, portions: readonly Portion[]): Meal {
  const before = portionTags(m.portions ?? []);
  const now = portionTags(portions);
  const order: readonly MealTag[] = ['protein', 'veg', 'carbs', 'drink'];
  const tags = order.filter((x) => now.includes(x) || (m.tags.includes(x) && !before.includes(x)));
  const { portions: _, ...rest } = m;
  return { ...rest, tags, ...(portions.length > 0 && { portions: [...portions] }) };
}

/** Plus rien dedans : le repas n'a plus de raison d'être. */
export const isBlank = (m: Meal): boolean => !m.portions?.length && !m.name && !m.imageId && !m.detail && !m.product && m.tags.length === 0;

/* --------------------------------------------------------------- objectif */

/** Ce qu'on vise par jour. */
export type DayTarget = Per100;
export const TARGET_LIMITS: Record<keyof DayTarget, readonly [number, number]> = { kcal: [800, 8000], protein: [20, 500], carbs: [0, 1200], fat: [10, 400] };

export function readTarget(typed: Record<keyof DayTarget, string>): { ok: true; target: DayTarget } | { ok: false; error: string } {
  const out = {} as DayTarget;
  for (const k of ['kcal', 'protein', 'carbs', 'fat'] as const) {
    const n = Math.round(Number(typed[k].trim().replace(',', '.')));
    const [lo, hi] = TARGET_LIMITS[k];
    if (typed[k].trim() === '' || !(n >= lo && n <= hi)) return { ok: false, error: k === 'kcal' ? 'Calories must be between 800 and 8000.' : 'Check the grams of each nutrient.' };
    out[k] = n;
  }
  return { ok: true, target: out };
}

/** Mifflin-St Jeor : le terme qui change entre hommes et femmes ; le milieu quand on ne sait pas. */
const BASE: Record<Scale, number> = { men: 5, women: -161 };
const PACE = [1.3, 1.375, 1.4, 1.475, 1.55, 1.625, 1.7, 1.75];
const SHIFT: Record<Aim, number> = { lose: 0.82, strength: 1.05, muscle: 1.1, fit: 1 };

/** Un objectif calculé avec le poids, la taille, l'âge, les jours d'activité et le but. null s'il manque quelque chose. */
export function suggestTarget(i: { weightKg: number | null; heightCm: number | undefined; age: number | null; scale: Scale | null; aim: Aim | undefined; activeDays: number }): DayTarget | null {
  const { weightKg: kg, heightCm, age } = i;
  if (!kg || !heightCm || age === null || age < 15) return null;
  const rest = 10 * kg + 6.25 * heightCm - 5 * age + (i.scale ? BASE[i.scale] : -78);
  const kcal = Math.round((rest * PACE[Math.max(0, Math.min(7, Math.round(i.activeDays)))]! * (i.aim ? SHIFT[i.aim] : 1)) / 10) * 10;
  const protein = Math.round(kg * (i.aim === 'lose' ? 2.2 : i.aim === 'fit' ? 1.6 : 2));
  const fat = Math.round(kg * 0.9);
  return { kcal: Math.max(1200, kcal), protein, fat, carbs: Math.max(50, Math.round((Math.max(1200, kcal) - 4 * protein - 9 * fat) / 4)) };
}
