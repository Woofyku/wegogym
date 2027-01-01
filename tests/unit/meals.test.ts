import { describe, expect, it } from 'vitest';
import { toggleIntake, weekIntakes } from '../../src/domain/intakes';
import { MEAL_TAGS, aroundWorkout, mealFacts, mealImage, newMeal, usualMeals, weekMeals } from '../../src/domain/meals';
import { fitSize } from '../../src/ui/lib/photo';
import type { Meal, MealDetail } from '../../src/domain/types';
import { mkSession } from '../helpers/factories';

const meal = (id: string, date: string, time = '12:00', o: Partial<Meal> = {}): Meal => ({ id, date, time, tags: ['protein'], name: null, imageId: null, detail: null, product: null, ...o });

describe('newMeal', () => {
  const base = { date: '2026-03-02', time: '12:30', tags: [], name: null, imageId: null };
  it('une photo seule suffit ; les cases sont rangées dans l’ordre, sans doublon', () => {
    expect(newMeal('m1', { ...base, imageId: 'im-1' })).toEqual({ ok: true, meal: { id: 'm1', ...base, imageId: 'im-1', detail: null, product: null } });
    expect(newMeal('m1', { ...base, tags: ['drink', 'protein', 'drink'] })).toMatchObject({ ok: true, meal: { tags: ['protein', 'drink'] } });
  });
  it('le nom est nettoyé ; vide = aucun nom', () => {
    expect(newMeal('m1', { ...base, name: '  Poke\u202E   bowl ' })).toMatchObject({ ok: true, meal: { name: 'Poke bowl' } });
    expect(newMeal('m1', { ...base, tags: ['veg'], name: '   ' })).toMatchObject({ ok: true, meal: { name: null } });
  });
  it.each([
    ['repas vide', {}],
    ['date impossible', { date: '2026-02-30', tags: ['veg'] }],
    ['heure impossible', { time: '24:00', tags: ['veg'] }],
    ['heure vide', { time: '', tags: ['veg'] }],
    ['nom trop long', { name: 'x'.repeat(61) }],
  ])('refuse : %s', (_, o) => {
    expect(newMeal('m1', { ...base, ...o } as never).ok).toBe(false);
  });
});

describe('weekMeals', () => {
  const list = [
    meal('a', '2026-03-02', '12:00', { tags: ['protein', 'veg'] }),
    meal('b', '2026-03-02', '08:00', { tags: ['carbs'] }),
    meal('c', '2026-03-08', '20:00'),
    meal('avant', '2026-03-01'),
    meal('après', '2026-03-09'),
  ];
  it('du lundi au dimanche ; jours du plus récent au plus ancien, repas dans l’ordre de la journée', () => {
    const w = weekMeals(list, '2026-03-02');
    expect(w.days.map((d) => [d.date, d.meals.map((m) => m.id)])).toEqual([['2026-03-08', ['c']], ['2026-03-02', ['b', 'a']]]);
    expect(w.total).toBe(3);
    expect(w.byTag).toEqual({ protein: 2, veg: 1, carbs: 1, drink: 0 });
  });
  it('une boisson seule n’est pas un repas : elle ne fait pas baisser « protéines »', () => {
    const w = weekMeals([...list, meal('café', '2026-03-03', '10:00', { tags: ['drink'] })], '2026-03-02');
    expect([w.total, w.byTag.protein, w.byTag.drink]).toEqual([3, 2, 1]);
    expect(w.days.find((d) => d.date === '2026-03-03')!.meals).toHaveLength(1);
  });
  it('semaine vide', () => {
    expect(weekMeals([], '2026-03-02')).toEqual({ total: 0, byTag: { protein: 0, veg: 0, carbs: 0, drink: 0 }, days: [] });
  });
});

describe('repas habituels', () => {
  const list = [
    meal('1', '2026-03-01', '12:00', { name: 'Skyr', tags: ['protein'], imageId: 'im-1' }),
    meal('2', '2026-03-02', '12:00', { name: 'skyr', tags: ['protein', 'carbs'] }),
    meal('3', '2026-03-05', '12:00', { name: 'Poke bowl', tags: ['veg'] }),
    meal('4', '2026-03-06'),
  ];
  it('les repas nommés, du plus fréquent au moins fréquent, avec les cases de la dernière fois', () => {
    expect(usualMeals(list)).toEqual([
      { name: 'skyr', tags: ['protein', 'carbs'], detail: null, product: null, portions: [], count: 2 },
      { name: 'Poke bowl', tags: ['veg'], detail: null, product: null, portions: [], count: 1 },
    ]);
    expect(usualMeals(list, 1)).toHaveLength(1);
  });
  it('sans photo, un repas habituel reprend la photo la plus récente du même nom', () => {
    expect(mealImage(list[1]!, list)).toBe('im-1');
    expect(mealImage(list[0]!, list)).toBe('im-1');
    expect(mealImage(list[2]!, list)).toBeNull();
    expect(mealImage(list[3]!, list)).toBeNull();
  });
});

