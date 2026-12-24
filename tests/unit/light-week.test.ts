import { describe, expect, it } from 'vitest';
import { isLightWeek, lightTarget, lightWeekAdvice, lightWeekAhead, setLightWeek, type LightInput } from '../../src/domain/light-week';
import { addDays, emptyPlan } from '../../src/domain/planning';
import type { Plateau } from '../../src/domain/plateau';
import { mkSession, mkSet } from '../helpers/factories';

const TODAY = '2026-12-24'; // jeudi ; lundi = 21
const MON = '2026-12-21';
const stuck = (n: number): Plateau[] => Array.from({ length: n }, (_, i) => ({ exerciseId: `e${i}`, sessions: 4, tip: { kind: 'extra_set' } }));
const weeks = (...ago: number[]) => ago.map((n) => mkSession(`s${n}`, addDays(MON, -7 * n + 1), ['e0']));
const ask = (o: Partial<LightInput> = {}) => lightWeekAdvice({ plateaus: stuck(3), plan: emptyPlan(), sessions: weeks(1, 2, 3), today: TODAY, snoozedAt: null, ...o });

describe('proposer une semaine légère', () => {
  it('à partir de 3 exos bloqués en même temps', () => {
    expect(ask()).toEqual({ stuck: 3, start: MON });
    expect(ask({ plateaus: stuck(2) })).toBeNull();
  });
  it('semaine déjà commencée : la suivante', () => {
    expect(ask({ sessions: weeks(0, 1, 2, 3) })!.start).toBe('2026-12-28');
  });
  it('pas après une semaine sans séance : le repos est déjà pris', () => {
    expect(ask({ sessions: weeks(1, 3, 4) })).toBeNull();
    expect(ask({ sessions: weeks(1, 2, 3).map((s) => ({ ...s, date: null })) })).toBeNull();
  });
  it('« Pas maintenant » : silence pendant 2 semaines', () => {
    expect(ask({ snoozedAt: `${addDays(TODAY, -13)}T08:00:00.000Z` })).toBeNull();
    expect(ask({ snoozedAt: `${addDays(TODAY, -14)}T08:00:00.000Z` })).not.toBeNull();
  });
  it('pas deux semaines légères trop proches', () => {
    const after = (n: number) => ask({ plan: { ...emptyPlan(), lightWeeks: [addDays(MON, -7 * n)] } });
    expect([0, 1, 4, 5].map((n) => after(n) === null)).toEqual([true, true, true, false]);
  });
});

describe('prévoir et retirer', () => {
  it('une seule fois chaque lundi, triés, plan d’origine intact', () => {
    const plan = emptyPlan();
    const two = setLightWeek(setLightWeek(setLightWeek(plan, '2026-12-28', true), MON, true), MON, true);
    expect(two.lightWeeks).toEqual([MON, '2026-12-28']);
    expect(plan).toEqual(emptyPlan());
    expect(setLightWeek(setLightWeek(two, MON, false), '2026-12-28', false)).toEqual(plan);
  });
  it('refuse un jour qui n’est pas un lundi', () => {
    expect(setLightWeek(emptyPlan(), TODAY, true)).toEqual(emptyPlan());
  });
  it('en cours du lundi au dimanche, prévue avant, oubliée après', () => {
    const plan = { lightWeeks: [MON] };
    expect(['2026-12-20', MON, '2026-12-27', '2026-12-28'].map((d) => isLightWeek(plan, d))).toEqual([false, true, true, false]);
    expect(['2026-12-10', '2026-12-27', '2026-12-28'].map((d) => lightWeekAhead(plan, d))).toEqual([MON, MON, null]);
    expect(isLightWeek({}, MON)).toBe(false);
  });
});

describe('séries à faire', () => {
  const s = (id: string, date: string, n: number) => {
    const x = mkSession(id, date, ['e0']);
    x.exercises[0]!.sets = [mkSet({ kind: 'warmup' }), ...Array.from({ length: n }, () => mkSet()), mkSet({ drop: true })];
    return x;
  };
  it('la moitié de la dernière séance normale, arrondie au-dessus, sans échauffement ni dégressive', () => {
    expect(lightTarget([s('a', '2026-12-15', 4)], {}, 'e0')).toEqual({ sets: 2, usual: 4 });
    expect(lightTarget([s('a', '2026-12-15', 3)], {}, 'e0')).toEqual({ sets: 2, usual: 3 });
  });
  it('une séance déjà légère cette semaine ne sert pas de base', () => {
    expect(lightTarget([s('a', '2026-12-15', 4), s('b', '2026-12-22', 2)], { lightWeeks: [MON] }, 'e0')).toEqual({ sets: 2, usual: 4 });
  });
  it('exo nouveau ou à une série : rien à dire', () => {
    expect(lightTarget([], {}, 'e0')).toBeNull();
    expect(lightTarget([s('a', '2026-12-15', 1)], {}, 'e0')).toBeNull();
  });
});
