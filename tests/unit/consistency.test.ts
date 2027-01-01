import { describe, expect, it } from 'vitest';
import { consistency, CONSISTENCY_WEEKS, weekStreak } from '../../src/domain/consistency';
import type { Run } from '../../src/domain/types';
import { mkSession, mkSet } from '../helpers/factories';

const TODAY = '2026-03-04'; // un mercredi
const done = (id: string, date: string | null, sets = 2) => { const s = mkSession(id, date, ['a']); return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: Array.from({ length: sets }, () => mkSet()) })) }; };
const run = (date: string): Run => ({ id: date, date, distanceKm: 5, durationMin: 30, note: null } as Run);

describe('régularité', () => {
  it('douze semaines du lundi au dimanche, la dernière est la nôtre ; les jours à venir restent vides', () => {
    const c = consistency([], [], TODAY);
    expect([c.weeks.length, c.weeks[0]!.start, c.weeks.at(-1)!.start, c.active]).toEqual([CONSISTENCY_WEEKS, '2025-12-15', '2026-03-02', 0]);
    expect(c.weeks.at(-1)!.days.map((d) => d.level)).toEqual([0, 0, 0, null, null, null, null]);
  });
  it('plus vif quand il y a plus de séries ; deux séances le même jour s’ajoutent ; une course compte', () => {
    const c = consistency([done('1', '2026-03-02', 5), done('2', '2026-03-02', 5), done('3', '2026-03-03', 25), done('sans date', null, 30), done('vieux', '2020-01-01')], [run('2026-03-04'), run('2026-03-03')], TODAY);
    expect(c.weeks.at(-1)!.days.slice(0, 3).map((d) => d.level)).toEqual([2, 4, 1]);
    expect(c.active).toBe(3);
  });
  it('semaines d’affilée : celle en cours ne casse rien tant qu’elle n’est pas finie', () => {
    const s = [done('1', '2026-02-24'), done('2', '2026-02-17'), done('3', '2026-02-02')];
    expect(weekStreak(s, [], TODAY)).toBe(2);
    expect(weekStreak([...s, done('4', TODAY)], [], TODAY)).toBe(3);
    expect(weekStreak(s, [run('2026-02-10')], TODAY)).toBe(4);
    expect(weekStreak(s, [], '2026-03-09')).toBe(0);
    expect(weekStreak([done('x', null), done('y', '2027-01-01')], [], TODAY)).toBe(0);
  });
});
