import { describe, expect, it } from 'vitest';
import { allFoods, FOODS, myPick, pickOf, portionOf, productRef, readFood, recentFoods, searchFoods, toMyFood } from '../../src/domain/foods';
import { addPortions, averageDay, cleanPer100, dayFacts, isBlank, mealFactsOf, PORTIONS_MAX, portionTags, readGrams, readTarget, slotOf, slotTime, suggestTarget, withPortions } from '../../src/domain/nutrition';
import { mealFacts, newMeal, usualMeals } from '../../src/domain/meals';
import type { Meal, MyFood, Portion } from '../../src/domain/types';

const DAY = '2026-03-02';
const CHICKEN: Portion = { ref: 'x', name: 'Chicken', grams: 200, per100: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 } };
const SALAD: Portion = { ref: null, name: 'Salad', grams: 100, per100: { kcal: 15, protein: 1, carbs: 3, fat: 0 }, kind: 'veg' };
const meal = (o: Partial<Meal> = {}): Meal => ({ id: 'm', date: DAY, time: '12:30', tags: [], name: null, imageId: null, detail: null, product: null, ...o });
const add = (meals: Meal[], portions: Portion[], now: string | null = '12:40', slot: 'lunch' | 'dinner' = 'lunch', id = 'new') => addPortions(meals, { date: DAY, slot, portions, now, id });

describe('calories d’une journée', () => {
  it('portion × grammes ; les repas sans chiffres sont comptés à part', () => {
    const list = [meal({ portions: [CHICKEN, SALAD] }), meal({ id: 'photo', imageId: 'im' }), meal({ id: 'hier', date: '2026-03-01', portions: [CHICKEN] })];
    const d = dayFacts(list, DAY);
    expect([d.kcal, d.protein, d.counted, d.uncounted]).toEqual([345, 63, 1, 1]);
    expect(mealFactsOf(list[1]!)).toBeNull();
    expect(mealFactsOf(meal({ portions: [{ ...SALAD, per100: null }] }))).toBeNull();
    expect(averageDay(list, ['2026-02-28', '2026-03-01', DAY])).toMatchObject({ days: 2, kcal: 337.5 }); // un jour vide ne baisse pas la moyenne
    expect(averageDay([], [DAY])).toBeNull();
  });
  it('grammes et valeurs : virgule acceptée, n’importe quoi refusé', () => {
    expect(['150', ' 12,5 ', '0', '-3', '', 'abc', '1e9', 'Infinity'].map(readGrams)).toEqual([150, 12.5, null, null, null, null, null, null]);
    expect(cleanPer100({ kcal: 62, protein: 10, carbs: 4, fat: NaN })).toBeNull();
    expect(cleanPer100({ kcal: 2000, protein: 10, carbs: 4, fat: 1 })).toBeNull();
    expect(cleanPer100({ kcal: '62', protein: 10, carbs: 4, fat: 1 })).toBeNull();
  });
  it('les moments se lisent à l’heure, et l’heure suit le moment choisi', () => {
    expect(['00:30', '04:00', '10:59', '11:00', '15:00', '18:00'].map(slotOf)).toEqual(['dinner', 'breakfast', 'breakfast', 'lunch', 'snack', 'dinner']);
    expect([slotTime('lunch', '12:10'), slotTime('dinner', '12:10'), slotTime('lunch', null)]).toEqual(['12:10', '20:00', '12:30']);
  });
});

