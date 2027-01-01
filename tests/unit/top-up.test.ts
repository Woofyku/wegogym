import { describe, expect, it } from 'vitest';
import { allFoods } from '../../src/domain/foods';
import { toggleIntake, usualShake, withShake } from '../../src/domain/intakes';
import { averageDay, dayFacts } from '../../src/domain/nutrition';
import { proteinLeft, topUps } from '../../src/domain/top-up';
import { widgetState } from '../../src/domain/widget';
import { emptyPlan, setTemplateDay, setWeekDays } from '../../src/domain/planning';
import type { Intake, Meal, Portion } from '../../src/domain/types';
import { mkPlaylist, mkSession } from '../helpers/factories';

const DAY = '2026-03-04'; // un mercredi
const WHEY: Portion = { ref: 'whey', name: 'Whey protein', grams: 30, per100: { kcal: 400, protein: 80, carbs: 8, fat: 5 } };
const meal = (o: Partial<Meal>): Meal => ({ id: 'm', date: DAY, time: '12:30', tags: [], name: null, imageId: null, detail: null, product: null, ...o });
const rice: Portion = { ref: null, name: 'Rice', grams: 200, per100: { kcal: 130, protein: 3, carbs: 28, fat: 0 } };
const intake = (date: string, shake?: Portion): Intake => ({ id: `intake-${date}`, date, creatine: true, whey: !!shake, ...(shake && { shake }) });

describe('shaker de whey', () => {
  it('la dose du dernier shaker revient toute seule ; décocher la retire, la créatine ne bouge pas', () => {
    const all = [intake('2026-03-01', { ...WHEY, grams: 25 }), intake('2026-03-03', WHEY), intake('2026-02-01', { ...WHEY, grams: 50 })];
    expect(usualShake(all)).toEqual(WHEY);
    const on = toggleIntake(all, DAY, 'whey');
    expect(on).toEqual({ id: `intake-${DAY}`, date: DAY, creatine: false, whey: true, shake: WHEY });
    expect(toggleIntake([on], DAY, 'creatine')).toEqual({ ...on, creatine: true });
    expect(toggleIntake([on], DAY, 'whey')).toEqual({ id: `intake-${DAY}`, date: DAY, creatine: false, whey: false });
    expect(toggleIntake([], DAY, 'whey')).toEqual({ id: `intake-${DAY}`, date: DAY, creatine: false, whey: true }); // jamais réglée
    expect(withShake(on, false, WHEY).shake).toBeUndefined();
  });
  it('compte dans la journée et la moyenne, mais un shaker seul n’est pas une journée notée', () => {
    const list = [meal({ portions: [rice] })];
    const taken = [intake(DAY, WHEY), intake('2026-03-03', WHEY)];
    expect(dayFacts(list, DAY, taken)).toMatchObject({ kcal: 380, protein: 30, counted: 1 });
    expect(dayFacts([], DAY, taken)).toMatchObject({ kcal: 120, counted: 0 });
    expect(averageDay(list, ['2026-03-03', DAY], taken)).toMatchObject({ days: 1, kcal: 380 });
  });
});

describe('ce qu’il reste de protéines', () => {
  const target = { kcal: 2000, protein: 60, carbs: 250, fat: 60 };
  const foods = allFoods([], 'en').filter((f) => ['chicken-breast', 'greek-yogurt-0', 'banana', 'soy-sauce', 'egg'].includes(f.ref));
  const day = dayFacts([meal({ portions: [rice] })], DAY);
  it('rien à dire sans objectif, avant le premier repas, ou quand c’est presque bon', () => {
    expect([proteinLeft(day, null), proteinLeft(dayFacts([], DAY), target), proteinLeft(day, { ...target, protein: 15 }), proteinLeft(day, target)]).toEqual([null, null, null, 54]);
    expect(topUps(day, null, foods)).toEqual([]);
  });
  it('des aliments protéinés, à des quantités qu’on mange vraiment, favoris d’abord', () => {
    const r = topUps(day, target, foods);
    expect(r.map((x) => x.food.ref)).toEqual(['chicken-breast', 'greek-yogurt-0', 'egg']); // ni banane, ni sauce soja
    expect(r[0]).toMatchObject({ grams: 170, protein: 53 });
    for (const x of r) expect([x.grams <= 2 * x.food.grams, x.grams % 5, x.protein <= 54]).toEqual([true, 0, true]);
    expect(topUps(day, target, foods.map((f) => ({ ...f, favorite: f.ref === 'egg' })))[0]!.food.ref).toBe('egg');
  });
  it('les calories qui restent limitent la quantité ; une journée trop pleine garde de la place pour un aliment maigre', () => {
    const full = { ...day, kcal: 1900 };
    for (const x of topUps(full, target, foods)) expect(x.kcal).toBeLessThanOrEqual(150);
    expect(topUps({ ...day, kcal: 9000 }, target, foods).length).toBeGreaterThan(0);
  });
});

describe('widgets', () => {
  const playlists = [mkPlaylist('push', [['a'], ['b']], 'Push'), mkPlaylist('pull', [['a']], 'Pull')];
  let plan = setTemplateDay(setTemplateDay(emptyPlan(), 0, ['push']), 2, ['pull']);
  const set = setWeekDays(plan, '2026-03-02', [0, 2, 4], true);
  if (set.ok) plan = set.plan;
  const base = { plan, playlists, sessions: [mkSession('s', '2026-03-02', ['a'], { playlistId: 'push', title: 'Push' })], active: null, meals: [meal({ portions: [rice] })], intakes: [intake(DAY, WHEY)], target: { kcal: 2400, protein: 150, carbs: 280, fat: 70 }, lang: 'en' as const, today: DAY };
  it('les séances à venir sur deux semaines, la semaine, les calories du jour', () => {
    const w = widgetState(base);
    expect(w.next.map((x) => [x.date, x.title, x.exercises])).toEqual([['2026-03-04', 'Pull', 1], ['2026-03-09', 'Push', 2], ['2026-03-11', 'Pull', 1], ['2026-03-16', 'Push', 2]]);
    expect(w.week).toEqual({ start: '2026-03-02', days: [2, 0, 1, 0, 1, 0, 0], done: 1, goal: 3 });
    expect(w.food).toEqual({ kcal: 380, protein: 30, kcalGoal: 2400, proteinGoal: 150 });
  });
  it('séance du jour faite : la suivante ; sans rien : vide, sans erreur', () => {
    const done = mkSession('d', DAY, ['a'], { playlistId: 'pull', title: 'Pull' });
    expect(widgetState({ ...base, sessions: [...base.sessions, done] }).next[0]).toMatchObject({ date: '2026-03-09' });
    expect(widgetState({ ...base, active: done }).active).toBe('Pull');
    expect(widgetState({ ...base, plan: emptyPlan(), playlists: [], sessions: [], meals: [], intakes: [], target: null })).toMatchObject({ next: [], week: { done: 0, goal: 0 }, food: { kcal: 0, kcalGoal: null } });
  });
  it('rien de privé : ni poids du corps, ni nom', () => {
    const w = widgetState({ ...base, body: [{ weightKg: 78 }], profile: { name: 'Max' } } as Parameters<typeof widgetState>[0]);
    expect(Object.keys(w).sort()).toEqual(['active', 'food', 'lang', 'next', 'today', 'v', 'week']);
    expect(JSON.stringify(w)).not.toMatch(/78|Max/);
  });
});
