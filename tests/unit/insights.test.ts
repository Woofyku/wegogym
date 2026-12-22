import { describe, it, expect } from 'vitest';
import {
  exerciseSeries,
  filterSessions,
  homeSummary,
  muscleBalance,
  sessionRecap,
  weeklySeries,
} from '../../src/domain/insights';
import { emptyPlan, setTemplateDay } from '../../src/domain/planning';
import type { Session, SetEntry } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const exercises = [
  mkExercise('bench', 'Bench press', { muscle: 'chest', equipment: 'barbell', plusKg: 2.3 }),
  mkExercise('row', 'Seated row', { muscle: 'lats', equipment: 'cable' }),
  mkExercise('curl', 'Curl', { muscle: 'biceps', equipment: 'dumbbell' }),
  mkExercise('nomuscle', 'Mystère', { muscle: null }),
];
const sets = (...xs: [number, number][]): SetEntry[] => xs.map(([weight, reps]) => mkSet({ weight, reps }));
const sess = (
  id: string,
  date: string | null,
  playlistId: string | null,
  ex: Record<string, SetEntry[]>,
  o: Partial<Session> = {},
): Session => {
  const s = mkSession(id, date, Object.keys(ex), { playlistId, ...o });
  s.exercises.forEach((e) => (e.sets = ex[e.exerciseId]!));
  return s;
};

describe('sessionRecap — résumé d’une séance (au lieu de données brutes)', () => {
  const s1 = sess('s1', '2026-03-02', 'pl-push', { bench: sets([60, 10], [60, 10]) });
  const s2 = sess('s2', '2026-03-09', 'pl-push', { bench: sets([62.5, 8], [60, 10], [50, 12]), curl: sets([14, 12]) }, {
    startedAt: '2026-03-09T18:00:00.000Z',
    endedAt: '2026-03-09T18:52:00.000Z',
  });

  it('totaux : durée, exos, séries de travail, volume', () => {
    const r = sessionRecap(s2, exercises, [s1]);
    expect(r.durationMin).toBe(52);
    expect(r.exerciseCount).toBe(2);
    expect(r.workSets).toBe(4);
    expect(r.volume).toBe(62.5 * 8 + 600 + 600 + 14 * 12); // 500+600+600+168
  });

  it('exclut le warm-up des séries et du volume, inclut les dégressives', () => {
    const s = sess('s', '2026-03-09', 'pl', {
      bench: [mkSet({ kind: 'warmup', weight: 20, reps: 15 }), mkSet({ weight: 60, reps: 10 }), mkSet({ weight: 45, reps: 8, drop: true })],
    });
    const r = sessionRecap(s, exercises, []);
    expect(r.workSets).toBe(2);
    expect(r.volume).toBe(600 + 360);
  });

  it('muscles travaillés : séries par muscle, du plus au moins sollicité, sans muscle inconnu', () => {
    const s = sess('s', '2026-03-09', 'pl', { curl: sets([10, 10]), bench: sets([60, 10], [60, 10]), nomuscle: sets([5, 5]) });
    expect(sessionRecap(s, exercises, []).muscles).toEqual([
      { muscle: 'chest', sets: 2 },
      { muscle: 'biceps', sets: 1 },
    ]);
  });

  it('comparaison avec la séance précédente de la même playlist', () => {
    const other = sess('o', '2026-03-05', 'pl-legs', { bench: sets([100, 10]) });
    const r = sessionRecap(s2, exercises, [s1, other]);
    expect(r.vsPrevious).toEqual({
      sessionId: 's1',
      date: '2026-03-02',
      volumeDelta: 1868 - 1200,
      volumePct: 55.7,
      setsDelta: 2,
    });
  });

  it('pas de comparaison pour la première séance ou une séance sans date', () => {
    expect(sessionRecap(s1, exercises, [s2]).vsPrevious).toBeNull(); // s2 est postérieure
    const undated = sess('u', null, 'pl-push', { bench: sets([60, 10]) });
    expect(sessionRecap(undated, exercises, [s1]).vsPrevious).toBeNull();
    expect(sessionRecap(undated, exercises, [s1]).records).toEqual([]);
  });

  it('records battus : charge max et 1RM estimé, seulement s’il y a un historique', () => {
    const r = sessionRecap(s2, exercises, [s1]);
    expect(r.records.find((x) => x.kind === 'weight')).toEqual({
      exerciseId: 'bench', kind: 'weight', value: 62.5, previous: 60,
    });
    // 1RM : 62.5×8 → 79,17 ; avant : 60×10 → 80 ⇒ pas de record 1RM
    expect(r.records.some((x) => x.kind === 'e1rm')).toBe(false);
    // le curl n'a pas d'historique : ce n'est pas un « record »
    expect(r.records.some((x) => x.exerciseId === 'curl')).toBe(false);
  });

  it('l’historique de la séance elle-même est ignoré', () => {
    expect(sessionRecap(s2, exercises, [s1, s2]).records).toEqual(sessionRecap(s2, exercises, [s1]).records);
  });
});

