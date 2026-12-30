#!/usr/bin/env node
/**
 * Le « zoom studio » de chaque mouvement : où poser la caméra pour bien voir les muscles qui travaillent.
 * Pour chaque clip, on essaie 72 angles, on compte les pixels de muscle visibles et on garde le meilleur.
 *
 * Écrit src/ui/studio.json (cadrage, et un point de la peau par muscle pour y accrocher son nom)
 * et public/exercises/studio/<clip>.webp, l'image montrée en attendant la 3D.
 *
 * scripts/studio-fixes.json corrige à la main les angles où une machine cache la figure.
 *
 * `--repaint` à la place du catalogue : seulement refaire les images, avec les cadrages de studio.json (autre couleur, autre lumière).
 *
 * Usage : node scripts/build-studio.mjs <catalog.json de talktofit> [clip…]   (des clips : seulement ceux-là ; STUDIO_OUT : essai dans un autre dossier)
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const [catalogFile, ...only] = process.argv.slice(2);
const framed = catalogFile === '--repaint' ? JSON.parse(readFileSync(join(root, 'src/ui/studio.json'), 'utf8')) : null;
const names = new Map((framed ? [] : JSON.parse(readFileSync(catalogFile, 'utf8'))).map((e) => [e.id, e.muscles.map((m) => m.name)]));
const fixes = JSON.parse(readFileSync(join(root, 'scripts/studio-fixes.json'), 'utf8'));
const models = JSON.parse(readFileSync(join(root, 'src/ui/models.json'), 'utf8'));
const known = JSON.parse(readFileSync(join(root, 'src/ui/studio.json'), 'utf8'));
/** studio.json d'abord : les plus vieux clips viennent d'un autre catalogue, où les muscles avaient d'autres noms. */
const muscleNames = (clip) => fixes[clip]?.muscles ?? known[clip]?.muscles.map(([name]) => name) ?? names.get(clip);
const clips = [...new Map(Object.values(models).map((m) => [m.clip, m.shares]))].filter(([c]) => only.length === 0 || only.includes(c));
const out = process.env.STUDIO_OUT ?? join(root, 'public/exercises/studio');
mkdirSync(out, { recursive: true });

const port = 4197;
const server = await createServer({ root, configFile: false, server: { port }, logLevel: 'error', cacheDir: join(root, 'node_modules/.vite-studio') });
await server.listen();
const browser = await chromium.launch();
const done = {};
let total = 0;
const queue = [...clips];
await Promise.all(Array.from({ length: Number(process.env.JOBS ?? 2) }, async () => {
  const page = await browser.newPage({ viewport: { width: 780, height: 744 }, reducedMotion: 'reduce' });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(`http://localhost:${port}/scripts/studio.html`);
  await page.waitForFunction(() => window.ready);
  for (let job = queue.shift(); job; job = queue.shift()) {
    const [clip, shares] = job;
    const r = framed
      ? { framing: framed[clip] }
      : await page.evaluate(([c, s, f]) => window.study(c, s, f), [clip, shares, fixes[clip] ?? null]);
    if (framed) await page.evaluate(([c, s]) => window.hold(c, s), [clip, shares]);
    await page.evaluate((f) => window.pose(f), r.framing);
    const png = await page.locator('canvas').screenshot({ omitBackground: true });
    const webp = await page.evaluate(async (b64) => {
      const img = new Image();
      img.src = `data:image/png;base64,${b64}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = img.width;
      c.height = img.height;
      c.getContext('2d').drawImage(img, 0, 0);
      return c.toDataURL('image/webp', 0.78).split(',')[1];
    }, png.toString('base64'));
    const bytes = Buffer.from(webp, 'base64');
    total += bytes.length;
    writeFileSync(join(out, `${clip}.webp`), bytes);
    if (framed) continue;
    const r3 = (a) => a.map((n) => Math.round(n * 1000) / 1000);
    done[clip] = { center: r3(r.framing.center), from: r3(r.framing.from), height: Math.round(r.framing.height * 1000) / 1000, width: Math.round(r.framing.width * 1000) / 1000, muscles: muscleNames(clip).map((name, i) => [name, r.spots[i]]) };
    if (only.length || process.env.STUDIO_OUT) console.log(clip, r.yaw, r.pitch, r.framing.height.toFixed(2), JSON.stringify(done[clip].muscles));
  }
}));
await browser.close();
await server.close();
if (framed) {
  console.log(`${clips.length} images, ${(total / 1024).toFixed(0)} Ko`);
  process.exit();
}
const file = process.env.STUDIO_OUT ? join(out, 'studio.json') : join(root, 'src/ui/studio.json');
const all = { ...(only.length && existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {}), ...done };
writeFileSync(file, `{\n${Object.keys(all).sort().map((k) => `${JSON.stringify(k)}:${JSON.stringify(all[k])}`).join(',\n')}\n}\n`);
console.log(`${clips.length} cadrages, ${(total / 1024).toFixed(0)} Ko`);
