import { describe, expect, it } from 'vitest';
import { DEFAULT_GYMS, GYMS_MAX, HOME_GYM, MACHINE_STEPS, addGym, dialOf, editGym, goalAt, gymHere, hasAddOns, loadOf, parseSteps, readGyms, removeGym, sameEverywhere, sessionsAt, stepsAt, usedWeights, viewFrom, withGoalAt, type Gym, type Gyms } from '../../src/domain/gyms';
import { goalSteps } from '../../src/domain/goals';
import { sessionRecap } from '../../src/domain/insights';
import { LIBRARY } from '../../src/domain/library';
import { liveRecord, sameAsLast } from '../../src/domain/live';
import { periodReview } from '../../src/domain/period';
import { startSession } from '../../src/domain/session-builder';
import { lastHeavySets } from '../../src/domain/stats';
import { DUMBBELL_STEPS, DUMBBELL_STEPS_AWAY, STACK_STEPS } from '../../src/domain/weights';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const gyms = (): Gyms => readGyms(null);
const [basic, onAir] = DEFAULT_GYMS as [Gym, Gym];
const pulley = mkExercise('pulldown', 'Lat pulldown', { equipment: 'cable', muscle: 'lats' });
const machine = mkExercise('fly', 'Butterfly', { equipment: 'machine' });
const bench = mkExercise('bench', 'Bench press', { equipment: 'barbell' });
const curl = mkExercise('curl', 'Dumbbell curl', { equipment: 'dumbbell', weightSteps: [...DUMBBELL_STEPS], muscle: 'biceps' });
const at = (id: string, date: string, exId: string, weight: number, gym?: string, reps = 8) => {
  const s = mkSession(id, date, [exId], gym ? { gym } : {});
  s.exercises[0]!.sets = [mkSet({ weight, reps })];
  return s;
};

describe('liste des salles', () => {
  it('Basic-Fit et On Air au départ, on est à Basic-Fit', () => {
    expect(gyms().list.map((g) => [g.name, g.weights])).toEqual([['Basic-Fit', 'stack'], ['On Air', 'free']]);
    expect(gymHere(gyms()).id).toBe(HOME_GYM);
  });
  it('ajoute, renomme et retire ; la nouvelle salle devient celle où l’on est', () => {
    const a = addGym(gyms(), { name: '  Fitness   Park ', weights: [5, 10, 15] });
    if (!a.ok) throw new Error(a.error);
    expect(a.gyms.list.at(-1)).toEqual({ id: 'fitness-park', name: 'Fitness Park', weights: [5, 10, 15] });
    expect(a.gyms.here).toBe('fitness-park');
    const b = editGym(a.gyms, 'fitness-park', { name: 'Park', weights: 'free' });
    if (!b.ok) throw new Error(b.error);
    expect(b.gyms.list.at(-1)).toEqual({ id: 'fitness-park', name: 'Park', weights: 'free' });
    const c = removeGym(b.gyms, 'fitness-park');
    if (!c.ok) throw new Error(c.error);
    expect(c.gyms.here).toBe(HOME_GYM);
    expect(c.gyms.list).toHaveLength(2);
  });
  it('refuse un nom vide, un doublon, des poids impossibles, et de vider la liste', () => {
    expect(addGym(gyms(), { name: '  ', weights: 'free' }).ok).toBe(false);
    expect(addGym(gyms(), { name: 'on air', weights: 'free' }).ok).toBe(false);
    expect(addGym(gyms(), { name: 'X', weights: [] }).ok).toBe(false);
    expect(addGym(gyms(), { name: 'X', weights: [10, 5] }).ok).toBe(false);
    expect(removeGym({ list: [basic], here: basic.id }, basic.id).ok).toBe(false);
    expect(editGym(gyms(), 'nope', { name: 'X', weights: 'free' }).ok).toBe(false);
    let g = gyms();
    for (let i = 0; g.list.length < GYMS_MAX; i++) { const r = addGym(g, { name: `Salle ${i}`, weights: 'free' }); if (!r.ok) throw new Error(r.error); g = r.gyms; }
    expect(addGym(g, { name: 'Une de trop', weights: 'free' }).ok).toBe(false);
  });
  it('une salle ajoutée après le retrait de la première ne reprend pas ses séances', () => {
    const left = removeGym(gyms(), HOME_GYM);
    if (!left.ok) throw new Error(left.error);
    const again = addGym(left.gyms, { name: 'Basic Fit', weights: 'stack' });
    if (!again.ok) throw new Error(again.error);
    expect(again.id).not.toBe(HOME_GYM);
  });
  it('relit des réglages abîmés sans planter', () => {
    for (const bad of [undefined, 3, 'x', [], { list: 'no' }, { list: [null, { id: 'a b', name: 'X', weights: 'free' }, { id: 'a', name: '', weights: 'free' }, { id: 'a', name: 'A', weights: [3, 2] }] }]) {
      expect(readGyms(bad).list.length).toBeGreaterThan(0);
    }
    expect(readGyms({ list: [{ id: 'a', name: 'A', weights: 'free' }], here: 'gone' }).here).toBe('a');
  });
  it('lit une liste de poids tapée à la main', () => {
    expect(parseSteps('4,5 9 14')).toEqual([4.5, 9, 14]);
    expect(parseSteps('14; 9; 4.5 ; 9')).toEqual([4.5, 9, 14]);
    expect(parseSteps('4,5, 9, 14')).toEqual([4.5, 9, 14]);
    expect(parseSteps('rien')).toEqual([]);
  });
});

