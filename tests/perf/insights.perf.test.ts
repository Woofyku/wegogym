/** Performance des résumés (accueil, récap, séries) avec ~2 ans d'historique : 520 séances × 8 exos. */
import { describe, it, expect, beforeAll } from 'vitest';
import { fitness, legDays, legsEffect, pacingSummary, raceTimes } from '../../src/domain/run-insights';
import { lightTarget } from '../../src/domain/light-week';
import { raceProgress } from '../../src/domain/race-goal';
import { relativeStrengths } from '../../src/domain/relative-strength';
import { shortSession } from '../../src/domain/short-session';
import { shoeUse } from '../../src/domain/shoes';
import { parseGpx } from '../../src/domain/gpx';
import { substitutes } from '../../src/domain/machine-taken';
import { mergeRuns, readActivities } from '../../src/domain/strava';
import { yearView } from '../../src/domain/year';
import { gpx, HEAD_FR, stravaCsv } from '../helpers/strava';
import { LIBRARY } from '../../src/domain/library';
import { exerciseSeries, homeSummary, sessionRecap, weeklySeries } from '../../src/domain/insights';
import { addDays, emptyPlan, setTemplateDay } from '../../src/domain/planning';
import { plateaus } from '../../src/domain/plateau';
import { weekReview } from '../../src/domain/week-review';
import type { Session } from '../../src/domain/types';
import { mkPlaylist, mkSession, mkSet } from '../helpers/factories';
import { budget, time } from '../helpers/perf';

const exercises = LIBRARY.slice(0, 40).map((e) => ({ ...e, secondary: [...e.secondary], aliases: [...e.aliases] }));
let sessions: Session[];

beforeAll(() => {
  const ids = exercises.map((e) => e.id);
  const start = new Date('2024-12-23T00:00:00Z');
  sessions = Array.from({ length: 520 }, (_, i) => {
    const d = new Date(start.getTime() + Math.floor((i * 730) / 520) * 86400000);
    const s = mkSession(`s${i}`, d.toISOString().slice(0, 10), [...new Set(Array.from({ length: 8 }, (_, k) => ids[(i * 3 + k) % ids.length]!))], {
      playlistId: `pl${i % 4}`,
    });
    for (const e of s.exercises) {
      e.sets = [mkSet({ kind: 'warmup', weight: 20, reps: 12 }), mkSet({ weight: 60 + (i % 20), reps: 10 }), mkSet({ weight: 60 + (i % 20), reps: 9 })];
    }
    return s;
  });
});

describe('performance des résumés', () => {
  it('écran d’accueil (2 ans d’historique) < 1,5 s', async () => {
    const playlists = [0, 1, 2, 3].map((n) => mkPlaylist(`pl${n}`, [[exercises[n]!.id], [exercises[n + 4]!.id]], `P${n}`));
    let plan = emptyPlan();
    for (let d = 0; d < 7; d += 2) plan = setTemplateDay(plan, d, [`pl${d % 4}`]);
    const { ms, value } = await time(() => homeSummary({ plan, sessions, exercises, playlists, today: '2026-12-01' }));
    expect(value.lastSession).not.toBeNull();
    expect(ms).toBeLessThan(budget(1500));
  });

  it('stagnation et bilan de la semaine < 500 ms chacun', async () => {
    const at = { sessions, exercises, playlists: [], today: '2026-12-01' };
    expect((await time(() => plateaus(at))).ms).toBeLessThan(budget(500));
    const week = { ...at, weekStart: '2026-11-30', plan: emptyPlan(), runs: [], body: [], meals: [], intakes: [] };
    expect((await time(() => weekReview(week))).ms).toBeLessThan(budget(500));
  });

  it('séance courte, semaine légère, force et objectif de course < 500 ms chacun', async () => {
    const today = '2026-12-01';
    const playlist = mkPlaylist('p', exercises.map((e) => [e.id]));
    expect((await time(() => shortSession({ playlist, exercises, history: sessions, minutes: 45 }))).ms).toBeLessThan(budget(500));
    expect((await time(() => lightTarget(sessions, emptyPlan(), exercises[0]!.id))).ms).toBeLessThan(budget(500));
    const body = Array.from({ length: 700 }, (_, i) => ({ id: `body-${i}`, date: addDays(today, -i), weightKg: 80, parts: {} }));
    const { ms, value } = await time(() => relativeStrengths({ sessions, exercises, body, today }));
    expect(value.length).toBeGreaterThan(10);
    expect(ms).toBeLessThan(budget(500));
    const runs = Array.from({ length: 2000 }, (_, i) => ({ id: `r${i}`, date: addDays(today, -(i % 700)), distanceKm: 8, durationMin: 42, note: null }));
    expect((await time(() => raceProgress({ km: 10, seconds: 3000, date: null }, runs, today))).ms).toBeLessThan(budget(500));
  });

  it('remplaçants, calendrier et archive Strava de 2 000 courses < 500 ms chacun', async () => {
    expect((await time(() => substitutes(exercises[0]!, exercises, sessions))).ms).toBeLessThan(budget(500));
    expect((await time(() => yearView('2026', sessions, []))).ms).toBeLessThan(budget(500));
    const csv = stravaCsv(HEAD_FR, Array.from({ length: 2000 }, (_, i) => ({ id: String(i + 1), date: `${(i % 28) + 1} mai ${1950 + Math.floor(i / 28)}, 09:00:00`, type: 'Course à pied', metres: 5000 + i, moving: 1500 })));
    const { ms, value } = await time(() => { const a = readActivities(csv); return a.ok ? mergeRuns([], a.runs) : null; });
    expect(value?.added).toBe(2000);
    expect(ms).toBeLessThan(budget(500));
  });
  it('tout l’écran Courses sur 2 000 courses < 500 ms', async () => {
    const runs = Array.from({ length: 2000 }, (_, i) => ({ id: `r${i}`, date: addDays('2026-12-01', -i), distanceKm: 10, durationMin: 55, note: null, shoeId: 's', detail: { startedAt: null, name: null, elevationM: 10, avgHr: 150, maxHr: null, cadence: null, calories: null, splits: Array<number>(10).fill(330) } }));
    const { ms, value } = await time(() => {
      fitness(runs, '2026-12-01');
      pacingSummary(runs);
      shoeUse([{ id: 's', name: 's', startKm: 0, maxKm: 700, retired: false, gear: null }], runs);
      legsEffect(runs, legDays(sessions, exercises), '2026-12-01');
      return raceTimes(runs, '2026-12-01');
    });
    expect(value).toHaveLength(2);
    expect(ms).toBeLessThan(budget(500));
  });
  it('trace GPS de 3 heures < 500 ms', async () => {
    const xml = gpx(Array(180).fill(3), { every: 1, hr: 150 });
    expect((await time(() => parseGpx(xml))).ms).toBeLessThan(budget(500));
  });

  it('récap d’une séance < 500 ms', async () => {
    const { ms, value } = await time(() => sessionRecap(sessions[500]!, exercises, sessions));
    expect(value.workSets).toBeGreaterThan(0);
    expect(ms).toBeLessThan(budget(500));
  });

  it('courbe d’un exo + volume sur 52 semaines < 500 ms', async () => {
    const { ms } = await time(() => {
      exerciseSeries(sessions, exercises[0]!.id);
      return weeklySeries(sessions, exercises, '2026-12-14', 52);
    });
    expect(ms).toBeLessThan(budget(500));
  });
});
