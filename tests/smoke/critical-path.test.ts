/**
 * Test de fumée : le parcours critique de bout en bout (hors interface),
 * rapide (< 5 s) et lancé en premier à chaque push.
 *   carnet → import → stockage → historique → suggestion → sauvegarde → restauration
 */
import 'fake-indexeddb/auto';
import { describe, it, expect } from 'vitest';
import { WegogymDB } from '../../src/data/db';
import { createRepo } from '../../src/data/repo';
import { importDocuments } from '../../src/domain/import/importer';
import { suggestNext, defaultStep } from '../../src/domain/progression';
import { formatSet } from '../../src/domain/format';
import { allFixtures } from '../helpers/fixtures';
import { freshDbName } from '../helpers/factories';

describe('fumée — parcours critique', () => {
  it('importe le carnet, suit la progression et survit à une restauration', async () => {
    const t0 = performance.now();
    const db = new WegogymDB(freshDbName());
    const repo = createRepo(db);

    // 1. premier lancement : bibliothèque + import des carnets
    await repo.ensureLibrary();
    const result = importDocuments(allFixtures());
    const counts = await repo.applyImport(result);
    expect(counts.sessionsAdded).toBeGreaterThan(10);

    // 2. l'historique d'un exo daté est consultable
    const exos = await repo.listExercises();
    const legExt = exos.find((e) => e.libraryId === 'lib-leg-extension')!;
    const hist = await repo.exerciseHistory(legExt.id);
    expect(hist.stats.length).toBeGreaterThanOrEqual(3);
    expect(hist.records.maxWeight).not.toBeNull();

    // 3. la dernière séance donne une suggestion lisible
    const sessions = (await repo.listSessions()).filter((s) => s.exercises.some((x) => x.exerciseId === legExt.id));
    const last = sessions[0]!.exercises.find((x) => x.exerciseId === legExt.id)!;
    const sug = suggestNext({
      lastSets: last.sets,
      plusKg: legExt.plusKg,
      step: defaultStep(legExt.equipment, legExt.plusKg),
    });
    expect(sug.reason.length).toBeGreaterThan(5);
    expect(formatSet(last.sets.find((s) => s.kind === 'work')!)).toMatch(/\d/);

    // 4. sauvegarde puis restauration complète
    const json = await repo.exportBackup();
    await repo.wipeAll();
    expect((await repo.importBackup(json, 'replace')).ok).toBe(true);
    expect(await db.sessions.count()).toBe(result.sessions.length);

    expect(performance.now() - t0).toBeLessThan(5000);
  });
});
