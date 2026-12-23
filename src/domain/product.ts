/** Code-barres et fiche Open Food Facts. La réponse du service est traitée comme une entrée non fiable. */
import { cleanLine } from './meals';
import type { MealTag, Product } from './types';

/** Garde les chiffres et vérifie la clé de contrôle (EAN-13, EAN-8, UPC-A). null = pas un code de produit. */
export function cleanBarcode(text: string): string | null {
  const code = text.replace(/[\s-]/g, '');
  if (!/^(\d{8}|\d{12}|\d{13})$/.test(code)) return null;
  const digits = [...code].map(Number).reverse();
  const sum = digits.slice(1).reduce((n, d, i) => n + d * (i % 2 === 0 ? 3 : 1), 0);
  if ((10 - (sum % 10)) % 10 !== digits[0]) return null;
  return code.length === 12 ? `0${code}` : code;
}

export interface FoundProduct {
  product: Product;
  /** Cases devinées d'après la catégorie, à corriger au besoin. */
  tags: MealTag[];
  imageUrl: string | null;
}

export const PRODUCT_NAME_MAX = 100;
export const PRODUCT_BRAND_MAX = 60;
export const INGREDIENTS_MAX = 1500;
export const PRODUCT_IMAGE_HOST = 'images.openfoodfacts.org';

type Json = Record<string, unknown>;
const isObject = (x: unknown): x is Json => typeof x === 'object' && x !== null && !Array.isArray(x);
const line = (x: unknown, max: number): string | null => (typeof x === 'string' ? cleanLine(x, max) || null : null);

const CATEGORY_TAG: [RegExp, MealTag][] = [
  [/^en:(meats?|fishes|seafood|eggs|yogurts|cheeses|skyrs?|fermented-milk-products|protein-.*|legumes|tofu|meat-alternatives|prepared-meats)$/, 'protein'],
  [/^en:(fruits-and-vegetables-based-foods|vegetables-based-foods|fruits-based-foods|vegetables|fruits|salads|vegetable-soups)$/, 'veg'],
  [/^en:(cereals-and-potatoes|cereals-and-their-products|breads|pastas|rices|breakfast-cereals|potatoes|biscuits-and-cakes)$/, 'carbs'],
  [/^en:beverages$/, 'drink'],
];

/** null = produit inconnu ou réponse inutilisable. */
export function readProduct(json: unknown, barcode: string, lang: 'fr' | 'en'): FoundProduct | null {
  const p = isObject(json) && isObject(json.product) ? json.product : null;
  if (!p) return null;
  const name = line(p[`product_name_${lang}`], PRODUCT_NAME_MAX) ?? line(p.product_name, PRODUCT_NAME_MAX);
  if (!name) return null;
  const score = typeof p.nutriscore_grade === 'string' && /^[a-e]$/.test(p.nutriscore_grade) ? (p.nutriscore_grade as Product['nutriScore']) : null;
  const nova = [1, 2, 3, 4].includes(Number(p.nova_group)) ? (Number(p.nova_group) as Product['nova']) : null;
  const cats = Array.isArray(p.categories_tags) ? p.categories_tags.filter((x): x is string => typeof x === 'string') : [];
  const tags = CATEGORY_TAG.filter(([re]) => cats.some((c) => re.test(c))).map(([, tag]) => tag);
  let imageUrl: string | null = null;
  try {
    const u = new URL(String(p.image_front_url));
    if (u.protocol === 'https:' && u.hostname === PRODUCT_IMAGE_HOST) imageUrl = u.href;
  } catch {
    // pas de photo
  }
  return {
    product: { barcode, name, brand: line(String(p.brands ?? '').split(',')[0], PRODUCT_BRAND_MAX), nutriScore: score, nova, ingredients: line(p[`ingredients_text_${lang}`], INGREDIENTS_MAX) ?? line(p.ingredients_text, INGREDIENTS_MAX) },
    tags,
    imageUrl,
  };
}
