#!/usr/bin/env node
/**
 * Badges des grades : sculpte le cheval, rend les 16 marches en 3D, puis les écrit en public/badges/<marche>-<côté>.webp, fond transparent.
 * Usage : BPY=/chemin/venv/bin/python node scripts/build-badges.mjs   (Python avec « pip install bpy » ; quelques minutes)
 * Essai rapide : ajouter --draft et un dossier de sortie.
 */
import { execFile, execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const args = process.argv.slice(2);
const draft = args.includes('--draft');
const out = args.find((a) => !a.startsWith('--')) ?? join(here, '../public/badges');
/** Côtés en pixels : les listes, puis l'accueil et mon grade. */
const SIDES = [176, 512];
/** Les marches de chaque palier : cadrées ensemble, pour que seule la barre change d'une division à l'autre. */
const TIERS = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [9, 10, 11], [12, 13, 14], [15]];

const work = mkdtempSync(join(tmpdir(), 'badges-'));
execFileSync('node', [join(here, 'badges/sculpt.mjs'), work]);
const python = process.env.BPY ?? 'python3';
const queue = TIERS.map((_, tier) => tier);
await Promise.all([0, 1].map(async () => {
  for (let tier = queue.shift(); tier !== undefined; tier = queue.shift()) {
    await promisify(execFile)(python, [join(here, 'badges/render.py'), work, String(tier), draft ? '200' : '720', draft ? '8' : '56'], { maxBuffer: 1e8 });
    console.log(`palier ${tier + 1} / ${TIERS.length}`);
  }
}));

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
let total = 0;
for (const steps of TIERS) {
  const pngs = steps.map((s) => readFileSync(join(work, `${s}.png`)).toString('base64'));
  const files = await page.evaluate(async ([list, sides]) => {
    const images = await Promise.all(list.map(async (b64) => { const i = new Image(); i.src = `data:image/png;base64,${b64}`; await i.decode(); return i; }));
    const n = images[0].width;
    const canvas = (side) => { const c = document.createElement('canvas'); c.width = c.height = side; const g = c.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high'; return [c, g]; };
    let [x0, y0, x1, y1] = [n, n, 0, 0];
    for (const i of images) {
      const [, g] = canvas(n);
      g.drawImage(i, 0, 0);
      const { data } = g.getImageData(0, 0, n, n);
      for (let p = 0; p < n * n; p++) if (data[p * 4 + 3] > 8) { const x = p % n, y = (p / n) | 0; x0 = Math.min(x0, x); x1 = Math.max(x1, x + 1); y0 = Math.min(y0, y); y1 = Math.max(y1, y + 1); }
    }
    if (x0 === 0 || y0 === 0 || x1 === n || y1 === n) throw new Error(`badge coupé au bord : ${[x0, y0, x1, y1]}`);
    const side = Math.max(x1 - x0, y1 - y0);
    const [left, top] = [(x0 + x1 - side) / 2, (y0 + y1 - side) / 2];
    return images.map((i) => sides.map((s) => { const [c, g] = canvas(s); g.drawImage(i, left, top, side, side, 0, 0, s, s); return c.toDataURL('image/webp', 0.86).split(',')[1]; }));
  }, [pngs, SIDES]);
  files.forEach((sizes, k) => sizes.forEach((b64, j) => { const f = Buffer.from(b64, 'base64'); total += f.length; writeFileSync(join(out, `${steps[k]}-${SIDES[j]}.webp`), f); }));
}
await browser.close();
rmSync(work, { recursive: true, force: true });
console.log(`16 badges, ${Math.round(total / 1024)} Ko`);
