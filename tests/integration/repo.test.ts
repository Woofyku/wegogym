import 'fake-indexeddb/auto';
import type { Card, Profile } from '../../src/domain/friends';
import { toggleFavorite } from '../../src/domain/exercise-editor';
import type { Meal, MyFood } from '../../src/domain/types';
import Dexie from 'dexie';
import { describe, it, expect, beforeEach } from 'vitest';
import { WegogymDB } from '../../src/data/db';
import { createRepo, type Repo } from '../../src/data/repo';
import { importDocuments } from '../../src/domain/import/importer';
import { importNotebooks } from '../../src/domain/import/cleanup';
import { readGyms } from '../../src/domain/gyms';
import { LIBRARY } from '../../src/domain/library';
import { allFixtures } from '../helpers/fixtures';
import { freshDbName, mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';
import { emptyPlan, moveSession, setTemplateDay, setWeekDays } from '../../src/domain/planning';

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
    await repo.upsertExercise({ ...e, name: 'Mon leg ext', weightSteps: [5, 10, 15] });
    await repo.applyImport(r);
    const after = await db.exercises.get(e.id);
    expect(after?.name).toBe('Mon leg ext');
    expect(after?.weightSteps).toEqual([5, 10, 15]);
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
    await db.playlists.put(mkPlaylist('p1', [['typo', 'good'], ['typo']])); // état hérité (doublon) que la fusion doit nettoyer
    expect(await repo.mergeExercises('typo', 'good')).toEqual({ ok: true });
    expect(await db.exercises.get('typo')).toBeUndefined();
    const good = await db.exercises.get('good');
    expect(good?.aliases).toContain('Hip addiction');
    const s = await db.sessions.get('s1');
    expect(s?.exercises.map((e) => e.exerciseId)).toEqual(['good', 'good']);
    const p = await db.playlists.get('p1');
    expect(p?.slots.map((x) => x.exerciseIds)).toEqual([['good']]); // un exo une seule fois par playlist
    await repo.savePlaylist(p!); // et la playlist reste enregistrable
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
    await repo.upsertExercise(mkExercise('x'));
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

import { GIF, HTML, JPEG, PNG, SVG, WEBP } from '../helpers/images';

describe('images d’exercices (ajout manuel)', () => {
  it('enregistre une image valide et la relit', async () => {
    const r = await repo.saveImage(PNG);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const img = await repo.getImage(r.id);
    expect(img?.mime).toBe('image/png');
    expect(img?.data).toEqual(PNG);
  });

  it('refuse un SVG ou un fichier inconnu sans rien stocker', async () => {
    expect(await repo.saveImage(SVG)).toMatchObject({ ok: false });
    expect(await repo.saveImage(new Uint8Array([1, 2, 3]))).toMatchObject({ ok: false });
    expect(await db.media.count()).toBe(0);
  });

  it('setExerciseImage rattache l’image et supprime l’ancienne (pas d’image orpheline)', async () => {
    await repo.upsertExercise(mkExercise('e1'));
    const a = await repo.saveImage(PNG);
    const b = await repo.saveImage(JPEG);
    if (!a.ok || !b.ok) throw new Error('image');
    expect(await repo.setExerciseImage('e1', a.id)).toEqual({ ok: true });
    expect((await db.exercises.get('e1'))?.imageId).toBe(a.id);
    expect(await repo.setExerciseImage('e1', b.id)).toEqual({ ok: true });
    expect(await db.media.get(a.id)).toBeUndefined();
    expect(await db.media.get(b.id)).toBeDefined();
    expect(await repo.setExerciseImage('e1', null)).toEqual({ ok: true });
    expect(await db.media.count()).toBe(0);
    expect((await db.exercises.get('e1'))?.imageId).toBeNull();
  });

  it('setExerciseImage refuse un exo ou une image inconnus', async () => {
    await repo.upsertExercise(mkExercise('e1'));
    expect(await repo.setExerciseImage('zzz', null)).toMatchObject({ ok: false });
    expect(await repo.setExerciseImage('e1', 'inconnue')).toMatchObject({ ok: false });
  });

  it('supprimer un exo supprime son image', async () => {
    const a = await repo.saveImage(GIF);
    if (!a.ok) throw new Error('image');
    await repo.upsertExercise(mkExercise('e1', 'E', { imageId: a.id }));
    expect(await repo.deleteExercise('e1')).toEqual({ ok: true });
    expect(await db.media.count()).toBe(0);
  });

  it('fusionner : l’exo gardé reprend l’image de l’autre s’il n’en a pas', async () => {
    const a = await repo.saveImage(PNG);
    if (!a.ok) throw new Error('image');
    await repo.upsertExercise(mkExercise('keep'));
    await repo.upsertExercise(mkExercise('drop', 'D', { imageId: a.id }));
    expect(await repo.mergeExercises('drop', 'keep')).toEqual({ ok: true });
    expect((await db.exercises.get('keep'))?.imageId).toBe(a.id);
    expect(await db.media.count()).toBe(1);
  });

  it('les images font partie de la sauvegarde et de la restauration', async () => {
    const a = await repo.saveImage(PNG);
    if (!a.ok) throw new Error('image');
    await repo.upsertExercise(mkExercise('e1', 'E', { imageId: a.id }));
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect(await db.media.count()).toBe(0);
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    expect((await repo.getImage(a.id))?.data).toEqual(PNG);
  });
});

describe('intégrité des séances enregistrées', () => {
  it('saveSession refuse une séance qui référence un exercice inconnu (y compris une alternative)', async () => {
    await repo.upsertExercise(mkExercise('e1'));
    const bad = mkSession('s1', '2026-03-18', ['e1', 'fantome']);
    await expect(repo.saveSession(bad)).rejects.toThrow(/fantome/);
    const badOpt = mkSession('s2', '2026-03-18', ['e1']);
    badOpt.exercises[0]!.options = ['autre-fantome'];
    await expect(repo.saveSession(badOpt)).rejects.toThrow(/autre-fantome/);
    expect(await db.sessions.count()).toBe(0);
  });

  it('saveSession accepte une séance dont tous les exercices existent', async () => {
    await repo.upsertExercise(mkExercise('e1'));
    await expect(repo.saveSession(mkSession('s1', '2026-03-18', ['e1']))).resolves.toBeUndefined();
    expect(await db.sessions.count()).toBe(1);
  });
});

describe('objectif de charge', () => {
  it('l’objectif survit à la sauvegarde / restauration et à la fusion de deux exos', async () => {
    await repo.upsertExercise(mkExercise('keep'));
    await repo.upsertExercise(mkExercise('drop', 'D', { goalKg: 60 }));
    expect(await repo.mergeExercises('drop', 'keep')).toEqual({ ok: true });
    expect((await db.exercises.get('keep'))?.goalKg).toBe(60);
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    expect((await db.exercises.get('keep'))?.goalKg).toBe(60);
  });
});

describe('intégrité des playlists enregistrées', () => {
  it('savePlaylist refuse un exercice inconnu ou un exo présent deux fois', async () => {
    await repo.upsertExercise(mkExercise('a'));
    await repo.upsertExercise(mkExercise('b'));
    await expect(repo.savePlaylist(mkPlaylist('p1', [['a'], ['fantome']]))).rejects.toThrow(/fantome/);
    await expect(repo.savePlaylist(mkPlaylist('p2', [['a'], ['b', 'a']]))).rejects.toThrow(/more than once/i);
    expect(await db.playlists.count()).toBe(0);
  });
  it('savePlaylist accepte une playlist cohérente, alternatives comprises', async () => {
    await repo.upsertExercise(mkExercise('a'));
    await repo.upsertExercise(mkExercise('b'));
    await expect(repo.savePlaylist(mkPlaylist('p1', [['a', 'b']]))).resolves.toBeUndefined();
    expect(await db.playlists.count()).toBe(1);
  });
});

describe('planning enregistré', () => {
  it('getPlan renvoie un plan vide au départ, savePlan/getPlan font l’aller-retour', async () => {
    expect(await repo.getPlan()).toEqual({ template: [[], [], [], [], [], [], []], overrides: {}, defaultDays: null, weekDays: {}, weeklyRuns: null });
    await repo.upsertExercise(mkExercise('a'));
    await repo.savePlaylist(mkPlaylist('p1', [['a']]));
    const q = setWeekDays(setTemplateDay(emptyPlan(), 2, ['p1']), '2026-03-16', [0, 2, 4], true);
    if (!q.ok) throw new Error('days');
    await repo.savePlan(q.plan);
    expect(await repo.getPlan()).toEqual(q.plan);
  });
  it('savePlan refuse une playlist inconnue ou un plan mal formé', async () => {
    await expect(repo.savePlan(setTemplateDay(emptyPlan(), 0, ['fantome']))).rejects.toThrow(/fantome/);
    await expect(repo.savePlan({ template: [[]], overrides: {}, defaultDays: null, weekDays: {}, weeklyRuns: null } as never)).rejects.toThrow();
  });
  it('supprimer une playlist la retire aussi du planning', async () => {
    await repo.upsertExercise(mkExercise('a'));
    await repo.savePlaylist(mkPlaylist('p1', [['a']]));
    await repo.savePlaylist(mkPlaylist('p2', [['a']].slice(0, 0).concat([])));
    const moved = moveSession(setTemplateDay(setTemplateDay(emptyPlan(), 0, ['p1']), 2, ['p2']), '2026-03-18', '2026-03-19', 'p2');
    if (!moved.ok) throw new Error('move');
    await repo.savePlan(moved.plan);
    await repo.deletePlaylist('p1');
    const plan = await repo.getPlan();
    expect(plan.template[0]).toEqual([]);
    expect(plan.template[2]).toEqual(['p2']);
    expect(plan.overrides['2026-03-19']).toEqual(['p2']);
  });
  it('le planning fait partie de la sauvegarde et de la restauration', async () => {
    await repo.upsertExercise(mkExercise('a'));
    await repo.savePlaylist(mkPlaylist('p1', [['a']]));
    const q = setWeekDays(setTemplateDay(emptyPlan(), 1, ['p1']), '2026-03-16', [1, 3, 5], true);
    if (!q.ok) throw new Error('days');
    await repo.savePlan(q.plan);
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect(await repo.getPlan()).toEqual(emptyPlan());
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    expect(await repo.getPlan()).toEqual(q.plan);
  });
  it('fusion : un planning existant est conservé, un planning vide est complété', async () => {
    await repo.upsertExercise(mkExercise('a'));
    await repo.savePlaylist(mkPlaylist('p1', [['a']]));
    const mine = setWeekDays(setTemplateDay(emptyPlan(), 1, ['p1']), '2026-03-16', [1, 3, 5], true);
    if (!mine.ok) throw new Error('days');
    const json = await repo.exportBackup(); // sauvegarde avec plan vide
    await repo.savePlan(mine.plan);
    await repo.importBackup(json, 'merge');
    expect(await repo.getPlan()).toEqual(mine.plan); // pas écrasé
    await repo.savePlan(emptyPlan());
    const withPlan = (await (async () => { await repo.savePlan(mine.plan); return repo.exportBackup(); })());
    await repo.savePlan(emptyPlan());
    await repo.importBackup(withPlan, 'merge');
    expect(await repo.getPlan()).toEqual(mine.plan); // plan vide => complété
  });
});

describe('courses', () => {
  const run = (id: string, date: string, o: Record<string, unknown> = {}) => ({ id, date, distanceKm: 5, durationMin: 30, note: null, ...o });
  it('enregistre, liste (plus récentes d’abord), modifie, supprime', async () => {
    await repo.saveRun(run('a', '2026-03-10'));
    await repo.saveRun(run('b', '2026-03-17'));
    expect((await repo.listRuns()).map((r) => r.id)).toEqual(['b', 'a']);
    await repo.saveRun(run('a', '2026-03-10', { distanceKm: 6 }));
    expect((await repo.listRuns()).find((r) => r.id === 'a')?.distanceKm).toBe(6);
    await repo.deleteRun('a');
    expect((await repo.listRuns()).map((r) => r.id)).toEqual(['b']);
  });
  it('refuse une course invalide', async () => {
    await expect(repo.saveRun(run('x', '2026-02-30'))).rejects.toThrow();
    await expect(repo.saveRun(run('x', '2026-03-10', { distanceKm: -3 }))).rejects.toThrow();
    await expect(repo.saveRun({ ...run('x', '2026-03-10'), extra: 1 } as never)).rejects.toThrow();
    expect(await repo.listRuns()).toEqual([]);
  });
  it('les courses font partie de la sauvegarde / restauration et de l’effacement', async () => {
    await repo.saveRun(run('a', '2026-03-10'));
    await repo.saveRun(run('b', '2026-03-17'));
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect(await repo.listRuns()).toEqual([]);
    const r = await repo.importBackup(json, 'replace');
    expect(r).toMatchObject({ ok: true, counts: { runs: 2 } });
    expect((await repo.listRuns()).map((x) => x.id)).toEqual(['b', 'a']);
  });
  it('fusion : ajoute les courses sans dupliquer ; remplacement : efface les autres', async () => {
    await repo.saveRun(run('a', '2026-03-10'));
    const json = await repo.exportBackup();
    await repo.saveRun(run('z', '2026-03-12'));
    await repo.importBackup(json, 'merge');
    expect((await repo.listRuns()).map((x) => x.id).sort()).toEqual(['a', 'z']);
    await repo.importBackup(json, 'replace');
    expect((await repo.listRuns()).map((x) => x.id)).toEqual(['a']);
  });
});

describe('chaussures', () => {
  const pair = { id: 's1', name: 'Pegasus', startKm: 12.5, maxKm: 700, retired: false, gear: 'Nike Pegasus' };
  const worn = (id: string) => ({ id, date: '2026-12-01', distanceKm: 5, durationMin: 30, note: null, shoeId: 's1' });
  it('sauvegarde, restauration, effacement ; une sauvegarde v8 reste lisible', async () => {
    await repo.saveRuns([worn('a')], [pair]);
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect(await repo.listShoes()).toEqual([]);
    expect(await repo.importBackup(json, 'replace')).toMatchObject({ ok: true });
    expect(await repo.listShoes()).toEqual([pair]);
    expect(await repo.listRuns()).toEqual([worn('a')]);
    const { shoes: _s, ...v8 } = JSON.parse(json);
    expect(await repo.importBackup(JSON.stringify({ ...v8, version: 8, runs: [] }), 'replace')).toMatchObject({ ok: true });
    expect(await repo.listShoes()).toEqual([]);
  });
  it('supprimer une paire garde ses courses', async () => {
    await repo.saveRuns([worn('a'), { ...worn('b'), shoeId: undefined }], [pair]);
    await repo.deleteShoe('s1');
    expect(await repo.listShoes()).toEqual([]);
    expect((await repo.listRuns()).map((r) => [r.id, 'shoeId' in r && r.shoeId !== undefined])).toEqual([['b', false], ['a', false]]);
  });
  it('une paire invalide : ni elle ni les courses ne sont enregistrées', async () => {
    await expect(repo.saveRuns([worn('a')], [{ ...pair, maxKm: -1 }])).rejects.toThrow();
    expect(await repo.listRuns()).toEqual([]);
  });
  it('un téléphone en base v6 garde ses courses', async () => {
    const name = freshDbName();
    const old = new Dexie(name);
    old.version(6).stores({ exercises: 'id, name, muscle, libraryId', playlists: 'id, name, updatedAt', sessions: 'id, date, playlistId, importIndex', media: 'id', runs: 'id, date', body: 'id, date', meta: 'key', meals: 'id, date', intakes: 'id, date' });
    const { shoeId: _s, ...plain } = worn('a');
    await old.table('runs').add(plain);
    old.close();
    const now = createRepo(new WegogymDB(name));
    expect(await now.listRuns()).toEqual([plain]);
    expect(await now.listShoes()).toEqual([]);
  });
});

describe('amis, profil, séances à plusieurs', () => {
  const card = (id: string, at: string, score = 2): Card => ({ id, name: 'Léo', at, score, steps: [6, 5, null, 3, 2, 1], week: { start: '2026-12-21', sessions: 2, volume: 9000 }, session: { title: 'Push', date: '2026-12-24', minutes: 60, sets: 12, volume: 4200, with: ['Wolf'], lifts: [{ name: 'Bench press', reps: 8, weight: 80 }] } });
  const [OLD, NEW] = ['2026-12-20T10:00:00.000Z', '2026-12-25T10:00:00.000Z'];
  const me = { id: 'moi-12345678', name: 'Wolf', scale: 'women' as const };
  it('tout part dans la sauvegarde et revient', async () => {
    await repo.ensureLibrary();
    await repo.saveProfile(me);
    await repo.saveFriend(card('leo', NEW));
    const s = { ...mkSession('a', '2026-12-24', ['lib-bench-press']), partners: [{ name: 'Léo', friendId: 'leo', volume: 4200 }, { name: 'Sam', volume: null }] };
    await repo.saveSession(s);
    const file = await repo.exportBackup();
    const other = createRepo(new WegogymDB(freshDbName()));
    expect((await other.importBackup(file, 'replace')).ok).toBe(true);
    expect([await other.getProfile(), await other.listFriends(), await other.getSession('a')]).toEqual([me, [card('leo', NEW)], s]);
    await other.wipeAll();
    expect([await other.getProfile(), await other.listFriends()]).toEqual([null, []]);
  });
  it('fusion : la carte la plus récente gagne, et mon profil reste le mien', async () => {
    await repo.ensureLibrary();
    await repo.saveProfile(me);
    await repo.saveFriend(card('leo', NEW, 3));
    await repo.saveFriend(card('sam', OLD, 1));
    const other = createRepo(new WegogymDB(freshDbName()));
    await other.ensureLibrary();
    await other.saveProfile({ id: 'autre-123', name: 'Autre', scale: 'men' });
    await other.saveFriend(card('leo', OLD, 1));
    await other.saveFriend(card('sam', NEW, 4));
    await other.saveFriend(card('zoe', OLD, 2));
    expect((await repo.importBackup(await other.exportBackup(), 'merge')).ok).toBe(true);
    expect((await repo.listFriends()).map((f) => [f.id, f.score])).toEqual([['leo', 3], ['sam', 4], ['zoe', 2]]);
    expect(await repo.getProfile()).toEqual(me);
  });
  it('photo de profil : une seule à la fois, sauvegardée et restaurée avec le reste', async () => {
    const full: Profile = { ...me, bio: 'Push\npull', birthDate: '1998-03-14', heightCm: 178, aim: 'muscle', gym: 'Basic-Fit', since: 2021 };
    const first = await repo.saveProfile(full, JPEG);
    expect((await repo.getImage(first.photoId!))!.data).toEqual(JPEG);
    const second = await repo.saveProfile(first, PNG);
    expect(await db.media.count()).toBe(1);
    expect(await repo.getProfile()).toEqual({ ...full, photoId: second.photoId });
    // une image déguisée est refusée, et rien ne change
    await expect(repo.saveProfile(second, SVG)).rejects.toThrow('Unsupported image format');
    expect(await repo.getProfile()).toEqual(second);

    const file = await repo.exportBackup();
    const other = createRepo(new WegogymDB(freshDbName()));
    expect(await other.importBackup(file, 'replace')).toMatchObject({ ok: true });
    expect(await other.getProfile()).toEqual(second);
    expect((await other.getImage(second.photoId!))!.data).toEqual(PNG);

    const bare = await repo.saveProfile({ ...second, photoId: undefined });
    expect([bare.photoId, await db.media.count()]).toEqual([undefined, 0]);
  });
  it('fusion : ma photo reste, celle du fichier ne traîne pas ; sans photo ici, je prends la sienne', async () => {
    const other = createRepo(new WegogymDB(freshDbName()));
    const theirs = await other.saveProfile({ id: 'autre-123', name: 'Autre', scale: 'men', heightCm: 180 }, PNG);
    const file = await other.exportBackup();
    const mine = await repo.saveProfile(me, JPEG);
    expect((await repo.importBackup(file, 'merge')).ok).toBe(true);
    expect(await repo.getProfile()).toEqual({ ...mine, heightCm: 180 });
    expect((await db.media.toArray()).map((m) => m.id)).toEqual([mine.photoId]);
    await repo.saveProfile({ ...mine, photoId: undefined });
    expect((await repo.importBackup(file, 'merge')).ok).toBe(true);
    expect(await repo.getProfile()).toMatchObject({ id: me.id, name: 'Wolf', photoId: theirs.photoId });
    expect((await db.media.toArray()).map((m) => m.id)).toEqual([theirs.photoId]);
  });
  it('remplacer par un fichier d’avant les profils : le mien reste, photo comprise', async () => {
    const mine = await repo.saveProfile(me, JPEG);
    const { friends: _f, profile: _p, ...v11 } = JSON.parse(await createRepo(new WegogymDB(freshDbName())).exportBackup());
    expect(await repo.importBackup(JSON.stringify({ ...v11, version: 11 }), 'replace')).toMatchObject({ ok: true });
    expect(await repo.getProfile()).toEqual(mine);
    expect((await repo.getImage(mine.photoId!))!.data).toEqual(JPEG);
  });
  it('la sauvegarde reste lisible si la photo n’est plus là ou n’y tient pas', async () => {
    const mine = await repo.saveProfile(me, JPEG);
    const { json } = await repo.exportAll(10);
    expect(JSON.parse(json)).toMatchObject({ version: 19, media: [], profile: me });
    expect(JSON.parse(json).profile).not.toHaveProperty('photoId');
    await db.media.delete(mine.photoId!);
    expect(await createRepo(new WegogymDB(freshDbName())).importBackup(await repo.exportBackup(), 'replace')).toMatchObject({ ok: true });
  });
  it('200 amis au plus, mais un ami connu se met toujours à jour', async () => {
    for (let i = 0; i < 200; i++) await repo.saveFriend(card(`a${i}`, OLD));
    expect(await repo.saveFriend(card('un-de-plus', OLD))).toEqual({ ok: false, error: 'Your friends list is full.' });
    expect(await repo.saveFriend(card('a7', NEW, 5))).toEqual({ ok: true });
    expect(await repo.listFriends()).toHaveLength(200);
    await repo.deleteFriend('a7');
    expect(await repo.saveFriend(card('un-de-plus', OLD))).toEqual({ ok: true });
  });
  it('une sauvegarde v11 (sans amis) se restaure ; une carte abîmée n’est pas enregistrée', async () => {
    const { friends: _f, profile: _p, ...v11 } = JSON.parse(await repo.exportBackup());
    expect(await repo.importBackup(JSON.stringify({ ...v11, version: 11 }), 'replace')).toMatchObject({ ok: true });
    await expect(repo.saveFriend({ ...card('x', NEW), steps: [99, 0, 0, 0, 0, 0] })).rejects.toThrow();
    await db.meta.put({ key: 'profile', value: { id: 3 } });
    expect(await repo.getProfile()).toBeNull();
  });
  it('un téléphone en base v7 garde ses séances et gagne une liste d’amis vide', async () => {
    const name = freshDbName();
    const old = new Dexie(name);
    old.version(7).stores({ exercises: 'id, name, muscle, libraryId', playlists: 'id, name, updatedAt', sessions: 'id, date, playlistId, importIndex', media: 'id', runs: 'id, date', body: 'id, date', meta: 'key', meals: 'id, date', intakes: 'id, date', shoes: 'id' });
    await old.table('sessions').add(mkSession('a', '2026-12-01', ['e1']));
    old.close();
    const now = createRepo(new WegogymDB(name));
    expect(await now.listSessions()).toEqual([mkSession('a', '2026-12-01', ['e1'])]);
    expect(await now.listFriends()).toEqual([]);
  });
});

describe('salles', () => {
  const park = { id: 'park', name: 'Park', weights: [5, 10, 15] };
  const list = [...readGyms(null).list, park];
  it('la liste part avec la sauvegarde, la séance garde sa salle, l’exo ses objectifs', async () => {
    await repo.setSetting('gyms', { list, here: 'park' });
    await repo.upsertExercise(mkExercise('e1', 'Butterfly', { goalKg: 73, gymGoals: { park: 15 }, load: 'stack' }));
    await repo.saveSession(mkSession('s', '2026-12-20', ['e1'], { gym: 'park' }));
    const json = await repo.exportBackup();
    const other = createRepo(new WegogymDB(freshDbName()));
    expect(await other.importBackup(json, 'replace')).toMatchObject({ ok: true });
    expect(readGyms(await other.getSetting('gyms', null)).list).toEqual(list);
    expect((await other.getSession('s'))!.gym).toBe('park');
    expect((await other.listExercises())[0]).toMatchObject({ goalKg: 73, gymGoals: { park: 15 }, load: 'stack' });
  });
  it('fusion : mes salles restent, les nouvelles s’ajoutent, je reste où je suis', async () => {
    const mine = { list: [{ id: 'basic-fit', name: 'Basic Fit République', weights: 'free' as const }], here: 'basic-fit' };
    await repo.setSetting('gyms', { list, here: 'park' });
    const json = await repo.exportBackup();
    const other = createRepo(new WegogymDB(freshDbName()));
    await other.setSetting('gyms', mine);
    await other.importBackup(json, 'merge');
    expect(readGyms(await other.getSetting('gyms', null))).toEqual({ list: [mine.list[0], list[1], park], here: 'basic-fit' });
  });
  it('une sauvegarde v14 (sans salles) se restaure et ne touche pas aux miennes', async () => {
    await repo.setSetting('gyms', { list, here: 'park' });
    const { gyms: _g, ...v14 } = JSON.parse(await createRepo(new WegogymDB(freshDbName())).exportBackup());
    expect(await repo.importBackup(JSON.stringify({ ...v14, version: 14 }), 'replace')).toMatchObject({ ok: true });
    expect(readGyms(await repo.getSetting('gyms', null))).toEqual({ list, here: 'park' });
  });
  it('un fichier avec une salle abîmée est refusé', async () => {
    const raw = JSON.parse(await repo.exportBackup());
    for (const gyms of [[{ ...park, weights: [5, 5] }], [{ ...park, name: '' }], [park, park], [{ ...park, id: '../x' }], [{ ...park, extra: 1 }]]) {
      expect((await repo.importBackup(JSON.stringify({ ...raw, gyms }), 'replace')).ok).toBe(false);
    }
  });
});

describe('mise à jour d’un téléphone déjà rempli (migrate)', () => {
  /** L'état d'un appareil installé avant le nettoyage : anciens noms, exos du carnet tels quels. */
  async function oldDevice() {
    await repo.applyImport(importDocuments(allFixtures()));
    await db.exercises.toCollection().modify((e) => {
      if (e.id === 'lib-prone-leg-curl') e.name = 'Prone leg curl';
    });
  }
  it('donne le même résultat qu’une installation neuve', async () => {
    await oldDevice();
    expect(await repo.migrate()).toBe(true);
    const fresh = importNotebooks(allFixtures());
    const byId = <T extends { id: string }>(a: T[]) => [...a].sort((x, y) => x.id.localeCompare(y.id));
    expect(byId(await repo.listPlaylists())).toEqual(byId(fresh.playlists));
    expect(byId(await repo.listSessions())).toEqual(byId(fresh.sessions));
    expect((await repo.listExercises()).map((e) => e.name).sort()).toEqual(fresh.exercises.map((e) => e.name).sort());
    for (const p of await repo.listPlaylists()) await repo.savePlaylist(p);
  });
  it('ne s’exécute qu’une fois', async () => {
    await oldDevice();
    await repo.migrate();
    await repo.upsertExercise(mkExercise('ex-nyan', 'Nyan')); // recréé exprès par l'utilisateur
    expect(await repo.migrate()).toBe(false);
    expect(await db.exercises.get('ex-nyan')).toBeDefined();
  });
  it('garde les séances faites dans l’appli, objectifs et planning', async () => {
    await oldDevice();
    await repo.saveSession(mkSession('ses-1', '2026-12-20', ['ex-nyan', 'ex-presse-oblique'], { playlistId: 'pl-we-go-gym' }));
    const press = (await db.exercises.get('ex-presse-oblique'))!;
    await repo.upsertExercise({ ...press, goalKg: 120 });
    const plan = setTemplateDay(emptyPlan(), 0, ['pl-we-go-gym']);
    await repo.savePlan(plan);
    await repo.migrate();
    expect((await repo.getSession('ses-1'))!.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['ex-nyan', 2], ['lib-leg-press', 2]]);
    expect((await db.exercises.get('lib-leg-press'))!.goalKg).toBe(120);
    expect(await repo.getPlan()).toEqual(plan);
    const again = await repo.importBackup(await repo.exportBackup(), 'replace');
    expect(again.ok).toBe(true);
  });
  it('une ancienne sauvegarde (v3) est nettoyée à la restauration, une v4 est reprise telle quelle', async () => {
    await oldDevice();
    const raw = JSON.parse(await repo.exportBackup());
    expect(raw.version).toBe(19);
    await repo.importBackup(JSON.stringify({ ...raw, version: 3 }), 'replace');
    expect(await db.exercises.get('ex-nyan')).toBeUndefined();
    await repo.importBackup(JSON.stringify(raw), 'replace');
    expect(await db.exercises.get('ex-nyan')).toBeDefined();
  });
});