it('quatre cases, protéines en premier', () => expect(MEAL_TAGS).toEqual(['protein', 'veg', 'carbs', 'drink']));

it('la photo tient dans 900 px, sans jamais être agrandie', () => {
  expect([fitSize(4000, 3000), fitSize(3000, 4000), fitSize(300, 200), fitSize(9000, 2)]).toEqual([[900, 675], [675, 900], [300, 200], [900, 1]]);
});

const detail = (o: Partial<MealDetail> = {}): MealDetail => ({ foods: [], sources: [], cooking: [], size: null, origin: null, ...o });

describe('détail du repas', () => {
  const base = { date: '2026-03-02', time: '12:30', tags: [], name: null, imageId: null };
  it('aliments nettoyés, sans doublon ni excès ; un détail vide disparaît', () => {
    const r = newMeal('m', { ...base, detail: detail({ foods: [{ name: ' Riz\u202E ', produce: false }, { name: 'riz', produce: false }, { name: ' ', produce: true }], sources: ['plant', 'meat', 'meat'] }) });
    expect(r).toMatchObject({ ok: true, meal: { detail: { foods: [{ name: 'Riz', produce: false }], sources: ['meat', 'plant'] } } });
    expect(newMeal('m', { ...base, tags: ['veg'], detail: detail() })).toMatchObject({ ok: true, meal: { detail: null } });
    const many = newMeal('m', { ...base, detail: detail({ foods: Array.from({ length: 30 }, (_, i) => ({ name: `${i} ${'x'.repeat(90)}`, produce: false })) }) });
    expect(many.ok && many.meal.detail!.foods.length).toBe(12);
    expect(many.ok && Math.max(...many.meal.detail!.foods.map((f) => f.name.length))).toBe(40);
  });
  it('bilan : poisson, friture, industriel, fruits et légumes différents', () => {
    const f = (name: string, produce = true) => ({ name, produce });
    expect(
      mealFacts([
        meal('a', '2026-03-02', '12:00', { detail: detail({ sources: ['fish'], cooking: ['fried'], foods: [f('Brocolis'), f('riz', false)] }) }),
        meal('b', '2026-03-03', '12:00', { detail: detail({ sources: ['fish', 'eggs'], foods: [f('brocoli'), f('Pêche')], origin: 'processed' }) }),
        meal('c', '2026-03-04', '12:00', { product: { barcode: '3017620422003', name: 'X', brand: null, nutriScore: 'e', nova: 4, ingredients: null } }),
        meal('d', '2026-03-05'),
      ]),
    ).toEqual({ fish: 2, fried: 1, processed: 2, produce: 2 });
  });
  it('avant ou après la séance, à l’heure du téléphone', () => {
    const iso = (t: string) => new Date(`2026-03-02T${t}:00`).toISOString();
    const s = [mkSession('s', '2026-03-02', [], { startedAt: iso('18:00'), endedAt: iso('19:15') }), mkSession('vieux', '2026-03-02', [], { startedAt: null, endedAt: null })];
    const at = (t: string) => aroundWorkout(meal('m', '2026-03-02', t), s);
    expect(['14:59', '15:00', '17:59', '18:30', '19:15', '21:15', '21:16'].map(at)).toEqual([null, 'before', 'before', null, 'after', 'after', null]);
  });
});

describe('créatine et whey', () => {
  it('une seule fiche par jour, on coche et on décoche', () => {
    const a = toggleIntake([], '2026-03-02', 'creatine');
    expect(a).toEqual({ id: 'intake-2026-03-02', date: '2026-03-02', creatine: true, whey: false });
    const b = toggleIntake([a], '2026-03-02', 'whey');
    expect([b.creatine, b.whey]).toEqual([true, true]);
    expect(toggleIntake([b], '2026-03-02', 'creatine')).toMatchObject({ creatine: false, whey: true });
    expect(weekIntakes([b], '2026-03-02').map((x) => x.creatine)).toEqual([true, false, false, false, false, false, false]);
  });
});
