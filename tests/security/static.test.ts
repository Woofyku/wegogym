/**
 * Sécurité statique : l'app est locale-first, elle ne doit contenir ni API
 * d'injection HTML, ni évaluation dynamique, ni appel réseau applicatif.
 */
import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { FRIENDS_URL, friendsOrigin } from '../../src/data/friends-url';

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
      // exceptions : les fichiers 3D livrés avec l'appli (voir les deux tests suivants) et les services vérifiés plus bas
      if ([join('player', 'asset.ts'), join('badge', 'file.ts'), join('data', 'openfoodfacts.ts'), join('data', 'drive.ts'), join('data', 'friends-server.ts'), join('data', 'lyfta-server.ts')].includes(relative(SRC, f))) continue;
      if (/sw\.(ts|js)$/.test(f)) continue;
      const code = readFileSync(f, 'utf8');
      expect(/\bfetch\s*\(/.test(code), `${relative(SRC, f)} appelle fetch()`).toBe(false);
    }
  });

  it('le lecteur 3D ne lit que des fichiers de l’appli : un seul fetch, une seule base, relative', () => {
    const asset = readFileSync(join(SRC, 'player', 'asset.ts'), 'utf8');
    expect(asset.match(/\bfetch\s*\(/g)).toHaveLength(1);
    const uses = all.filter((f) => /new ExercisePlayer\(/.test(readFileSync(f, 'utf8')));
    expect(uses.map((f) => relative(SRC, f))).toEqual([join('ui', 'lib', 'player.ts')]);
    expect(readFileSync(uses[0]!, 'utf8')).toContain('data: `${import.meta.env.BASE_URL}models`');
  });

  it('les badges 3D ne lisent que les fichiers de l’appli', () => {
    const code = readFileSync(join(SRC, 'badge', 'file.ts'), 'utf8');
    expect(code.match(/\bfetch\s*\(/g)).toHaveLength(1);
    expect(code).toContain('fetch(badgeModel(muscle))');
    const places = readFileSync(join(SRC, 'badge', 'url.ts'), 'utf8').match(/=> `[^`]*`/g)!;
    expect(places).toHaveLength(2);
    for (const p of places) expect(p.startsWith('=> `${import.meta.env.BASE_URL}badges/')).toBe(true);
  });

  it('aucune URL externe codée en dur dans le code applicatif', () => {
    for (const f of all) {
      const code = readFileSync(f, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
      const urls = code.match(/https?:\/\/[^\s'"`)]+/g) ?? [];
      const allowed = urls.filter((u) => !/^https?:\/\/(www\.w3\.org|localhost)/.test(u));
      // les seules adresses de l'appli : Open Food Facts (scan), le lien pour créer sa clé, Google (sauvegarde Drive), le serveur d'amis
      const known: Record<string, string[]> = { [join('data', 'openfoodfacts.ts')]: ['https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode'], [join('ui', 'AiSettings.tsx')]: ['https://platform.claude.com/'], [join('domain', 'cloud.ts')]: ['https://www.googleapis.com/auth/drive.appdata', 'https://accounts.google.com/o/oauth2/v2/auth'], [join('data', 'drive.ts')]: ['https://www.googleapis.com'], [join('ui', 'screens', 'Lyfta.tsx')]: ['https://my.lyfta.app/community/api'], [join('data', 'friends-url.ts')]: ['https://gym.woofyku.wf'] };
      expect(allowed, relative(SRC, f)).toEqual(known[relative(SRC, f)] ?? []);
    }
  });

  it('Claude n’est appelé que d’un seul fichier, et la clé ne sort pas des réglages', () => {
    const using = (re: RegExp) => all.filter((f) => re.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f)).sort();
    expect(using(/@anthropic-ai\/sdk/)).toEqual([join('data', 'claude.ts')]);
    expect(using(/console\.(log|info|debug|warn|error)/)).toEqual([]);
    expect(using(/sk-ant-[\w-]{8,}/)).toEqual([]);
  });

  it('la CSP n’ouvre que les services des repas et Google Drive', () => {
    const csp = readFileSync(join(SRC, '..', 'vite.config.ts'), 'utf8').match(/connect-src ([^;]+);/)![1]!;
    expect(csp.split(' ')).toEqual(["'self'", 'https://api.anthropic.com', 'https://world.openfoodfacts.org', 'https://images.openfoodfacts.org', 'https://www.googleapis.com']);
  });

  it('le serveur d’amis : une seule adresse, vérifiée, ajoutée à la CSP ; son secret ne va que là', () => {
    const config = readFileSync(join(SRC, '..', 'vite.config.ts'), 'utf8');
    expect(config).toContain('const friends = friendsOrigin(');
    expect(config).toContain("friends ? `googleapis.com ${friends};` : '$&'");
    expect(friendsOrigin(FRIENDS_URL || undefined)).toBe(FRIENDS_URL || null);
    const client = readFileSync(join(SRC, 'data', 'friends-server.ts'), 'utf8');
    expect(client.match(/\bfetch\s*\(/g)).toHaveLength(1);
    expect(all.filter((f) => /Bearer \$\{secret\}/.test(readFileSync(f, 'utf8'))).map((f) => relative(SRC, f))).toEqual([join('data', 'friends-server.ts')]);
  });

  it('Google Drive : le seul dossier privé de l’appli, jamais le jeton dans la base ou une sauvegarde', () => {
    const scopes = all.flatMap((f) => readFileSync(f, 'utf8').match(/auth\/drive[\w.]*/g) ?? []);
    expect(scopes).toEqual(['auth/drive.appdata']);
    const google = readFileSync(join(SRC, 'ui', 'lib', 'google.ts'), 'utf8');
    expect(google).toContain('sessionStorage.setItem(TOKEN');
    expect(google).not.toMatch(/localStorage\.setItem\(TOKEN/);
    expect(all.filter((f) => /client_secret/.test(readFileSync(f, 'utf8')))).toEqual([]);
  });

  it('le partage reçu ne quitte pas le téléphone : le service worker le range, sans aucun appel', () => {
    const sw = readFileSync(join(SRC, '..', 'public', 'share-target.js'), 'utf8');
    expect(sw).not.toMatch(/\bfetch\s*\(|importScripts|XMLHttpRequest|https?:/);
    expect(sw).toContain("request.method !== 'POST'");
  });
});