describe('filterSessions — historique complet ou par type de séance', () => {
  const all = [
    sess('a', '2026-03-01', 'pl-push', { bench: sets([60, 10]) }),
    sess('b', '2026-03-03', 'pl-back', { row: sets([50, 10]) }),
    sess('c', null, 'pl-push', { bench: sets([55, 10]) }),
    sess('d', '2026-03-05', null, { curl: sets([10, 10]) }),
  ];
  it('tout par défaut', () => {
    expect(filterSessions(all, {}).map((s) => s.id)).toEqual(['a', 'b', 'c', 'd']);
  });
  it('par playlist', () => {
    expect(filterSessions(all, { playlistId: 'pl-push' }).map((s) => s.id)).toEqual(['a', 'c']);
  });
  it('séances libres (sans playlist)', () => {
    expect(filterSessions(all, { playlistId: null }).map((s) => s.id)).toEqual(['d']);
  });
  it('par exercice et par période', () => {
    expect(filterSessions(all, { exerciseId: 'row' }).map((s) => s.id)).toEqual(['b']);
    expect(filterSessions(all, { from: '2026-03-02', to: '2026-03-04' }).map((s) => s.id)).toEqual(['b']);
  });
  it('ne modifie pas la liste d’origine', () => {
    const copy = [...all];
    filterSessions(all, { playlistId: 'pl-push' });
    expect(all).toEqual(copy);
  });
});

describe('exerciseSeries — courbes d’un exercice', () => {
  const list = [
    sess('old', null, null, { bench: sets([40, 10]) }, { importIndex: 0 }),
    sess('a', '2026-03-01', 'p', { bench: sets([60, 10], [60, 8]) }),
    sess('b', '2026-03-08', 'p', { bench: sets([62.5, 8]) }),
    sess('x', '2026-03-09', 'p', { row: sets([50, 10]) }),
  ];
  it('un point par séance, anciennes notes (sans date) d’abord', () => {
    const s = exerciseSeries(list, 'bench', 2.3);
    expect(s.points.map((p) => [p.sessionId, p.date])).toEqual([['old', null], ['a', '2026-03-01'], ['b', '2026-03-08']]);
    expect(s.points[1]).toMatchObject({ topWeight: 60, volume: 1080 });
    expect(s.points[1]!.e1rm).toBeCloseTo(80, 1);
  });
  it('évolution de la charge max entre la première et la dernière séance datée', () => {
    expect(exerciseSeries(list, 'bench', 2.3).change).toEqual({ from: 60, to: 62.5, pct: 4.2 });
  });
  it('pas d’évolution avec moins de deux séances datées', () => {
    expect(exerciseSeries(list, 'row', 2.3).change).toBeNull();
    expect(exerciseSeries(list, 'inconnu', 2.3).points).toEqual([]);
  });
});

