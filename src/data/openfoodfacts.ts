/** Seul endroit qui interroge Open Food Facts (base ouverte et gratuite). Seul le numéro du code-barres est envoyé. */
import { PRODUCT_IMAGE_HOST, readProduct, type FoundProduct } from '../domain/product';

const FIELDS = ['product_name', 'brands', 'nutriscore_grade', 'nova_group', 'categories_tags', 'image_front_url', 'ingredients_text', 'nutriments', 'serving_quantity'];
const PHOTO_MAX = 5 * 1024 * 1024;

const get = (url: string): Promise<Response> => fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(12_000) });

export type Lookup = { ok: true; found: FoundProduct } | { ok: false; why: 'offline' | 'unknown' };

/** `barcode` : déjà vérifié par `cleanBarcode`. */
export async function findProduct(barcode: string, lang: 'fr' | 'en'): Promise<Lookup> {
  try {
    const r = await get(`https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=${[...FIELDS, `product_name_${lang}`, `ingredients_text_${lang}`].join(',')}`);
    if (r.status === 404) return { ok: false, why: 'unknown' };
    if (!r.ok) return { ok: false, why: 'offline' };
    const found = readProduct(await r.json(), barcode, lang);
    return found ? { ok: true, found } : { ok: false, why: 'unknown' };
  } catch {
    return { ok: false, why: 'offline' };
  }
}

/** Photo du produit, ou null : le repas s'enregistre très bien sans elle. */
export async function productPhoto(url: string): Promise<Blob | null> {
  try {
    if (new URL(url).hostname !== PRODUCT_IMAGE_HOST) return null;
    const r = await get(url);
    if (!r.ok) return null;
    const blob = await r.blob();
    return blob.size <= PHOTO_MAX ? blob : null;
  } catch {
    return null;
  }
}
