/** Journal des repas : une photo, quatre cases, et des aliments pesés si l'on veut (nutrition.ts). Fonctions pures, jamais d'exception. */
import { cleanPortion, PORTIONS_MAX } from './nutrition';
import { addDays } from './planning';
import { isRealDate } from './runs';
import type { Cooking, Food, Meal, MealDetail, MealOrigin, MealSize, MealTag, Portion, Product, ProteinSource, Session } from './types';

export const MEAL_TAGS: readonly MealTag[] = ['protein', 'veg', 'carbs', 'drink'];
export const MEAL_TAG_LABEL = { protein: 'Protein', veg: 'Vegetables', carbs: 'Carbs', drink: 'Drink' } as const satisfies Record<MealTag, string>;
export const MEAL_NAME_MAX = 60;

export const SOURCES: readonly ProteinSource[] = ['meat', 'fish', 'eggs', 'dairy', 'plant'];
export const SOURCE_LABEL = { meat: 'Meat', fish: 'Fish', eggs: 'Eggs', dairy: 'Dairy', plant: 'Plant-based' } as const satisfies Record<ProteinSource, string>;
export const COOKINGS: readonly Cooking[] = ['grilled', 'fried', 'baked', 'steamed', 'stewed', 'raw'];
export const COOKING_LABEL = { grilled: 'Grilled', fried: 'Fried', baked: 'Baked', steamed: 'Steamed', stewed: 'Stewed', raw: 'Raw' } as const satisfies Record<Cooking, string>;
export const SIZES: readonly MealSize[] = ['light', 'normal', 'big'];
export const SIZE_LABEL = { light: 'Light|meal', normal: 'Normal|meal', big: 'Big|meal' } as const satisfies Record<MealSize, string>;
export const ORIGINS: readonly MealOrigin[] = ['home', 'processed'];
export const ORIGIN_LABEL = { home: 'Homemade', processed: 'Processed' } as const satisfies Record<MealOrigin, string>;
export const FOOD_MAX = 40;
export const FOODS_MAX = 12;

export type MealResult = { ok: true; meal: Meal } | { ok: false; error: string };
export type MealInput = Omit<Meal, 'id' | 'detail' | 'product'> & { detail?: MealDetail | null; product?: Product | null };

// mêmes caractères que ceux refusés par la sauvegarde (contrôle, sens d'écriture)
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;

/** Une ligne de texte sûre : sans caractère caché, espaces simples, coupée à `max`. */
export const cleanLine = (s: string, max: number): string => s.replace(/\s+/g, ' ').replace(HIDDEN, '').trim().slice(0, max).trim();

/** Aliments sans doublon ; rien de noté = null. */
export function cleanDetail(d: MealDetail | null | undefined): MealDetail | null {
  if (!d) return null;
  const foods = new Map<string, Food>();
  for (const f of d.foods) {
    const name = cleanLine(f.name, FOOD_MAX);
    if (name && foods.size < FOODS_MAX && !foods.has(name.toLowerCase())) foods.set(name.toLowerCase(), { name, produce: f.produce });
  }
  const out: MealDetail = { foods: [...foods.values()], sources: SOURCES.filter((x) => d.sources.includes(x)), cooking: COOKINGS.filter((x) => d.cooking.includes(x)), size: d.size, origin: d.origin };
  return out.foods.length || out.sources.length || out.cooking.length || out.size || out.origin ? out : null;
}

export function newMeal(id: string, i: MealInput): MealResult {
  if (!isRealDate(i.date)) return { ok: false, error: 'Enter a real date.' };
  if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(i.time)) return { ok: false, error: 'Enter a real time.' };
  const name = cleanLine(i.name ?? '', 1000) || null;
  const detail = cleanDetail(i.detail);
  const product = i.product ?? null;
  const portions = (i.portions ?? []).slice(0, PORTIONS_MAX).flatMap((p) => cleanPortion(p) ?? []);
  if (name && name.length > MEAL_NAME_MAX) return { ok: false, error: `Name is too long (${MEAL_NAME_MAX} characters max).` };
  const tags = MEAL_TAGS.filter((x) => i.tags.includes(x));
  if (!i.imageId && !name && tags.length === 0 && !product && !detail?.foods.length && portions.length === 0) return { ok: false, error: 'Add a photo or tick at least one box.' };
  return { ok: true, meal: { id, date: i.date, time: i.time, tags, name, imageId: i.imageId, detail, product, ...(portions.length > 0 && { portions }) } };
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
  detail: MealDetail | null;
  product: Product | null;
  portions: Portion[];
  count: number;
}

/** Repas nommés, à rajouter d'un geste : les plus fréquents d'abord, puis les plus récents. */
export function usualMeals(meals: readonly Meal[], limit = 8): UsualMeal[] {
  const seen = new Map<string, UsualMeal>();
  for (const m of [...meals].sort(byTime).reverse()) {
    if (!m.name) continue;
    const u = seen.get(key(m.name));
    if (u) u.count++;
    else seen.set(key(m.name), { name: m.name, tags: m.tags, detail: m.detail, product: m.product, portions: m.portions ?? [], count: 1 });
  }
  return [...seen.values()].sort((a, b) => b.count - a.count).slice(0, limit);
}

/** La photo du repas ; à défaut, la plus récente du même repas habituel. */
export function mealImage(meal: Meal, meals: readonly Meal[]): string | null {
  if (meal.imageId || !meal.name) return meal.imageId;
  const name = key(meal.name);
  return meals.filter((m) => m.imageId && m.name && key(m.name) === name).sort(byTime).at(-1)?.imageId ?? null;
}

export interface MealFacts {
  fish: number;
  fried: number;
  processed: number;
  /** Fruits et légumes différents. */
  produce: number;
}

/** « Brocolis » et « brocoli » sont le même légume. */
const foodKey = (name: string): string =>
  name
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .split(' ')
    .map((w) => w.replace(/(s|x)$/, ''))
    .join(' ');

export function mealFacts(meals: readonly Meal[]): MealFacts {
  const processed = (m: Meal): boolean => m.detail?.origin === 'processed' || m.product?.nova === 4 || !!m.portions?.some((p) => p.processed);
  return {
    fish: meals.filter((m) => m.detail?.sources.includes('fish')).length,
    fried: meals.filter((m) => m.detail?.cooking.includes('fried')).length,
    processed: meals.filter(processed).length,
    produce: new Set(meals.flatMap((m) => [...(m.detail?.foods ?? []).filter((f) => f.produce), ...(m.portions ?? []).filter((p) => p.kind === 'veg')]).map((f) => foodKey(f.name))).size,
  };
}

const BEFORE_MIN = 180;
const AFTER_MIN = 120;

/** Mangé dans les 3 h avant une séance, ou dans les 2 h après. Heure du téléphone. */
export function aroundWorkout(meal: Meal, sessions: readonly Session[]): 'before' | 'after' | null {
  const at = new Date(`${meal.date}T${meal.time}:00`).getTime();
  for (const s of sessions) {
    if (!s.startedAt || !s.endedAt) continue;
    const before = (Date.parse(s.startedAt) - at) / 60_000;
    const after = (at - Date.parse(s.endedAt)) / 60_000;
    if (after >= 0 && after <= AFTER_MIN) return 'after';
    if (before >= 0 && before <= BEFORE_MIN) return 'before';
  }
  return null;
}
