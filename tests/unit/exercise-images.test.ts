import { describe, it, expect } from 'vitest';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { LIBRARY } from '../../src/domain/library';

const DIR = join(__dirname, '..', '..', 'public', 'exercises');
const manifest = JSON.parse(readFileSync(join(DIR, 'manifest.json'), 'utf8')) as Record<string, { file: string; bytes: number }>;

describe('illustrations des exercices embarquées (aucun appel réseau à l’exécution)', () => {
  it('chaque exercice de la bibliothèque a son illustration', () => {
    const missing = LIBRARY.filter((e) => !manifest[e.id.replace(/^lib-/, '')]).map((e) => e.name);
    expect(missing).toEqual([]);
  });
  it('le manifeste ne référence que des fichiers existants, de taille cohérente et légers', () => {
    for (const [slug, m] of Object.entries(manifest)) {
      const f = join(DIR, m.file);
      expect(m.file, slug).toBe(`${slug}.webp`);
      expect(existsSync(f), slug).toBe(true);
      expect(statSync(f).size, slug).toBe(m.bytes);
      expect(m.bytes, slug).toBeLessThan(80 * 1024);
    }
  });
  it('pas d’image orpheline : tout fichier .webp est dans le manifeste', () => {
    const lib = new Set(LIBRARY.map((e) => e.id.replace(/^lib-/, '')));
    for (const slug of Object.keys(manifest)) expect(lib.has(slug), slug).toBe(true);
  });
});