describe('comment un exo se charge', () => {
  it('déduit du matériel, sauf si on l’a dit', () => {
    expect([pulley, machine, bench, curl].map(loadOf)).toEqual(['stack', 'stack', 'discs', 'dumbbell']);
    expect(loadOf(mkExercise('mine', 'Hack squat', { libraryId: 'lib-hack-squat' }))).toBe('discs');
    expect(loadOf(mkExercise('pull-ups', 'Pull-ups', { equipment: 'bodyweight', bodyweight: true }))).toBe('free');
    expect(loadOf({ ...pulley, load: 'free' })).toBe('free');
  });
  it('les machines à disques de la bibliothèque existent bien', () => {
    const withDiscs = LIBRARY.filter((e) => e.equipment === 'machine' && loadOf(e) === 'discs').map((e) => e.name);
    expect(withDiscs).toEqual(expect.arrayContaining(['Hack squat', 'Leg press', 'Iso lateral low row', 'Sissy squat', 'Leg press calf raise', 'Chest supported row']));
  });
  it('barre, disques et haltères pèsent pareil partout, pas les plaques', () => {
    expect([pulley, machine, bench, curl].map(sameEverywhere)).toEqual([false, false, true, true]);
  });
});

describe('poids proposés', () => {
  it('Basic-Fit : l’échelle de la poulie, celle de la machine, les haltères', () => {
    expect(stepsAt(pulley, basic, [])).toEqual([...STACK_STEPS]);
    expect(stepsAt(machine, basic, [])).toEqual([...MACHINE_STEPS]);
    expect(stepsAt(curl, basic, [])).toEqual([...DUMBBELL_STEPS]);
    expect(stepsAt(bench, basic, [60])).toBeNull();
  });
  it('suit les poids notés : une machine en 4,5, une poulie en 7', () => {
    expect(stepsAt(machine, basic, [18, 27, 32, 36, 41, 45, 50])).toEqual([...STACK_STEPS]);
    expect(stepsAt(pulley, basic, [59, 66, 73, 79])).toEqual([...MACHINE_STEPS]);
  });
  it('un poids déjà fait qui n’est pas dans l’échelle s’y ajoute', () => {
    expect(stepsAt(machine, basic, [66, 73, 79, 144])!.at(-1)).toBe(144);
    expect(stepsAt(curl, basic, [6, 8])!.slice(0, 3)).toEqual([6, 8, 10]);
  });
  it('les cylindres de 2,3 kg de Basic-Fit ne deviennent pas des plaques', () => {
    expect(stepsAt(pulley, basic, [16.3, 18.6, 54.6])).toEqual([...STACK_STEPS]);
    expect(stepsAt(machine, basic, [16.3])).toContain(16.3);
    const seen = (g: typeof basic) => viewFrom(g, [pulley, machine, curl], []).exercises.map((e) => hasAddOns(e, g));
    expect(seen(basic)).toEqual([true, false, false]);
    expect(seen(onAir)).toEqual([false, false, false]);
  });
  it('haltères : jusqu’à 50 kg à Basic-Fit, de 2 en 2 jusqu’à 60 kg dans toutes les autres salles', () => {
    const away = [onAir, { id: 'x', name: 'X', weights: [5, 10, 15] }, { id: 'y', name: 'Y', weights: 'stack' as const }];
    for (const g of away) for (const weightSteps of [[...DUMBBELL_STEPS], null]) expect(stepsAt({ ...curl, weightSteps }, g, []), g.id).toEqual([...DUMBBELL_STEPS_AWAY]);
    expect([DUMBBELL_STEPS_AWAY[0], DUMBBELL_STEPS_AWAY.at(-1), DUMBBELL_STEPS_AWAY.length]).toEqual([10, 60, 26]);
    expect(viewFrom(onAir, [curl, machine, pulley], []).exercises.map(dialOf)).toEqual(['rack', 'typed', 'typed']);
    expect(stepsAt(curl, onAir, [8, 12])!.slice(0, 3)).toEqual([8, 10, 12]); // un poids tapé reste à portée
    // un objectif posé là-bas au-dessus de 50 kg reste atteignable à Basic-Fit : l'historique des haltères est commun
    expect(viewFrom(basic, [{ ...curl, goalKg: 56 }], []).exercises[0]!.weightSteps!.slice(-2)).toEqual([50, 56]);
  });
  it('On Air : on tape ; une salle avec ses poids : la même pile partout', () => {
    expect(stepsAt(pulley, onAir, [60])).toBeNull();
    expect(stepsAt(machine, onAir, [60])).toBeNull();
    expect(stepsAt(pulley, { id: 'x', name: 'X', weights: [5, 10, 15] }, [])).toEqual([5, 10, 15]);
  });
});

