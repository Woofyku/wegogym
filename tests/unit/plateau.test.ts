import { describe, expect, it } from 'vitest';
import { plateaus, type PlateauInput } from '../../src/domain/plateau';
import { addDays } from '../../src/domain/planning';
import { STACK_STEPS } from '../../src/domain/weights';
import type { Session, SetEntry } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

type Row = [weight: number | null, reps: number | null, o?: Partial<SetEntry>];
/** Une séance tous les 4 jours, la dernière la veille du 1er juin. */
const every = (ex: string, list: Row[][], last = '2026-05-31'): Session[] =>
  list.map((sets, i) => {
    const s = mkSession(`${ex}-${String(i).padStart(2, '0')}`, addDays(last, -4 * (list.length - 1 - i)), [ex]);
    return { ...s, exercises: s.exercises.map((e) => ({ ...e, sets: sets.map(([weight, reps, o]) => mkSet({ weight, reps, ...o })) })) };
  });
const bench = mkExercise('bench', 'Bench', { equipment: 'barbell' });
const run = (sessions: Session[], o: Partial<PlateauInput> = {}) => plateaus({ sessions, exercises: [bench], playlists: [], today: '2026-06-01', ...o });
const same = (n: number, w = 60, r = 8): Row[][] => Array.from({ length: n }, () => [[w, r]]);

describe('stagnation', () => {
  it('alerte après 4 séances sans mieux, pas avant', () => {
    expect(run(every('bench', same(4)))).toEqual([]);
    expect(run(every('bench', same(5)))).toMatchObject([{ exerciseId: 'bench', sessions: 4 }]);
    expect(run(every('bench', same(8)))).toMatchObject([{ sessions: 7 }]);
  });
  it.each<[string, Row]>([['plus lourd', [62.5, 6]], ['plus de reps', [60, 9]]])('%s : c’est un progrès', (_n, better) => {
    expect(run(every('bench', [...same(5), [better]]))).toEqual([]);
  });
  it('des reps qui montent et descendent ne sont pas un progrès', () => {
    expect(run(every('bench', [[[60, 8]], [[60, 10]], [[60, 9]], [[60, 10]], [[60, 9]], [[60, 9]]]))).toMatchObject([{ sessions: 4 }]);
  });
  it('échauffement, dégressive et excentrique ne comptent pas', () => {
    const extra: Row[] = [[100, 5, { kind: 'warmup' }], [90, 3, { tags: ['eccentric'] }], [80, 9, { drop: true }]];
    expect(run(every('bench', [...same(4), [[60, 8], ...extra]]))).toHaveLength(1);
  });
  it('sans charge : on compare les reps', () => {
    const pull: Row[][] = Array.from({ length: 5 }, () => [[null, 12]]);
    expect(run(every('bench', pull))).toEqual([{ exerciseId: 'bench', sessions: 4, tip: { kind: 'extra_set' } }]);
    expect(run(every('bench', [...pull, [[null, 13]]]))).toEqual([]);
  });
  it('pas d’alerte : reprise en cours, exo abandonné, séances sans date, vieille référence', () => {
    expect(run(every('bench', [[[80, 8]], [[78, 5]], [[78, 6]], [[78, 7]], [[79, 7]]]))).toEqual([]);
    expect(run(every('bench', same(6), '2026-04-20'))).toEqual([]);
    expect(run(every('bench', same(6)).map((s) => ({ ...s, date: null })))).toEqual([]);
    expect(run([...every('bench', same(1), '2025-12-01'), ...every('bench', same(4)).map((s) => ({ ...s, id: `n${s.id}` }))])).toEqual([]);
  });
  it('les séances d’une semaine légère ne comptent pas', () => {
    const list = every('bench', same(5)); // la dernière le dimanche 31 mai
    expect(run(list, { plan: { lightWeeks: ['2026-05-25'] } })).toEqual([]);
    expect(run(list, { plan: { lightWeeks: ['2026-04-06'] } })).toHaveLength(1);
  });
  it('charge déjà allégée : la piste est suivie, on se tait', () => {
    expect(run(every('bench', [...same(6), [[50, 12]]]))).toEqual([]);
  });
});

describe('piste', () => {
  const tip = (list: Row[][], o: Partial<PlateauInput> = {}) => run(every('bench', list), o)[0]?.tip;
  it('8 reps et plus : moins de reps, plus lourd', () => {
    expect(tip(same(5, 60, 8))).toEqual({ kind: 'fewer_reps', reps: [5, 6], kg: 62.5 });
  });
  it('7 reps et moins : plus de reps, plus léger', () => {
    expect(tip(same(5, 80, 5))).toEqual({ kind: 'more_reps', reps: [10, 12], kg: 67.5 });
  });
  it('le poids proposé existe sur la machine ; tout en haut du stack, une série de plus', () => {
    const cable = [mkExercise('bench', 'Bench', { weightSteps: [...STACK_STEPS] })];
    expect(tip(same(5, 45, 12), { exercises: cable })).toEqual({ kind: 'fewer_reps', reps: [5, 6], kg: 50 });
    expect(tip(same(5, 59, 8), { exercises: cable })).toMatchObject({ kind: 'extra_set' }); // le palier suivant, 64, est trop haut
    expect(tip(same(5, 60, 8), { exercises: cable })).toMatchObject({ kg: 64 });
    expect(tip(same(5, 91, 12), { exercises: cable })).toEqual({ kind: 'extra_set' });
  });
  it('deux séances nettement en baisse à la même charge : une semaine plus légère', () => {
    expect(tip([...same(3, 60, 10), [[60, 7]], [[60, 6]]])).toEqual({ kind: 'lighter', kg: 52.5 });
  });
  it('blocage long : la variante OU de la playlist, sinon un exo du même muscle, jamais un exo déjà fait en ce moment', () => {
    const exercises = [bench, mkExercise('dips'), mkExercise('fly'), mkExercise('row', 'Row', { muscle: 'lats' })];
    const list = same(8);
    expect(tip(list, { exercises, playlists: [mkPlaylist('p', [['bench', 'fly']])] })).toEqual({ kind: 'variant', exerciseId: 'fly' });
    const old = every('dips', same(1), '2026-01-02');
    const sessions = [...every('bench', list), ...old];
    expect(run(sessions, { exercises })[0]!.tip).toEqual({ kind: 'variant', exerciseId: 'dips' });
    expect(run([...sessions, ...every('dips', same(1)).map((s) => ({ ...s, id: 'recent' }))], { exercises })[0]!.tip.kind).toBe('fewer_reps');
  });
});