describe('ajouter, changer, retirer', () => {
  it('les aliments d’un même moment forment un seul repas, jamais mélangé à un repas en photo ou nommé', () => {
    const first = add([], [CHICKEN]);
    expect(first).toMatchObject({ id: 'new', time: '12:40', tags: ['protein'], portions: [CHICKEN] });
    expect(add([first], [SALAD], '13:00', 'lunch', 'autre')).toMatchObject({ id: 'new', tags: ['protein', 'veg'], portions: [CHICKEN, SALAD] });
    for (const o of [{ name: 'Poke' }, { imageId: 'im' }]) expect(add([{ ...first, ...o }], [SALAD], '13:00', 'lunch', 'autre').id).toBe('autre');
    expect(add([first], [SALAD], '13:00', 'dinner', 'autre').id).toBe('autre');
    const full = { ...first, portions: Array.from({ length: PORTIONS_MAX }, () => SALAD) };
    expect(add([full], [SALAD], '13:00', 'lunch', 'autre').id).toBe('autre');
  });
  it('les cases suivent les aliments ; une case cochée à la main reste', () => {
    const m = withPortions(meal({ tags: ['carbs'] }), [CHICKEN, SALAD]);
    expect(m.tags).toEqual(['protein', 'veg', 'carbs']);
    const less = withPortions(m, [SALAD]);
    expect(less.tags).toEqual(['veg', 'carbs']);
    const empty = withPortions(add([], [CHICKEN]), []);
    expect([empty.portions, empty.tags, isBlank(empty)]).toEqual([undefined, [], true]);
    expect(isBlank(withPortions(less, []))).toBe(false); // il reste « féculents »
    expect(portionTags([{ ref: null, name: 'Cola', grams: 330, per100: { kcal: 42, protein: 0, carbs: 10.6, fat: 0 }, kind: 'drink' }])).toEqual(['drink']);
  });
  it('un repas fait d’aliments s’enregistre, se nettoie, et se retrouve dans les habituels', () => {
    const i = { date: DAY, time: '12:30', tags: [], name: 'Lunch box', imageId: null, portions: [CHICKEN, { ...SALAD, name: '  ' }] };
    const r = newMeal('m', i);
    expect(r).toMatchObject({ ok: true, meal: { portions: [CHICKEN] } });
    expect(usualMeals([r.ok ? r.meal : meal()])).toMatchObject([{ name: 'Lunch box', portions: [CHICKEN] }]);
    expect(mealFacts([meal({ portions: [SALAD, { ...CHICKEN, processed: true }] })])).toMatchObject({ processed: 1, produce: 1 });
  });
});

describe('objectif du jour', () => {
  it('valeurs plausibles seulement', () => {
    const ok = { kcal: '2400', protein: '150', carbs: '280', fat: '70' };
    expect(readTarget(ok)).toEqual({ ok: true, target: { kcal: 2400, protein: 150, carbs: 280, fat: 70 } });
    for (const bad of [{ kcal: '' }, { kcal: '20' }, { kcal: 'x' }, { protein: '900' }, { fat: '-1' }]) expect(readTarget({ ...ok, ...bad }).ok).toBe(false);
  });
  it('calculé d’après le profil : plus de jours ou l’envie de prendre du muscle en demandent plus ; rien sans poids, taille ou âge', () => {
    const me = { weightKg: 78, heightCm: 180, age: 31, scale: 'men' as const, aim: undefined, activeDays: 3 };
    const t = suggestTarget(me)!;
    // 10 × 78 + 6,25 × 180 − 5 × 31 + 5 = 1755, × 1,475 (trois jours)
    expect(t.kcal).toBe(2590);
    expect(Math.abs(4 * t.protein + 4 * t.carbs + 9 * t.fat - t.kcal)).toBeLessThan(5);
    expect(suggestTarget({ ...me, activeDays: 6 })!.kcal).toBeGreaterThan(t.kcal);
    expect(suggestTarget({ ...me, aim: 'muscle' })!.kcal).toBeGreaterThan(t.kcal);
    expect(suggestTarget({ ...me, aim: 'lose' })!.kcal).toBeLessThan(t.kcal);
    expect(suggestTarget({ ...me, scale: 'women' })!.kcal).toBeLessThan(t.kcal);
    for (const o of [{ weightKg: null }, { heightCm: undefined }, { age: null }, { age: 12 }]) expect(suggestTarget({ ...me, ...o })).toBeNull();
    expect(suggestTarget({ ...me, weightKg: 35, heightCm: 140, age: 80, scale: 'women', aim: 'lose' })!.kcal).toBe(1200); // jamais plus bas
  });
});