describe('weeklySeries / muscleBalance', () => {
  const list = [
    sess('a', '2026-03-02', 'p', { bench: sets([60, 10], [60, 10]) }), // sem. 2026-03-02
    sess('b', '2026-03-04', 'p', { row: sets([50, 10]) }),
    sess('c', '2026-03-16', 'p', { bench: sets([60, 10]) }), // sem. 2026-03-16
    sess('u', null, 'p', { bench: sets([60, 10]) }),
  ];
  const w = weeklySeries(list, exercises, '2026-03-16', 4);
  it('N semaines, de la plus ancienne à la plus récente, semaines vides à zéro', () => {
    expect(w.map((x) => x.weekStart)).toEqual(['2026-02-23', '2026-03-02', '2026-03-09', '2026-03-16']);
    expect(w[0]).toMatchObject({ sessions: 0, sets: 0, volume: 0 });
    expect(w[2]).toMatchObject({ sessions: 0, sets: 0, volume: 0 });
  });
  it('compte séances, séries, volume et séries par muscle', () => {
    expect(w[1]).toMatchObject({ weekStart: '2026-03-02', sessions: 2, sets: 3, volume: 1200 + 500 });
    expect(w[1]!.byMuscle.chest).toBe(2);
    expect(w[1]!.byMuscle.lats).toBe(1);
    expect(w[3]).toMatchObject({ sessions: 1, sets: 1, volume: 600 });
  });
  it('les séances sans date sont ignorées', () => {
    expect(w.reduce((n, x) => n + x.sessions, 0)).toBe(3);
  });
  it('muscleBalance : séries par muscle sur la période, triées, sans les muscles à zéro', () => {
    expect(muscleBalance(w)).toEqual([
      { muscle: 'chest', sets: 3 },
      { muscle: 'lats', sets: 1 },
    ]);
  });
  it('refuse un début de semaine qui n’est pas un lundi ou un nombre de semaines absurde', () => {
    expect(() => weeklySeries(list, exercises, '2026-03-17', 4)).toThrow();
    expect(() => weeklySeries(list, exercises, '2026-03-16', 0)).toThrow();
    expect(() => weeklySeries(list, exercises, '2026-03-16', 300)).toThrow();
  });
});

describe('homeSummary — l’essentiel sur l’écran d’accueil', () => {
  const playlists = [
    mkPlaylist('pl-push', [['bench'], ['curl']], 'Push'),
    mkPlaylist('pl-back', [['row']], 'Back'),
  ];
  let plan = emptyPlan();
  plan = setTemplateDay(plan, 0, ['pl-back']); // lundi
  plan = setTemplateDay(plan, 2, ['pl-push']); // mercredi
  const today = '2026-03-18'; // mercredi
  const history = [
    sess('p1', '2026-03-09', 'pl-push', { bench: sets([60, 12], [60, 12]), curl: sets([12, 10]) }),
    sess('p2', '2026-03-12', 'pl-back', { row: sets([50, 10]) }),
    sess('p3', '2026-03-16', 'pl-back', { row: sets([55, 10]) }),
  ];
  const h = homeSummary({ plan, sessions: history, exercises, playlists, today });

  it('prochaine séance prévue, avec son nom et si c’est aujourd’hui', () => {
    expect(h.next).toEqual({ date: '2026-03-18', playlistId: 'pl-push', playlistName: 'Push', isToday: true });
  });
  it('semaine en cours', () => {
    expect(h.weekStart).toBe('2026-03-16');
    expect(h.week.plannedCount).toBe(2);
    expect(h.week.doneCount).toBe(1);
    expect(h.sessionsThisWeek).toBe(1);
  });
  it('volume de la semaine comparé à la précédente', () => {
    expect(h.volumeThisWeek).toBe(550);
    expect(h.volumeLastWeek).toBe(1440 + 120 + 500);
    expect(h.volumeChangePct).toBe(-73.3);
  });
  it('dernière séance avec son résumé', () => {
    expect(h.lastSession?.id).toBe('p3');
    expect(h.lastSession?.recap.workSets).toBe(1);
  });
  it('à monter : exos de la prochaine séance dont la double progression dit d’augmenter la charge', () => {
    // bench 60 × 12/12 en haut de fourchette 8-12 ⇒ augmenter ; curl 12×10 ⇒ pas encore
    expect(h.toIncrease.map((x) => x.exerciseId)).toEqual(['bench']);
    expect(h.toIncrease[0]!.weight).toBeGreaterThan(60);
  });
  it('records récents (30 jours)', () => {
    const withPr = [...history, sess('p4', '2026-03-17', 'pl-back', { row: sets([60, 10]) })];
    const r = homeSummary({ plan, sessions: withPr, exercises, playlists, today }).recentRecords;
    expect(r.some((x) => x.exerciseId === 'row' && x.kind === 'weight' && x.value === 60 && x.previous === 55)).toBe(true);
    expect(r.every((x) => x.date >= '2026-02-16')).toBe(true);
  });
  it('plan vide, aucun historique : tout est vide mais ne plante pas', () => {
    const e = homeSummary({ plan: emptyPlan(), sessions: [], exercises, playlists, today });
    expect(e.next).toBeNull();
    expect(e.lastSession).toBeNull();
    expect(e.toIncrease).toEqual([]);
    expect(e.recentRecords).toEqual([]);
    expect(e.volumeChangePct).toBeNull();
  });
});
