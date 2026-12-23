import { describe, expect, it } from 'vitest';
import { MealAnswer, mealPrompt, readAnswer } from '../../src/domain/meal-ai';

const ANSWER: MealAnswer = {
  is_food: true,
  short_name: 'Poulet, riz, brocolis',
  foods: [{ name: 'poulet', is_fruit_or_vegetable: false }, { name: 'riz', is_fruit_or_vegetable: false }, { name: 'brocolis', is_fruit_or_vegetable: true }],
  contains: { protein: true, vegetables: true, carbs: true, drink: false },
  protein_sources: ['meat'],
  cooking: ['grilled'],
  size: 'normal',
  origin: 'home',
  question: { text: 'Il y a une sauce ?', answers: [{ label: 'Crème', adds: { name: 'sauce à la crème', is_fruit_or_vegetable: false } }, { label: 'Non', adds: null }] },
};

describe('réponse de l’IA', () => {
  it('devient des cases, des aliments et une question', () => {
    expect(readAnswer(ANSWER)).toEqual({
      name: 'Poulet, riz, brocolis',
      tags: ['protein', 'veg', 'carbs'],
      detail: { foods: [{ name: 'poulet', produce: false }, { name: 'riz', produce: false }, { name: 'brocolis', produce: true }], sources: ['meat'], cooking: ['grilled'], size: 'normal', origin: 'home' },
      question: { text: 'Il y a une sauce ?', answers: [{ label: 'Crème', adds: { name: 'sauce à la crème', produce: false } }, { label: 'Non', adds: null }] },
    });
  });
  it('pas de nourriture = rien à proposer', () => expect(readAnswer({ ...ANSWER, is_food: false })).toBeNull());
  it('textes trop longs ou piégés : coupés et nettoyés ; une question sans choix est ignorée', () => {
    const r = readAnswer({ ...ANSWER, short_name: `\u202E${'x'.repeat(500)}`, question: { text: 'Quoi ?', answers: [{ label: 'Oui', adds: null }] } })!;
    expect(r.name).toBe('x'.repeat(60));
    expect(r.question).toBeNull();
  });
});

it('la consigne : langue, repas habituels, jamais de calories', () => {
  expect(mealPrompt('fr', ['Skyr "matin"'])).toMatch(/in French[\s\S]*\["Skyr \\"matin\\""\]/);
  expect(mealPrompt('en', [])).not.toContain('usual meals');
  expect(mealPrompt('en', [])).toContain('never calories');
});
