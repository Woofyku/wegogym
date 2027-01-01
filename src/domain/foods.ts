/**
 * Les aliments : ceux de la table de l'appli, et les miens (produits scannés, aliments créés, favoris).
 * Table : valeurs pour 100 g de l'USDA SR Legacy (domaine public), reprises de tempo-food-db (TempoLife, CC BY 4.0) ;
 * le choix, les noms et les portions sont ceux de l'appli.
 */
import TABLE from './foods.json';
import { nameKey } from './names';
import { cleanPer100, PORTION_NAME_MAX, readGrams } from './nutrition';
import { cleanLine } from './meals';
import type { Meal, MyFood, Per100, Portion, Product } from './types';

type Row = [id: string, en: string, fr: string, grams: number, kcal: number, protein: number, carbs: number, fat: number, kind?: 'veg' | 'drink'];

/** Un aliment prêt à être ajouté, d'où qu'il vienne. */
export interface FoodPick {
  ref: string;
  name: string;
  brand: string | null;
  /** Portion proposée. */
  grams: number;
  per100: Per100 | null;
  kind?: 'veg' | 'drink';
  processed?: boolean;
  favorite: boolean;
  imageId: string | null;
  product: Product | null;
}

interface Known { ref: string; en: string; fr: string; grams: number; per100: Per100; kind?: 'veg' | 'drink'; keys: string[] }
export const FOODS: readonly Known[] = (TABLE as unknown as Row[]).map(([ref, en, fr, grams, kcal, protein, carbs, fat, kind]) => ({ ref, en, fr, grams, per100: { kcal, protein, carbs, fat }, ...(kind && { kind }), keys: [nameKey(en), nameKey(fr)] }));
const BY_REF = new Map(FOODS.map((f) => [f.ref, f]));

/** L'identifiant d'un produit scanné. */
export const productRef = (barcode: string): string => `p-${barcode}`;

export function myPick(f: MyFood, lang: 'fr' | 'en'): FoodPick {
  const known = BY_REF.get(f.id);
  const kind = known?.kind ?? f.kind;
  return { ref: f.id, name: known ? known[lang] : f.name, brand: f.product?.brand ?? null, grams: f.grams, per100: known ? known.per100 : f.per100, ...(kind && { kind }), ...(f.product?.nova === 4 && { processed: true }), favorite: f.favorite, imageId: f.imageId, product: f.product };
}

const tablePick = (f: Known, lang: 'fr' | 'en'): FoodPick => ({ ref: f.ref, name: f[lang], brand: null, grams: f.grams, per100: f.per100, ...(f.kind && { kind: f.kind }), favorite: false, imageId: null, product: null });

/** Tous les aliments : les miens remplacent ceux de la table qu'ils reprennent. */
export function allFoods(mine: readonly MyFood[], lang: 'fr' | 'en'): FoodPick[] {
  const own = new Set(mine.map((f) => f.id));
  return [...mine.map((f) => myPick(f, lang)), ...FOODS.filter((f) => !own.has(f.ref)).map((f) => tablePick(f, lang))];
}

/** Cherche en français comme en anglais ; les noms qui commencent par ce qu'on tape d'abord. */
export function searchFoods(foods: readonly FoodPick[], query: string): FoodPick[] {
  const full = nameKey(query.slice(0, 80));
  const words = full.split(' ').filter(Boolean);
  if (words.length === 0) return [...foods];
  const scored = foods.flatMap((f) => {
    const keys = [...new Set([nameKey(f.name), nameKey(`${f.name} ${f.brand ?? ''}`), ...(BY_REF.get(f.ref)?.keys ?? [])])];
    const score = Math.min(...keys.map((k) => (k === full ? 0 : k.startsWith(full) ? 1 : words.every((w) => k.split(' ').some((x) => x.startsWith(w))) ? 2 : words.every((w) => k.includes(w)) ? 3 : Infinity)));
    return score === Infinity ? [] : [{ f, score: score - (f.favorite ? 0.5 : 0) }];
  });
  return scored.sort((a, b) => a.score - b.score || a.f.name.length - b.f.name.length || a.f.name.localeCompare(b.f.name)).map((x) => x.f);
}

/** Les aliments mangés récemment, le dernier d'abord, avec la quantité de la dernière fois. */
export function recentFoods(meals: readonly Meal[], foods: readonly FoodPick[], limit = 12): FoodPick[] {
  const by = new Map(foods.map((f) => [f.ref, f]));
  const out = new Map<string, FoodPick>();
  for (const m of [...meals].sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time))) {
    for (const p of [...(m.portions ?? [])].reverse()) {
      const f = p.ref ? by.get(p.ref) : undefined;
      if (f && !out.has(f.ref)) out.set(f.ref, { ...f, grams: p.grams });
      if (out.size >= limit) return [...out.values()];
    }
  }
  return [...out.values()];
}

export const portionOf = (f: FoodPick, grams: number): Portion => ({ ref: f.ref, name: f.name, grams, per100: f.per100, ...(f.kind && { kind: f.kind }), ...(f.processed && { processed: true as const }) });

/** L'aliment d'une portion déjà notée : le mien ou celui de la table, sinon reconstruit d'après elle. */
export const pickOf = (p: Portion, foods: readonly FoodPick[]): FoodPick => {
  const f = p.ref ? foods.find((x) => x.ref === p.ref) : undefined;
  return f ? { ...f, grams: p.grams, per100: p.per100 ?? f.per100 } : { ref: p.ref ?? '', name: p.name, brand: null, grams: p.grams, per100: p.per100, ...(p.kind && { kind: p.kind }), ...(p.processed && { processed: true }), favorite: false, imageId: null, product: null };
};

/** Ce qui s'enregistre pour se souvenir d'un aliment. */
export const toMyFood = (f: FoodPick, patch: Partial<Pick<MyFood, 'favorite' | 'grams' | 'per100'>> = {}): MyFood => ({ id: f.ref, name: f.name, per100: f.per100, grams: f.grams, favorite: f.favorite, ...(f.kind && { kind: f.kind }), product: f.product, imageId: f.imageId, ...patch });

/** Le formulaire « créer un aliment » relu. */
export function readFood(id: string, i: { name: string; grams: string; kcal: string; protein: string; carbs: string; fat: string }): { ok: true; food: MyFood } | { ok: false; error: string } {
  const name = cleanLine(i.name, PORTION_NAME_MAX);
  if (!name) return { ok: false, error: 'Give the food a name.' };
  const grams = readGrams(i.grams);
  if (grams === null) return { ok: false, error: 'Enter a real number of grams.' };
  const per100 = readPer100(i);
  if (!per100) return { ok: false, error: 'Check the four values for 100 g.' };
  return { ok: true, food: { id, name, per100, grams, favorite: false, product: null, imageId: null } };
}

/** Les quatre valeurs tapées. null si l'une manque ou n'a pas de sens. */
export function readPer100(i: { kcal: string; protein: string; carbs: string; fat: string }): Per100 | null {
  const n = (s: string): number => (s.trim() === '' ? NaN : Number(s.trim().replace(',', '.')));
  return cleanPer100({ kcal: n(i.kcal), protein: n(i.protein), carbs: n(i.carbs), fat: n(i.fat) });
}
