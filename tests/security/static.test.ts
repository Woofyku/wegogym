/**
 * Sécurité statique : l'app est locale-first, elle ne doit contenir ni API
 * d'injection HTML, ni évaluation dynamique, ni appel réseau applicatif.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const SRC = join(__dirname, '..', '..', 'src');
const files = (dir: string): string[] =>
  readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx|js|jsx|html)$/.test(f) ? [p] : [];
  });

const FORBIDDEN: [string, RegExp][] = [
  ['innerHTML', /\.innerHTML\b|\bouterHTML\b/],
  ['insertAdjacentHTML', /insertAdjacentHTML/],
  ['dangerouslySetInnerHTML', /dangerouslySetInnerHTML/],
  ['document.write', /document\.write/],
  ['eval', /(^|[^\w.])eval\s*\(/],
  ['new Function', /new\s+Function\s*\(/],
  ['setTimeout(string)', /setTimeout\s*\(\s*['"`]/],
  ['XMLHttpRequest', /XMLHttpRequest/],
  ['WebSocket', /new\s+WebSocket/],
  ['sendBeacon', /sendBeacon/],
];

describe('analyse statique du code source', () => {
  const all = files(SRC);

  it('trouve du code à analyser', () => {
    expect(all.length).toBeGreaterThan(5);
  });

  it.each(FORBIDDEN)('aucun usage de %s', (_label, re) => {
    for (const f of all) {
      const code = readFileSync(f, 'utf8');
      expect(re.test(code), `${relative(SRC, f)} contient ${_label}`).toBe(false);
    }
  });

  it('aucun appel réseau applicatif (fetch) hors service worker et lecteur 3D', () => {
    for (const f of all) {
      // seule exception : le lecteur 3D lit les fichiers de modèles livrés avec l'appli (voir le test suivant)
      if (relative(SRC, f) === join('player', 'asset.ts')) continue;
      if (/sw\.(ts|js)$/.test(f)) continue;
      const code = readFileSync(f, 'utf8');
      expect(/\bfetch\s*\(/.test(code), `${relative(SRC, f)} appelle fetch()`).toBe(false);
    }
  });

  it('le lecteur 3D ne lit que des fichiers de l’appli : un seul fetch, une seule base, relative', () => {
    const asset = readFileSync(join(SRC, 'player', 'asset.ts'), 'utf8');
    expect(asset.match(/\bfetch\s*\(/g)).toHaveLength(1);
    const uses = all.filter((f) => /new ExercisePlayer\(/.test(readFileSync(f, 'utf8')));
    expect(uses.map((f) => relative(SRC, f))).toEqual([join('ui', 'Model3D.tsx')]);
    expect(readFileSync(uses[0]!, 'utf8')).toContain('data: `${import.meta.env.BASE_URL}models`');
  });

  it('aucune URL externe codée en dur dans le code applicatif', () => {
    for (const f of all) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const urls = code.match(/https?:\/\/[^\s'"`)]+/g) ?? [];
      const allowed = urls.filter((u) => !/^https?:\/\/(www\.w3\.org|localhost)/.test(u));
      expect(allowed, relative(SRC, f)).toEqual([]);
    }
  });
});
