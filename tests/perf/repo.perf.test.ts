/**
 * Performance de la couche données avec ~2 ans d'historique :
 * 520 séances × 8 exos × 4 séries ≈ 16 600 séries.
 * (fake-indexeddb est plus lent qu'IndexedDB natif : les seuils sont donc prudents.)
 */
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeAll } from 'vitest';
import { WegogymDB } from '../../src/data/db';
import { createRepo, type Repo } from '../../src/data/repo';
import { parseBackup } from '../../src/data/backup';
import { LIBRARY } from '../../src/domain/library';
import { exerciseHistory, personalRecords, weeklyMuscleLoad, weekStartOf } from '../../src/domain/stats';
import { suggestNext } from '../../src/domain/progression';
import { mealFacts, usualMeals, weekMeals } from '../../src/domain/meals';
import type { Meal, Session } from '../../src/domain/types';
import { freshDbName, mkSession, mkSet } from '../helpers/factories';
import { budget, time } from '../helpers/perf';

let db: WegogymDB;
let repo: Repo;
let sessions: Session[];
let json: string;

beforeAll(async () => {
  db = new WegogymDB(freshDbName());
  repo = createRepo(db);
  await repo.ensureLibrary();
  const exIds = LIBRARY.slice(0, 40).map((e) => e.id);
  sessions = [];
  const start = new Date('2024-12-23T00:00:00Z');
  for (let i = 0; i < 520; i++) {
    const d = new Date(start.getTime() + Math.floor((i * 730) / 520) * 86400000);
    const ids = Array.from({ length: 8 }, (_, k) => exIds[(i * 3 + k) % exIds.length]!);
    const s = mkSession(`s${i}`, d.toISOString().slice(0, 10), [...new Set(ids)]);
    for (const e of s.exercises) {
      e.sets = [
        mkSet({ kind: 'warmup', weight: 20, reps: 12 }),
        mkSet({ weight: 60 + (i % 20), reps: 10 }),
        mkSet({ weight: 60 + (i % 20), reps: 9 }),
        mkSet({ weight: 50, reps: 12, drop: true }),
      ];
    }
    sessions.push(s);
  }
  await db.sessions.bulkPut(sessions);
  json = await repo.exportBackup();
}, 120000);

describe('couche données — 2 ans d’historique', () => {
  it('jeu de données de la bonne taille', async () => {
    const sets = sessions.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
    expect(sets).toBeGreaterThan(15000);
    expect(await db.sessions.count()).toBe(520);
  });

  it('liste de l’historique < 1,5 s', async () => {
    const { ms, value } = await time(() => repo.listSessions());
    expect(value).toHaveLength(520);
    expect(ms).toBeLessThan(budget(1500));
  });

  it('historique + records d’un exo < 1 s', async () => {
    const id = LIBRARY[0]!.id;
    const { ms, value } = await time(() => repo.exerciseHistory(id));
    expect(value.stats.length).toBeGreaterThan(20);
    expect(ms).toBeLessThan(budget(1000));
  });

  it('calculs purs (historique, records, charge hebdo, suggestion) < 100 ms', async () => {
    const exercises = await db.exercises.toArray();
    const { ms } = await time(() => {
      for (let i = 0; i < 40; i++) {
        const h = exerciseHistory(sessions, LIBRARY[i]!.id);
        personalRecords(h);
      }
      for (const w of ['2025-03-03', '2025-09-15', '2026-01-05']) weeklyMuscleLoad(sessions, exercises, weekStartOf(w));
      suggestNext({ lastSets: sessions[0]!.exercises[0]!.sets, steps: null, step: 2.5 });
    });
    expect(ms).toBeLessThan(budget(100));
  });

  it('export complet < 3 s, taille raisonnable', async () => {
    const { ms, value } = await time(() => repo.exportBackup());
    expect(ms).toBeLessThan(budget(3000));
    expect(value.length).toBeLessThan(15 * 1024 * 1024);
  });

  it('validation d’une sauvegarde de 2 ans < 3 s', async () => {
    const { ms, value } = await time(() => parseBackup(json));
    expect(value.ok).toBe(true);
    expect(ms).toBeLessThan(budget(3000));
  });

  it('restauration (remplacement) < 6 s', async () => {
    const { ms, value } = await time(() => repo.importBackup(json, 'replace'));
    expect(value.ok).toBe(true);
    expect(ms).toBeLessThan(budget(6000));
    expect(await db.sessions.count()).toBe(520);
  });
});

describe('repas — 2 ans, 5 par jour', () => {
  it('le bilan et les repas habituels restent instantanés', () => {
    const t0 = Date.parse('2025-01-06T00:00:00Z');
    const meals: Meal[] = Array.from({ length: 3650 }, (_, i) => ({ id: `m${i}`, date: new Date(t0 + Math.floor(i / 5) * 86_400_000).toISOString().slice(0, 10), time: `${String(8 + (i % 5) * 3).padStart(2, '0')}:00`, tags: ['protein'], name: i % 3 ? null : `Repas ${i % 40}`, imageId: null, detail: { foods: [{ name: `légume ${i % 60}`, produce: true }], sources: ['fish'], cooking: ['grilled'], size: 'normal', origin: 'home' }, product: null }));
    const a = performance.now();
    const w = weekMeals(meals, '2026-01-05');
    const u = usualMeals(meals);
    mealFacts(meals);
    expect(performance.now() - a).toBeLessThan(200);
    expect([w.total, u.length]).toEqual([35, 8]);
  });
});
