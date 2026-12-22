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

  it('aucun appel réseau applicatif (fetch) hors service worker', () => {
    for (const f of all) {
      if (/sw\.(ts|js)$/.test(f)) continue;
      const code = readFileSync(f, 'utf8');
      expect(/\bfetch\s*\(/.test(code), `${relative(SRC, f)} appelle fetch()`).toBe(false);
    }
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
