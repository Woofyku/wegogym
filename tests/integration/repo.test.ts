import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach } from 'vitest';
import { WegogymDB } from '../../src/data/db';
import { createRepo, type Repo } from '../../src/data/repo';
import { importDocuments } from '../../src/domain/import/importer';
import { LIBRARY } from '../../src/domain/library';
import { allFixtures } from '../helpers/fixtures';
import { freshDbName, mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

let db: WegogymDB;
let repo: Repo;
beforeEach(() => {
  db = new WegogymDB(freshDbName());
  repo = createRepo(db);
});

describe('bibliothèque', () => {
  it('ensureLibrary ajoute toute la bibliothèque, une seule fois', async () => {
    await repo.ensureLibrary();
    expect(await db.exercises.count()).toBe(LIBRARY.length);
    await repo.ensureLibrary();
    expect(await db.exercises.count()).toBe(LIBRARY.length);
  });
});

describe('import des carnets', () => {
  it('stocke exos, playlists et séances', async () => {
    const r = importDocuments(allFixtures());
    const counts = await repo.applyImport(r);
    expect(counts.sessionsAdded).toBe(r.sessions.length);
    expect(await db.sessions.count()).toBe(r.sessions.length);
    expect(await db.playlists.count()).toBe(r.playlists.length);
    expect(await db.exercises.count()).toBe(r.exercises.length);
  });

  it('est idempotent : un 2e import n’ajoute rien', async () => {
    const r = importDocuments(allFixtures());
    await repo.applyImport(r);
    const again = await repo.applyImport(r);
    expect(again).toMatchObject({ exercisesAdded: 0, playlistsAdded: 0, sessionsAdded: 0 });
    expect(await db.sessions.count()).toBe(r.sessions.length);
  });

  it('n’écrase pas les modifications de l’utilisateur', async () => {
    const r = importDocuments(allFixtures());
    await repo.applyImport(r);
    const e = (await db.exercises.toArray()).find((x) => x.libraryId === 'lib-leg-extension')!;
    await repo.upsertExercise({ ...e, name: 'Mon leg ext', plusKg: 1.5 });
    await repo.applyImport(r);
    const after = await db.exercises.get(e.id);
    expect(after?.name).toBe('Mon leg ext');
    expect(after?.plusKg).toBe(1.5);
  });

  it('fusionne la bibliothèque et l’import sans doublon', async () => {
    await repo.ensureLibrary();
    const r = importDocuments(allFixtures());
    await repo.applyImport(r);
    const ids = (await db.exercises.toArray()).map((e) => e.id);
    expect(new Set(ids).size).toBe(ids.length);
    // le nom anglais de la bibliothèque est affiché, ton nom reste en alias
    const curl = await db.exercises.get('lib-incline-dumbbell-curl');
    expect(curl?.name).toBe('Incline dumbbell curl');
    expect(curl?.aliases).toContain('Curl incliné');
  });
});

describe('exercices', () => {
  it('refuse de supprimer un exo utilisé, accepte un exo libre', async () => {
    await repo.upsertExercise(mkExercise('used'));
    await repo.upsertExercise(mkExercise('free'));
    await repo.saveSession(mkSession('s1', '2026-01-01', ['used']));
    expect(await repo.deleteExercise('used')).toEqual({ ok: false, reason: 'used' });
    expect(await repo.deleteExercise('free')).toEqual({ ok: true });
    expect(await db.exercises.get('free')).toBeUndefined();
    expect(await db.exercises.get('used')).toBeDefined();
  });

  it('mergeExercises réécrit séances et playlists, ajoute l’alias, supprime la source', async () => {
    await repo.upsertExercise(mkExercise('good', 'Hip adduction'));
    await repo.upsertExercise(mkExercise('typo', 'Hip addiction'));
    await repo.saveSession(mkSession('s1', '2026-01-01', ['typo', 'good']));
    await repo.savePlaylist(mkPlaylist('p1', [['typo', 'good'], ['typo']]));
    expect(await repo.mergeExercises('typo', 'good')).toEqual({ ok: true });
    expect(await db.exercises.get('typo')).toBeUndefined();
    const good = await db.exercises.get('good');
    expect(good?.aliases).toContain('Hip addiction');
    const s = await db.sessions.get('s1');
    expect(s?.exercises.map((e) => e.exerciseId)).toEqual(['good', 'good']);
    const p = await db.playlists.get('p1');
    expect(p?.slots[0]?.exerciseIds).toEqual(['good']); // pas de doublon dans un créneau
    expect(p?.slots[1]?.exerciseIds).toEqual(['good']);
  });

  it('mergeExercises refuse soi-même ou un exo inconnu', async () => {
    await repo.upsertExercise(mkExercise('a'));
    expect(await repo.mergeExercises('a', 'a')).toMatchObject({ ok: false });
    expect(await repo.mergeExercises('a', 'zzz')).toMatchObject({ ok: false });
    expect(await repo.mergeExercises('zzz', 'a')).toMatchObject({ ok: false });
  });
});

describe('séances', () => {
  it('valide à l’écriture (défense en profondeur)', async () => {
    await expect(repo.saveSession(mkSession('bad', '2026-01-01', ['x'], { date: 'pas-une-date' }))).rejects.toThrow();
    const s = mkSession('bad2', '2026-01-01', ['x']);
    s.exercises[0]!.sets[0] = mkSet({ weight: -3 });
    await expect(repo.saveSession(s)).rejects.toThrow();
    expect(await db.sessions.count()).toBe(0);
  });

  it('liste les séances de la plus récente à la plus ancienne, sans date en dernier', async () => {
    await repo.saveSession(mkSession('a', '2026-01-01', ['x']));
    await repo.saveSession(mkSession('c', '2026-03-01', ['x']));
    await repo.saveSession(mkSession('b', '2026-02-01', ['x']));
    await repo.saveSession(mkSession('u', null, ['x'], { importIndex: 0 }));
    expect((await repo.listSessions()).map((s) => s.id)).toEqual(['c', 'b', 'a', 'u']);
  });

  it('historique d’un exo avec records', async () => {
    await repo.upsertExercise(mkExercise('e', 'E'));
    await repo.saveSession(mkSession('a', '2026-01-01', ['e']));
    const h = await repo.exerciseHistory('e');
    expect(h.stats).toHaveLength(1);
    expect(h.records.maxWeight?.value).toBe(60);
  });
});

describe('sauvegarde / restauration', () => {
  it('roundtrip : export → effacement → import redonne exactement les mêmes données', async () => {
    const r = importDocuments(allFixtures());
    await repo.applyImport(r);
    const sortById = <T extends { id: string }>(a: T[]) => [...a].sort((x, y) => x.id.localeCompare(y.id));
    const before = {
      e: sortById(await db.exercises.toArray()),
      p: sortById(await db.playlists.toArray()),
      s: sortById(await db.sessions.toArray()),
    };
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect(await db.sessions.count()).toBe(0);
    const res = await repo.importBackup(json, 'replace');
    expect(res.ok).toBe(true);
    expect(sortById(await db.exercises.toArray())).toEqual(before.e);
    expect(sortById(await db.playlists.toArray())).toEqual(before.p);
    expect(sortById(await db.sessions.toArray())).toEqual(before.s);
  });

  it('une sauvegarde invalide ne modifie RIEN (atomique)', async () => {
    await repo.upsertExercise(mkExercise('keep'));
    await repo.saveSession(mkSession('s-keep', '2026-01-01', ['keep']));
    const res = await repo.importBackup('{"app":"wegogym","version":1,"exercises":"oops"}', 'replace');
    expect(res.ok).toBe(false);
    expect(await db.exercises.count()).toBe(1);
    expect(await db.sessions.count()).toBe(1);
  });

  it('mode merge conserve l’existant, mode replace le remplace', async () => {
    await repo.upsertExercise(mkExercise('old'));
    const other = createRepoBackup([mkExercise('new')]);
    expect((await repo.importBackup(other, 'merge')).ok).toBe(true);
    expect((await db.exercises.toArray()).map((e) => e.id).sort()).toEqual(['new', 'old']);
    expect((await repo.importBackup(other, 'replace')).ok).toBe(true);
    expect((await db.exercises.toArray()).map((e) => e.id)).toEqual(['new']);
  });

  it('paramètres : lecture / écriture', async () => {
    expect(await repo.getSetting('theme', 'dark')).toBe('dark');
    await repo.setSetting('theme', 'light');
    expect(await repo.getSetting('theme', 'dark')).toBe('light');
  });
});

import { createBackup } from '../../src/data/backup';
function createRepoBackup(exercises: ReturnType<typeof mkExercise>[]): string {
  return JSON.stringify(createBackup({ exercises, playlists: [], sessions: [] }));
}
