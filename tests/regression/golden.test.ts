/**
 * Régression : la lecture des 7 documents réels est figée dans tests/regression/golden/.
 * Si un test échoue, relire le diff : soit c'est une amélioration voulue
 * (mettre à jour avec `npx vitest run -u`), soit c'est une régression.
 */
import { describe, it, expect } from 'vitest';
import { fixtureNames, readFixture, allFixtures } from '../helpers/fixtures';
import { dumpDocument } from '../helpers/dump';
import { parseDocument } from '../../src/domain/parser/document';
import { importDocuments } from '../../src/domain/import/importer';

describe('régression — lecture figée des documents réels', () => {
  it.each(fixtureNames())('%s', async (name) => {
    const out = dumpDocument(parseDocument(readFixture(name)));
    await expect(out).toMatchFileSnapshot(`./golden/${name}.txt`);
  });

  it('bilan d’import figé', async () => {
    const r = importDocuments(allFixtures());
    const out = [
      JSON.stringify(r.stats),
      ...r.playlists.map(
        (p) =>
          `${p.id} | ${p.name} | ${p.slots
            .map((s) => s.exerciseIds.join('/'))
            .join(', ')}`,
      ),
      `fusions: ${r.mergeSuggestions.map((m) => `${m.a}~${m.b}`).join(' ; ')}`,
      `ambigus: ${r.ambiguousNames.map((a) => `${a.name}(${a.contexts.join(',')})`).join(' ; ')}`,
      `sans muscle: ${r.exercises
        .filter((e) => !e.muscle)
        .map((e) => e.name)
        .join(' ; ')}`,
    ].join('\n');
    await expect(`${out}\n`).toMatchFileSnapshot('./golden/_import-summary.txt');
  });
});
