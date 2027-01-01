import { describe, expect, it } from 'vitest';
import { MealAnswer, mealPrompt, readAnswer } from '../../src/domain/meal-ai';

const ANSWER: MealAnswer = {
  is_food: true,
  short_name: 'Poulet, riz, brocolis',
  foods: [{ name: 'poulet', is_fruit_or_vegetable: false, grams: 150, per_100g: { kcal: 165, protein: 31, carbs: 0, fat: 4 } }, { name: 'riz', is_fruit_or_vegetable: false, grams: null, per_100g: { kcal: 165, protein: 31, carbs: 0, fat: 4 } }, { name: 'brocolis', is_fruit_or_vegetable: true, grams: 80, per_100g: null }],
  contains: { protein: true, vegetables: true, carbs: true, drink: false },
  protein_sources: ['meat'],
  cooking: ['grilled'],
  size: 'normal',
  origin: 'home',
  question: { text: 'Il y a une sauce ?', answers: [{ label: 'Crème', adds: { name: 'sauce à la crème', is_fruit_or_vegetable: false, grams: 30, per_100g: { kcal: 200, protein: 2, carbs: 4, fat: 20 } } }, { label: 'Non', adds: null }] },
};

describe('réponse de l’IA', () => {
  it('devient des cases, des aliments et une question', () => {
    expect(readAnswer(ANSWER)).toEqual({
      name: 'Poulet, riz, brocolis',
      tags: ['protein', 'veg', 'carbs'],
      detail: { foods: [{ name: 'poulet', produce: false }, { name: 'riz', produce: false }, { name: 'brocolis', produce: true }], sources: ['meat'], cooking: ['grilled'], size: 'normal', origin: 'home' },
      question: { text: 'Il y a une sauce ?', answers: [{ label: 'Crème', adds: { name: 'sauce à la crème', produce: false, portion: { ref: null, name: 'sauce à la crème', grams: 30, per100: { kcal: 200, protein: 2, carbs: 4, fat: 20 } } } }, { label: 'Non', adds: null }] },
      // le riz n'a pas de quantité, les brocolis pas de valeurs : rien n'est inventé pour eux
      portions: [{ ref: null, name: 'poulet', grams: 150, per100: { kcal: 165, protein: 31, carbs: 0, fat: 4 } }],
    });
  });
  it('valeurs impossibles : l’aliment reste, sans calories', () => {
    const r = readAnswer({ ...ANSWER, foods: [{ name: 'riz', is_fruit_or_vegetable: false, grams: 1e9, per_100g: { kcal: 130, protein: 3, carbs: 28, fat: 0 } }, { name: 'pain', is_fruit_or_vegetable: false, grams: 50, per_100g: { kcal: -3, protein: 3, carbs: 28, fat: 0 } }] })!;
    expect([r.detail!.foods.length, r.portions]).toEqual([2, []]);
  });
  it('pas de nourriture = rien à proposer', () => expect(readAnswer({ ...ANSWER, is_food: false })).toBeNull());
  it('textes trop longs ou piégés : coupés et nettoyés ; une question sans choix est ignorée', () => {
    const r = readAnswer({ ...ANSWER, short_name: `\u202E${'x'.repeat(500)}`, question: { text: 'Quoi ?', answers: [{ label: 'Oui', adds: null }] } })!;
    expect(r.name).toBe('x'.repeat(60));
    expect(r.question).toBeNull();
  });
});

it('la consigne : langue, repas habituels, quantités et valeurs pour 100 g', () => {
  expect(mealPrompt('fr', ['Skyr "matin"'])).toMatch(/in French[\s\S]*\["Skyr \\"matin\\""\]/);
  expect(mealPrompt('en', [])).not.toContain('usual meals');
  expect(mealPrompt('en', [])).toMatch(/grams and per_100g, for every food/);
});
