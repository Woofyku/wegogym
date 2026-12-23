import { createHash } from 'node:crypto';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '..', '..');
const DIR = join(ROOT, 'public', 'icons');
const files = readdirSync(DIR);

// Chrome ne met à jour l'icône d'une appli installée que si l'adresse de l'image change.
describe('icônes de l’appli', () => {
  it.each(files)('%s : le nom suit le contenu, une nouvelle image a donc une nouvelle adresse', (f) => {
    const hash = createHash('sha256').update(readFileSync(join(DIR, f))).digest('hex').slice(0, 8);
    expect(f).toMatch(new RegExp(`-${hash}\\.png$`));
  });
  it('le manifeste et la page n’utilisent que des icônes présentes, et toutes', () => {
    const used = ['vite.config.ts', 'index.html'].flatMap((p) => [...readFileSync(join(ROOT, p), 'utf8').matchAll(/icons\/([\w-]+\.png)/g)].map((m) => m[1]!));
    expect([...new Set(used)].sort()).toEqual([...files].sort());
  });
});
