import { describe, expect, it } from 'vitest';
import { cleanBarcode, readProduct } from '../../src/domain/product';

const CODE = '3017620422003';
const answer = (product: object) => ({ status: 1, code: CODE, product });

describe('cleanBarcode', () => {
  it('EAN-13, EAN-8 et UPC-A (ramené à 13 chiffres), espaces ignorés', () => {
    expect([CODE, ' 3 017620 422003', '96385074', '036000291452'].map(cleanBarcode)).toEqual([CODE, CODE, '96385074', '0036000291452']);
  });
  it.each(['3017620422004', '123', '', 'abc', '30176204220035', '../../etc', '３０１７６２０４２２００３'])('refuse « %s »', (s) => expect(cleanBarcode(s)).toBeNull());
});

describe('readProduct', () => {
  it('nom dans la langue, marque, scores, cases devinées', () => {
    expect(
      readProduct(answer({ product_name: 'Skyr plain', product_name_fr: 'Skyr nature', brands: 'Siggi’s, Autre', nutriscore_grade: 'a', nova_group: 1, categories_tags: ['en:dairies', 'en:skyrs', 'en:fruits-and-vegetables-based-foods'], image_front_url: 'https://images.openfoodfacts.org/images/x.400.jpg', ingredients_text_fr: 'Lait  écrémé, ferments' }), CODE, 'fr'),
    ).toEqual({
      product: { barcode: CODE, name: 'Skyr nature', brand: 'Siggi’s', nutriScore: 'a', nova: 1, ingredients: 'Lait écrémé, ferments' },
      tags: ['protein', 'veg'],
      imageUrl: 'https://images.openfoodfacts.org/images/x.400.jpg',
      per100: null,
      serving: null,
    });
  });
  it('réponse pauvre ou bizarre : on garde ce qui est sûr', () => {
    const r = readProduct(answer({ product_name: `A\u202E${'b'.repeat(300)}`, nutriscore_grade: 'unknown', nova_group: 9, categories_tags: 'x', image_front_url: 'https://evil.example/x.jpg' }), CODE, 'fr')!;
    expect(r.product).toMatchObject({ brand: null, nutriScore: null, nova: null, ingredients: null });
    expect(r.product.name).toHaveLength(100);
    expect(r.product.name).not.toContain('\u202E');
    expect([r.tags, r.imageUrl]).toEqual([[], null]);
  });
  it.each([[null], ['x'], [[]], [{}], [{ status: 0 }], [answer({})], [answer({ product_name: ' ' })], [{ product: [] }]])('sans produit : %j', (x) => expect(readProduct(x, CODE, 'fr')).toBeNull());
  it('valeurs pour 100 g et portion ; les kJ servent si les kcal manquent', () => {
    const n = (nutriments: object, more: object = {}) => readProduct(answer({ product_name: 'x', nutriments, ...more }), CODE, 'fr')!;
    const grams = { proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 0.2 };
    expect(n({ 'energy-kcal_100g': 62, ...grams }, { serving_quantity: '150' })).toMatchObject({ per100: { kcal: 62, protein: 10, carbs: 4, fat: 0.2 }, serving: 150 });
    expect(n({ energy_100g: 418.4, ...grams }).per100!.kcal).toBe(100);
    // une valeur manquante ou impossible : pas de calories plutôt que de fausses
    expect(n({ 'energy-kcal_100g': 62, proteins_100g: 10 }).per100).toBeNull();
    expect(n({ 'energy-kcal_100g': 62, ...grams, fat_100g: 400 }).per100).toBeNull();
    expect(n({ 'energy-kcal_100g': 62, ...grams }, { serving_quantity: -5 }).serving).toBeNull();
  });
  it('photo : seulement le serveur d’images, en https', () => {
    for (const u of ['http://images.openfoodfacts.org/a.jpg', 'https://images.openfoodfacts.org.evil.fr/a.jpg', 'javascript:alert(1)']) expect(readProduct(answer({ product_name: 'x', image_front_url: u }), CODE, 'fr')!.imageUrl).toBeNull();
  });
});
