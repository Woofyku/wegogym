import { describe, expect, it } from 'vitest';
import { MEAL_TAGS, mealImage, newMeal, usualMeals, weekMeals } from '../../src/domain/meals';
import { fitSize } from '../../src/ui/lib/photo';
import type { Meal } from '../../src/domain/types';

const meal = (id: string, date: string, time = '12:00', o: Partial<Meal> = {}): Meal => ({ id, date, time, tags: ['protein'], name: null, imageId: null, ...o });

describe('newMeal', () => {
  const base = { date: '2026-03-02', time: '12:30', tags: [], name: null, imageId: null };
  it('une photo seule suffit ; les cases sont rangées dans l’ordre, sans doublon', () => {
    expect(newMeal('m1', { ...base, imageId: 'im-1' })).toEqual({ ok: true, meal: { id: 'm1', ...base, imageId: 'im-1' } });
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
      { name: 'skyr', tags: ['protein', 'carbs'], count: 2 },
      { name: 'Poke bowl', tags: ['veg'], count: 1 },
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