describe('poids du corps et mensurations', () => {
  const entry = { id: 'body-2026-03-01', date: '2026-03-01', weightKg: 78.5, parts: { waist: 82 } };
  it('enregistre, remplace le même jour, liste du plus récent au plus ancien, supprime', async () => {
    const repo = createRepo(new WegogymDB(freshDbName()));
    await repo.saveBody(entry);
    await repo.saveBody({ ...entry, weightKg: 78 });
    await repo.saveBody({ id: 'body-2026-03-08', date: '2026-03-08', weightKg: 77, parts: {} });
    expect((await repo.listBody()).map((b) => b.weightKg)).toEqual([77, 78]);
    await repo.deleteBody('body-2026-03-08');
    expect(await repo.listBody()).toHaveLength(1);
    await expect(repo.saveBody({ ...entry, weightKg: 9999 })).rejects.toThrow();
  });
  it('fait partie de la sauvegarde ; un fichier v4 sans mensurations reste lisible', async () => {
    const repo = createRepo(new WegogymDB(freshDbName()));
    await repo.ensureLibrary();
    await repo.saveBody(entry);
    const raw = JSON.parse(await repo.exportBackup());
    await repo.wipeAll();
    expect(await repo.listBody()).toEqual([]);
    expect((await repo.importBackup(JSON.stringify(raw), 'replace')).ok).toBe(true);
    expect(await repo.listBody()).toEqual([entry]);
    const { body: _, ...v4 } = raw;
    expect((await repo.importBackup(JSON.stringify({ ...v4, version: 4 }), 'replace')).ok).toBe(true);
    expect(await repo.listBody()).toEqual([]);
  });
  it('un téléphone en base v3 passe en v4 sans rien perdre', async () => {
    const name = freshDbName();
    const old = new Dexie(name);
    old.version(3).stores({ exercises: 'id, name, muscle, libraryId', playlists: 'id, name, updatedAt', sessions: 'id, date, playlistId, importIndex', media: 'id', runs: 'id, date', meta: 'key' });
    await old.table('runs').add({ id: 'r', date: '2026-01-01', distanceKm: 5, durationMin: null, note: null });
    old.close();
    const repo = createRepo(new WegogymDB(name));
    expect(await repo.listRuns()).toHaveLength(1);
    await repo.saveBody(entry);
    expect(await repo.listBody()).toEqual([entry]);
  });
});