describe('vu depuis une salle', () => {
  const sessions = [at('a', '2026-12-01', 'pulldown', 59), at('b', '2026-12-08', 'pulldown', 45, 'on-air'), at('c', '2026-12-10', 'bench', 60, 'on-air'), at('d', '2026-12-12', 'pulldown', 64)];
  const all = [pulley, bench];
  it('la dernière fois ne mélange pas les machines, mais suit la barre partout', () => {
    const home = viewFrom(basic, all, sessions);
    const away = viewFrom(onAir, all, sessions);
    expect(lastHeavySets(home.sessions, 'pulldown')!.sets[0]!.weight).toBe(64);
    expect(lastHeavySets(away.sessions, 'pulldown')!.sets[0]!.weight).toBe(45);
    expect(lastHeavySets(home.sessions, 'bench')!.sets[0]!.weight).toBe(60);
    expect(sameAsLast(away.sessions, 'pulldown', [mkSet({ weight: null, reps: null })], 0)!.weight).toBe(45);
  });
  it('un record se bat dans la même salle', () => {
    const now = at('now', '2026-12-20', 'pulldown', 50, 'on-air');
    expect(liveRecord(viewFrom(onAir, all, sessions).sessions, now, 0, 0)).toMatchObject({ kind: 'weight', previous: 45 });
    expect(sessionRecap({ ...now, endedAt: '2026-12-20T10:00:00.000Z' }, all, [...sessions, now]).records[0]).toMatchObject({ kind: 'weight', value: 50, previous: 45 });
    const home = at('now', '2026-12-20', 'pulldown', 50);
    expect(sessionRecap(home, all, [...sessions, home]).records).toEqual([]);
  });
  it('le bilan compare salle par salle', () => {
    const r = periodReview({ start: '2026-12-08', end: '2026-12-14', prevStart: '2026-12-01', lookStart: '2026-11-01', sessions, exercises: all, playlists: [], runs: [] });
    expect(r.progress).toEqual([{ exerciseId: 'pulldown', from: 59, to: 64 }]);
  });
  it('chaque salle a son objectif ; une barre n’en a qu’un', () => {
    const ex = withGoalAt(withGoalAt(pulley, HOME_GYM, 73), 'on-air', 55);
    expect([goalAt(ex, HOME_GYM), goalAt(ex, 'on-air'), goalAt(ex, 'park')]).toEqual([73, 55, null]);
    expect(withGoalAt(ex, 'on-air', null)).toEqual({ ...pulley, goalKg: 73 });
    expect(withGoalAt(bench, 'on-air', 100).goalKg).toBe(100);
    const home = viewFrom(basic, [ex], sessions);
    expect(goalSteps(home.exercises[0]!, home.sessions)).toMatchObject({ goalKg: 73, done: 2, steps: [59, 64, 68, 73] });
  });
  it('un objectif hors de l’échelle y a sa place', () => {
    const home = viewFrom(basic, [{ ...pulley, goalKg: 80 }], []);
    expect(home.exercises[0]!.weightSteps).toContain(80);
  });
  it('le réglage du siège reste celui de sa salle', () => {
    const ex = { ...machine, defaultSetup: 'h6' };
    expect(viewFrom(basic, [ex], []).exercises[0]!.defaultSetup).toBe('h6');
    expect(viewFrom(onAir, [ex], []).exercises[0]!.defaultSetup).toBeNull();
  });
  it('n’abîme ni les exos ni les séances d’origine', () => {
    const before = JSON.stringify([all, sessions]);
    viewFrom(onAir, all, sessions);
    expect(JSON.stringify([all, sessions])).toBe(before);
    expect(sessionsAt(HOME_GYM, all, [sessions[0]!])[0]).toBe(sessions[0]);
  });
  it('les raccourcis : les derniers poids tapés', () => {
    expect(usedWeights([at('1', '2026-01-01', 'x', 40), at('2', '2026-01-02', 'x', 45), at('3', '2026-01-03', 'x', 45), at('4', '2026-01-04', 'x', 55), at('5', '2026-01-05', 'x', 50)], 'x')).toEqual([45, 50, 55]);
  });
  it('une séance retient sa salle', () => {
    const s = startSession({ playlist: mkPlaylist('p', [['pulldown']]), exercises: all, history: [], date: '2026-12-20', id: 's', now: null, gym: 'on-air' });
    expect(s.gym).toBe('on-air');
  });
});
