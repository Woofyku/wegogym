/**
 * Lit les lignes de src/domain/library.ts (nom, muscle, matériel) sans compiler le TypeScript,
 * et reproduit le slug des identifiants (`lib-<slug>`). Testé contre LIBRARY (tests/unit/library-rows.test.ts).
 */
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');

export const nameKey = (name) =>
  name.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const slug = (name) => nameKey(name).replace(/ /g, '-') || 'sans-nom';

export function readLibraryRows() {
  const src = readFileSync(join(root, 'src/domain/library.ts'), 'utf8');
  const rows = [];
  for (const m of src.matchAll(/^\s*\['([^']+)', '(\w+)', '(\w+)'/gm)) {
    rows.push({ name: m[1], muscle: m[2], equipment: m[3], slug: slug(m[1]) });
  }
  return rows;
}

/** Muscles secondaires par nom d'exo (générés dans library-info.data.ts, format JSON indenté). */
export function readSecondary() {
  const src = readFileSync(join(root, 'src/domain/library-info.data.ts'), 'utf8');
  const out = {};
  let current = null;
  let inSecondary = false;
  for (const line of src.split('\n')) {
    const n = line.match(/^ "([^"]+)": \{/);
    if (n) { current = n[1]; out[current] = []; inSecondary = false; continue; }
    if (/^  "secondary": \[/.test(line)) { inSecondary = !/\]/.test(line); const same = line.match(/\[(.*)\]/); if (same) out[current] = [...same[1].matchAll(/"(\w+)"/g)].map((x) => x[1]); continue; }
    if (inSecondary) {
      if (/^  \]/.test(line)) { inSecondary = false; continue; }
      const m = line.match(/"(\w+)"/);
      if (m && current) out[current].push(m[1]);
    }
  }
  return out;
}
