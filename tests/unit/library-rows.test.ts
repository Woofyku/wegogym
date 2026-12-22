import { describe, it, expect } from 'vitest';
// @ts-expect-error module JS sans types (script de génération d'images)
import { readLibraryRows, readSecondary } from '../../scripts/lib/library-rows.mjs';
import { LIBRARY } from '../../src/domain/library';

describe('scripts/lib/library-rows — lecture de la bibliothèque pour générer les illustrations', () => {
  const rows = readLibraryRows() as { name: string; muscle: string; equipment: string; slug: string }[];
  it('retrouve exactement les exos de la bibliothèque, avec les mêmes ids', () => {
    expect(rows.map((r) => `lib-${r.slug}`).sort()).toEqual(LIBRARY.map((e) => e.id).sort());
  });
  it('muscle et matériel identiques à la bibliothèque', () => {
    const byId = new Map(LIBRARY.map((e) => [e.id, e]));
    for (const r of rows) {
      const e = byId.get(`lib-${r.slug}`)!;
      expect([r.muscle, r.equipment]).toEqual([e.muscle, e.equipment]);
    }
  });
  it('slugs uniques et sûrs comme noms de fichier', () => {
    expect(new Set(rows.map((r) => r.slug)).size).toBe(rows.length);
    for (const r of rows) expect(r.slug).toMatch(/^[a-z0-9]+(-[a-z0-9]+)*$/);
  });
  it('muscles secondaires lus comme dans la bibliothèque', () => {
    const sec = readSecondary() as Record<string, string[]>;
    for (const e of LIBRARY) expect(sec[e.name] ?? []).toEqual(e.secondary);
  });
});