describe('repas', () => {
  const meal = (id: string, date = '2026-03-02', o: Partial<Meal> = {}): Meal => ({ id, date, time: '12:30', tags: ['protein'], name: null, imageId: null, detail: null, product: null, ...o });
  const setup = () => {
    const db = new WegogymDB(freshDbName());
    return { db, repo: createRepo(db) };
  };
  it('la photo suit le repas : remplacée ou supprimée, l’ancienne ne reste pas', async () => {
    const { db, repo } = setup();
    expect(await repo.saveMeal(meal('a'), PNG)).toEqual({ ok: true });
    const first = (await repo.listMeals())[0]!;
    expect((await repo.getImage(first.imageId!))!.mime).toBe('image/png');
    await repo.saveMeal({ ...first, tags: ['veg'] }); // sans nouvelle photo : elle reste
    expect((await repo.listMeals())[0]).toMatchObject({ tags: ['veg'], imageId: first.imageId });
    await repo.saveMeal(first, WEBP);
    expect((await db.media.toArray()).map((m) => m.mime)).toEqual(['image/webp']);
    await repo.deleteMeal('a');
    expect([await db.media.count(), await db.meals.count()]).toEqual([0, 0]);
  });
  it('rien n’est écrit si la photo ou le repas est invalide', async () => {
    const { db, repo } = setup();
    expect((await repo.saveMeal(meal('a'), HTML)).ok).toBe(false);
    expect((await repo.saveMeal(meal('a', '2026-03-02', { imageId: 'im-nope' }))).ok).toBe(false);
    await expect(repo.saveMeal(meal('a', '2026-02-30'), PNG)).rejects.toThrow();
    expect([await db.media.count(), await db.meals.count()]).toEqual([0, 0]);
  });
  it('liste du plus récent au plus ancien, le même jour aussi', async () => {
    const { repo } = setup();
    for (const m of [meal('a'), meal('b', '2026-03-03'), meal('c', '2026-03-02', { time: '20:00' })]) await repo.saveMeal(m);
    expect((await repo.listMeals()).map((m) => m.id)).toEqual(['b', 'c', 'a']);
  });
  it('sauvegarde et restauration avec les photos ; un fichier v5 reste lisible', async () => {
    const { repo } = setup();
    await repo.ensureLibrary();
    await repo.saveMeal(meal('a'), JPEG);
    const before = await repo.listMeals();
    const raw = JSON.parse(await repo.exportBackup());
    await repo.wipeAll();
    expect(await repo.listMeals()).toEqual([]);
    expect((await repo.importBackup(JSON.stringify(raw), 'replace')).ok).toBe(true);
    expect(await repo.listMeals()).toEqual(before);
    expect((await repo.getImage(before[0]!.imageId!))!.data).toEqual(JPEG);
    const { meals: _, ...v5 } = raw;
    expect((await repo.importBackup(JSON.stringify({ ...v5, version: 5 }), 'merge')).ok).toBe(true);
    expect(await repo.listMeals()).toEqual(before); // la fusion ne retire rien
  });
  it('trop de photos pour le fichier : les plus anciennes restent sur le téléphone, et la fusion ne les perd pas', async () => {
    const { repo } = setup();
    await repo.ensureLibrary();
    for (const [i, d] of ['2026-03-01', '2026-03-02', '2026-03-03'].entries()) await repo.saveMeal(meal(`m${i}`, d), JPEG);
    const before = await repo.listMeals();
    const { json, skippedPhotos } = await repo.exportAll(Math.ceil(JPEG.length / 3) * 4 * 2);
    expect(skippedPhotos).toBe(1);
    expect(JSON.parse(json).meals.map((m: Meal) => [m.id, m.imageId !== null])).toEqual([['m2', true], ['m1', true], ['m0', false]]);
    expect((await repo.importBackup(json, 'merge')).ok).toBe(true);
    expect(await repo.listMeals()).toEqual(before);
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    expect((await repo.listMeals()).at(-1)).toMatchObject({ id: 'm0', imageId: null });
  });
  it('un téléphone en base v4 passe en v5 sans rien perdre', async () => {
    const name = freshDbName();
    const old = new Dexie(name);
    old.version(4).stores({ exercises: 'id, name, muscle, libraryId', playlists: 'id, name, updatedAt', sessions: 'id, date, playlistId, importIndex', media: 'id', runs: 'id, date', body: 'id, date', meta: 'key' });
    await old.table('body').add({ id: 'body-2026-01-01', date: '2026-01-01', weightKg: 80, parts: {} });
    old.close();
    const repo = createRepo(new WegogymDB(name));
    expect(await repo.listBody()).toHaveLength(1);
    await repo.saveMeal(meal('a'));
    expect(await repo.listMeals()).toHaveLength(1);
  });
});