describe('table des aliments', () => {
  it('chaque ligne est complète, unique, et ses calories collent à ses nutriments', () => {
    expect(new Set(FOODS.map((f) => f.ref)).size).toBe(FOODS.length);
    expect(FOODS.length).toBeGreaterThan(140);
    for (const f of FOODS) {
      expect(f.en && f.fr && f.grams > 0, f.ref).toBeTruthy();
      expect(cleanPer100(f.per100), f.ref).toEqual(f.per100);
      expect(f.per100.protein + f.per100.carbs + f.per100.fat, f.ref).toBeLessThanOrEqual(101);
      // 4, 4 et 9 kcal par gramme ; les fibres et l'alcool expliquent les écarts
      const sum = 4 * f.per100.protein + 4 * f.per100.carbs + 9 * f.per100.fat;
      if (!/wine|beer|vodka|whisky/i.test(f.en)) expect(Math.abs(sum - f.per100.kcal), `${f.en} ${sum} ${f.per100.kcal}`).toBeLessThan(Math.max(25, f.per100.kcal * 0.45));
    }
  });
  it('en anglais, « poulet » trouve aussi ; accents et casse ignorés ; rien pour n’importe quoi', () => {
    const en = allFoods([], 'en');
    expect(searchFoods(en, 'poulet')[0]!.name).toMatch(/chicken/i);
    expect(searchFoods(en, 'CHICKEN').length).toBeGreaterThan(1);
    expect(searchFoods(allFoods([], 'fr'), 'pates')[0]!.name).toMatch(/pâtes/i);
    expect(searchFoods(en, 'zzzz')).toEqual([]);
    expect(searchFoods(en, '('.repeat(5000))).toEqual(en.length ? expect.any(Array) : []);
  });
  it('mes aliments passent devant ; un favori de la table garde ses valeurs et sa langue', () => {
    const banana = allFoods([], 'en').find((f) => f.name === 'Banana')!;
    const mine = toMyFood(banana, { favorite: true, grams: 90 });
    const all = allFoods([mine], 'fr');
    expect(all.filter((f) => f.ref === banana.ref)).toMatchObject([{ name: 'Banane', grams: 90, favorite: true, per100: banana.per100 }]);
    const skyr: MyFood = { id: productRef('3017620422003'), name: 'Skyr', per100: null, grams: 150, favorite: false, kind: 'veg', product: { barcode: '3017620422003', name: 'Skyr', brand: 'Siggi', nutriScore: null, nova: 4, ingredients: null }, imageId: null };
    expect(searchFoods(allFoods([skyr], 'en'), 'siggi')).toMatchObject([{ name: 'Skyr', processed: true, kind: 'veg' }]);
    expect(toMyFood(myPick(skyr, 'en'))).toEqual(skyr);
  });
  it('récents : le dernier mangé d’abord, avec sa quantité, une seule fois', () => {
    const all = allFoods([], 'en');
    const [a, b] = all as [typeof all[number], typeof all[number]];
    const list = [meal({ id: '1', date: '2026-03-01', portions: [portionOf(a, 40)] }), meal({ id: '2', portions: [portionOf(a, 70), portionOf(b, 10), SALAD] })];
    expect(recentFoods(list, all).map((f) => [f.ref, f.grams])).toEqual([[b.ref, 10], [a.ref, 70]]);
    expect(pickOf(SALAD, all)).toMatchObject({ name: 'Salad', grams: 100, favorite: false, kind: 'veg' });
  });
  it('créer un aliment : un nom, une portion et quatre valeurs', () => {
    const ok = { name: ' Pancake ', grams: '60', kcal: '227', protein: '6,4', carbs: '28', fat: '10' };
    expect(readFood('f-1', ok)).toEqual({ ok: true, food: { id: 'f-1', name: 'Pancake', grams: 60, per100: { kcal: 227, protein: 6.4, carbs: 28, fat: 10 }, favorite: false, product: null, imageId: null } });
    for (const bad of [{ name: ' ' }, { grams: '0' }, { fat: '' }, { protein: '150' }]) expect(readFood('f-1', { ...ok, ...bad }).ok).toBe(false);
  });
});
