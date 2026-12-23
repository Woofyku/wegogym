/** Journal des repas : une photo, quatre cases, pas de calories. Fonctions pures, jamais d'exception. */
import { addDays } from './planning';
import { isRealDate } from './runs';
import type { Meal, MealTag } from './types';

export const MEAL_TAGS: readonly MealTag[] = ['protein', 'veg', 'carbs', 'drink'];
export const MEAL_TAG_LABEL = { protein: 'Protein', veg: 'Vegetables', carbs: 'Carbs', drink: 'Drink' } as const satisfies Record<MealTag, string>;
export const MEAL_NAME_MAX = 60;

export type MealResult = { ok: true; meal: Meal } | { ok: false; error: string };
export type MealInput = Omit<Meal, 'id'>;

// mêmes caractères que ceux refusés par la sauvegarde (contrôle, sens d'écriture)
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

export function newMeal(id: string, i: MealInput): MealResult {
  if (!isRealDate(i.date)) return { ok: false, error: 'Enter a real date.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time)) return { ok: false, error: 'Enter a real time.' };
  const name = (i.name ?? '').replace(HIDDEN, '').replace(/\s+/g, ' ').trim() || null;
  if (name && name.length > MEAL_NAME_MAX) return { ok: false, error: `Name is too long (${MEAL_NAME_MAX} characters max).` };
  const tags = MEAL_TAGS.filter((x) => i.tags.includes(x));
  if (!i.imageId && !name && tags.length === 0) return { ok: false, error: 'Add a photo or tick at least one box.' };
  return { ok: true, meal: { id, date: i.date, time: i.time, tags, name, imageId: i.imageId } };
}

const byTime = (a: Meal, b: Meal): number => a.date.localeCompare(b.date) || a.time.localeCompare(b.time) || a.id.localeCompare(b.id);
const drinkOnly = (m: Meal): boolean => m.tags.length === 1 && m.tags[0] === 'drink';

export interface MealWeek {
  /** Repas de la semaine, sans les boissons seules. */
  total: number;
  /** Combien de repas ont chaque case cochée. */
  byTag: Record<MealTag, number>;
  /** Jours avec au moins un repas, du plus récent au plus ancien ; repas dans l'ordre de la journée. */
  days: { date: string; meals: Meal[] }[];
}

/** `weekStart` est un lundi. */
export function weekMeals(meals: readonly Meal[], weekStart: string): MealWeek {
  const end = addDays(weekStart, 6);
  const list = meals.filter((m) => m.date >= weekStart && m.date <= end).sort(byTime);
  const byTag: Record<MealTag, number> = { protein: 0, veg: 0, carbs: 0, drink: 0 };
  const days = new Map<string, Meal[]>();
  for (const m of list) {
    for (const x of m.tags) byTag[x]++;
    days.set(m.date, [...(days.get(m.date) ?? []), m]);
  }
  return { total: list.filter((m) => !drinkOnly(m)).length, byTag, days: [...days].map(([date, all]) => ({ date, meals: all })).reverse() };
}

const key = (name: string): string => name.toLowerCase();

export interface UsualMeal {
  name: string;
  tags: MealTag[];
  count: number;
}

/** Repas nommés, à rajouter d'un geste : les plus fréquents d'abord, puis les plus récents. */
export function usualMeals(meals: readonly Meal[], limit = 8): UsualMeal[] {
  const seen = new Map<string, UsualMeal>();
  for (const m of [...meals].sort(byTime).reverse()) {
    if (!m.name) continue;
    const u = seen.get(key(m.name));
    if (u) u.count++;
    else seen.set(key(m.name), { name: m.name, tags: m.tags, count: 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** La photo du repas ; à défaut, la plus récente du même repas habituel. */
export function mealImage(meal: Meal, meals: readonly Meal[]): string | null {
  if (meal.imageId || !meal.name) return meal.imageId;
  const name = key(meal.name);
  return meals.filter((m) => m.imageId && m.name && key(m.name) === name).sort(byTime).at(-1)?.imageId ?? null;
}