describe('détail des repas, produits et compléments', () => {
  const full: Meal = {
    id: 'meal-1', date: '2026-03-02', time: '12:30', tags: ['protein'], name: null, imageId: null,
    detail: { foods: [{ name: 'saumon', produce: false }, { name: 'brocolis', produce: true }], sources: ['fish'], cooking: ['steamed'], size: 'normal', origin: 'home' },
    product: { barcode: '3017620422003', name: 'Skyr', brand: null, nutriScore: 'a', nova: 1, ingredients: 'Lait' },
  };
  it('aller-retour complet par la sauvegarde ; un fichier v6 reste lisible', async () => {
    const repo = createRepo(new WegogymDB(freshDbName()));
    await repo.ensureLibrary();
    await repo.saveMeal(full);
    await repo.saveIntake({ id: 'intake-2026-03-02', date: '2026-03-02', creatine: true, whey: false });
    const raw = JSON.parse(await repo.exportBackup());
    await repo.wipeAll();
    expect([await repo.listMeals(), await repo.listIntakes()]).toEqual([[], []]);
    expect((await repo.importBackup(JSON.stringify(raw), 'replace')).ok).toBe(true);
    expect(await repo.listMeals()).toEqual([full]);
    expect(await repo.listIntakes()).toMatchObject([{ creatine: true, whey: false }]);
    const { intakes: _, ...v6 } = raw;
    const { detail: _d, product: _p, ...plain } = raw.meals[0];
    expect((await repo.importBackup(JSON.stringify({ ...v6, version: 6, meals: [plain] }), 'replace')).ok).toBe(true);
    expect(await repo.listMeals()).toEqual([{ ...full, detail: null, product: null }]);
  });
  it('tout décocher efface la journée', async () => {
    const db = new WegogymDB(freshDbName());
    const repo = createRepo(db);
    const x = { id: 'intake-2026-03-02', date: '2026-03-02', creatine: true, whey: true };
    await repo.saveIntake(x);
    await repo.saveIntake({ ...x, whey: false });
    expect(await repo.listIntakes()).toMatchObject([{ creatine: true, whey: false }]);
    await repo.saveIntake({ ...x, creatine: false, whey: false });
    expect(await db.intakes.count()).toBe(0);
    await expect(repo.saveIntake({ ...x, id: 'intake-autre' })).rejects.toThrow();
  });
  it('la clé Claude ne part jamais dans une sauvegarde', async () => {
    const repo = createRepo(new WegogymDB(freshDbName()));
    await repo.ensureLibrary();
    await repo.setSetting('ai', { key: 'sk-ant-SECRETSECRETSECRETSECRET', on: true });
    expect(await repo.exportBackup()).not.toContain('SECRET');
  });
  it('un téléphone en base v5 garde ses repas, sans détail', async () => {
    const name = freshDbName();
    const old = new Dexie(name);
    old.version(5).stores({ exercises: 'id, name, muscle, libraryId', playlists: 'id, name, updatedAt', sessions: 'id, date, playlistId, importIndex', media: 'id', runs: 'id, date', body: 'id, date', meta: 'key', meals: 'id, date' });
    const { detail: _d, product: _p, ...plain } = full;
    await old.table('meals').add(plain);
    old.close();
    const repo = createRepo(new WegogymDB(name));
    expect(await repo.listMeals()).toEqual([{ ...plain, detail: null, product: null }]);
    expect((await repo.importBackup(await repo.exportBackup(), 'merge')).ok).toBe(true);
  });
});

