/** Ce qu'il manque de protéines aujourd'hui, et de quoi le combler avec ce qu'on mange d'habitude. */
import type { FoodPick } from './foods';
import { portionFacts, type DayFacts, type DayTarget } from './nutrition';

/** En dessous, l'objectif est atteint à peu de chose près. */
export const ENOUGH = 10;
/** Une journée déjà pleine laisse quand même la place d'un aliment maigre. */
const ROOM = 150;
/** Sel, sauces et fromages râpés : riches sur le papier, jamais un plat. */
const MIN_PROTEIN = 6;

export interface TopUp {
  food: FoodPick;
  grams: number;
  protein: number;
  kcal: number;
}

/** Grammes de protéines qui restent ; null tant que rien n'est noté, ou quand c'est bon. */
export function proteinLeft(day: DayFacts, target: DayTarget | null): number | null {
  if (!target || day.counted === 0) return null;
  const left = Math.round(target.protein - day.protein);
  return left >= ENOUGH ? left : null;
}

/**
 * Les aliments qui comblent le mieux, favoris d'abord. Jamais plus de deux portions habituelles,
 * ni plus de calories qu'il n'en reste.
 */
export function topUps(day: DayFacts, target: DayTarget | null, foods: readonly FoodPick[], limit = 3): TopUp[] {
  const left = proteinLeft(day, target);
  if (left === null) return [];
  const room = Math.max(ROOM, target!.kcal - day.kcal);
  return foods
    .flatMap((food) => {
      const v = food.per100;
      if (!v || v.protein <= 0 || 4 * v.protein < 0.25 * v.kcal) return [];
      const most = Math.min(2 * food.grams, (left / v.protein) * 100, v.kcal > 0 ? (room / v.kcal) * 100 : Infinity);
      const grams = most >= 10 ? Math.floor(most / 5) * 5 : 0;
      const got = portionFacts({ grams, per100: v });
      return got.protein >= Math.min(MIN_PROTEIN, left) ? [{ food, grams, protein: Math.round(got.protein), kcal: Math.round(got.kcal) }] : [];
    })
    .sort((a, b) => Number(b.food.favorite) - Number(a.food.favorite) || b.protein - a.protein || a.kcal - b.kcal)
    .slice(0, limit);
}