describe('aliments, calories et favoris', () => {
  const SKYR: MyFood = { id: 'p-3017620422003', name: 'Skyr', per100: { kcal: 62, protein: 10, carbs: 4, fat: 0.2 }, grams: 150, favorite: true, product: { barcode: '3017620422003', name: 'Skyr', brand: 'Siggi', nutriScore: 'a', nova: 1, ingredients: null }, imageId: null };
  const TARGET = { kcal: 2400, protein: 150, carbs: 280, fat: 70 };
  const lunch: Meal = { id: 'm1', date: '2026-03-02', time: '12:30', tags: ['protein'], name: null, imageId: null, detail: null, product: null, portions: [{ ref: SKYR.id, name: 'Skyr', grams: 150, per100: SKYR.per100 }] };
  const fresh = async () => { const db = new WegogymDB(freshDbName()); const repo = createRepo(db); await repo.ensureLibrary(); return { db, repo }; };

  it('aller-retour complet : aliment et sa photo, objectif, portions, exo favori ; effacer efface tout', async () => {
    const { db, repo } = await fresh();
    await repo.saveFood(SKYR, JPEG);
    await repo.saveTarget(TARGET);
    await repo.saveMeal(lunch);
    const shaker = { id: 'intake-2026-03-02', date: '2026-03-02', creatine: false, whey: true, shake: lunch.portions![0]! };
    await repo.saveIntake(shaker);
    await repo.upsertExercise(toggleFavorite((await repo.listExercises()).find((e) => e.id === 'lib-bench-press')!));
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect([await repo.listFoods(), await repo.getTarget(), await db.media.count()]).toEqual([[], null, 0]);
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    const [food] = await repo.listFoods();
    expect(food).toMatchObject({ ...SKYR, imageId: expect.any(String) });
    expect([...(await repo.getImage(food!.imageId!))!.data]).toEqual([...JPEG]);
    expect([await repo.getTarget(), await repo.listMeals(), await repo.listIntakes()]).toEqual([TARGET, [lunch], [shaker]]);
    expect((await repo.listExercises()).filter((e) => e.favorite).map((e) => e.id)).toEqual(['lib-bench-press']);
  });
  it('une sauvegarde d’avant les calories (v17) se restaure sans rien perdre', async () => {
    const { repo } = await fresh();
    const { portions: _, ...plain } = lunch;
    await repo.saveMeal(plain);
    const { foods: _f, target: _t, ...old } = JSON.parse(await repo.exportBackup());
    expect((await repo.importBackup(JSON.stringify({ ...old, version: 17 }), 'replace')).ok).toBe(true);
    expect([await repo.listMeals(), await repo.listFoods(), await repo.getTarget()]).toEqual([[plain], [], null]);
  });
  it.each([
    ['calories négatives', { foods: [{ ...SKYR, per100: { ...SKYR.per100, kcal: -1 } }] }],
    ['deux fois le même aliment', { foods: [SKYR, SKYR] }],
    ['photo absente du fichier', { foods: [{ ...SKYR, imageId: 'nulle-part' }] }],
    ['portion énorme', { meals: [{ ...lunch, portions: [{ ...lunch.portions![0], grams: 1e9 }] }] }],
    ['shaker sans whey', { intakes: [{ id: 'intake-2026-03-02', date: '2026-03-02', creatine: true, whey: false, shake: lunch.portions![0] }] }],
    ['objectif absurde', { target: { ...TARGET, kcal: 1e6 } }],
  ])('sauvegarde piégée refusée, rien n’est touché : %s', async (_, bad) => {
    const { repo } = await fresh();
    await repo.saveFood(SKYR);
    const raw = JSON.parse(await repo.exportBackup());
    expect((await repo.importBackup(JSON.stringify({ ...raw, ...bad }), 'replace')).ok).toBe(false);
    expect(await repo.listFoods()).toEqual([SKYR]);
  });
  it('un téléphone en base v8 garde ses repas', async () => {
    const name = freshDbName();
    const now = new WegogymDB(name);
    await now.open();
    const stores = Object.fromEntries(now.tables.filter((t) => t.name !== 'foods').map((t) => [t.name, [t.schema.primKey.src, ...t.schema.indexes.map((i) => i.src)].join(', ')]));
    now.close();
    await Dexie.delete(name);
    const old = new Dexie(name);
    old.version(8).stores(stores);
    const { portions: _, ...plain } = lunch;
    await old.table('meals').add(plain);
    old.close();
    const repo = createRepo(new WegogymDB(name));
    expect(await repo.listMeals()).toEqual([plain]);
    await repo.saveFood(SKYR);
    expect(await repo.listFoods()).toEqual([SKYR]);
  });
});
