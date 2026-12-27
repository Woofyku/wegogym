#!/usr/bin/env node
/**
 * Badges des grades : sculpte le cheval, monte les 16 marches en 3D, puis écrit dans public/badges
 *   models.bin                la géométrie que l'appli fait tourner (src/badge)
 *   <marche>-<côté>.webp      l'image fixe, vue de face, fond transparent
 * Usage : BPY=/chemin/venv/bin/python node scripts/build-badges.mjs [--draft] [--models] [dossier]
 *   (Python avec « pip install bpy » ; une dizaine de minutes)
 *   --draft : images d'essai ; --models : la géométrie seule, sans toucher aux images.
 */
import { execFile, execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

const here = dirname(fileURLToPath(import.meta.url));
const args = process.argv.slice(2);
const draft = args.includes('--draft');
const modelsOnly = args.includes('--models');
const out = args.find((a) => !a.startsWith('--')) ?? join(here, '../public/badges');
/** Côtés en pixels : les listes, puis l'accueil et mon grade. */
const SIDES = [176, 512];
const TIERS = [0, 1, 2, 3, 4, 5];
const STEPS = Array.from({ length: 16 }, (_, i) => i);

const work = mkdtempSync(join(tmpdir(), 'badges-'));
execFileSync('node', [join(here, 'badges/sculpt.mjs'), work]);
const python = process.env.BPY ?? 'python3';

/** Lance badge.py pour chaque palier, deux à la fois. */
async function everyTier(...mode) {
  const queue = [...TIERS];
  await Promise.all([0, 1].map(async () => {
    for (let tier = queue.shift(); tier !== undefined; tier = queue.shift()) {
      await promisify(execFile)(python, [join(here, 'badges/badge.py'), work, String(tier), ...mode], { maxBuffer: 1e8 });
      console.log(`${mode[0]} : palier ${tier + 1} / ${TIERS.length}`);
    }
  }));
}

/** Un seul fichier : « WGGB », taille de l'en-tête, en-tête JSON, puis les pièces ; une pièce commune à plusieurs paliers n'y est qu'une fois. */
function mergeModels() {
  const tiers = [], chunks = [], known = new Map();
  let at = 0;
  for (const tier of TIERS) {
    const head = JSON.parse(readFileSync(join(work, `${tier}.json`), 'utf8'));
    const data = readFileSync(join(work, `${tier}.bin`));
    for (const p of head.parts) {
      const piece = data.subarray(p.at, p.at + p.size);
      const key = createHash('sha1').update(piece).digest('hex');
      if (!known.has(key)) { known.set(key, at); chunks.push(piece); at += piece.length; }
      p.at = known.get(key);
      delete p.size;
    }
    tiers.push(head);
  }
  let text = Buffer.from(JSON.stringify({ span: 2.4, eye: 10.5, tiers }, (_, v) => (typeof v === 'number' ? Number(v.toFixed(5)) : v)));
  text = Buffer.concat([text, Buffer.alloc((4 - (text.length % 4)) % 4, ' ')]);
  const start = Buffer.alloc(8);
  start.write('WGGB', 'latin1');
  start.writeUInt32LE(text.length, 4);
  return Buffer.concat([start, text, ...chunks]);
}

await everyTier('model');
const models = mergeModels();
if (!modelsOnly) {
  await everyTier('image', draft ? '200' : '720', draft ? '8' : '56');
  rmSync(out, { recursive: true, force: true });
}
mkdirSync(out, { recursive: true });
writeFileSync(join(out, 'models.bin'), models);
console.log(`models.bin : ${Math.round(models.length / 1024)} Ko`);

if (!modelsOnly) {
  const { chromium } = createRequire(import.meta.url)('@playwright/test');
  const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
  const page = await browser.newPage();
  let total = 0;
  for (const step of STEPS) {
    const files = await page.evaluate(async ([b64, sides]) => {
      const i = new Image();
      i.src = `data:image/png;base64,${b64}`;
      await i.decode();
      return sides.map((s) => {
        const c = document.createElement('canvas');
        c.width = c.height = s;
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(i, 0, 0, s, s);
        return c.toDataURL('image/webp', 0.86).split(',')[1];
      });
    }, [readFileSync(join(work, `${step}.png`)).toString('base64'), SIDES]);
    files.forEach((b64, j) => { const f = Buffer.from(b64, 'base64'); total += f.length; writeFileSync(join(out, `${step}-${SIDES[j]}.webp`), f); });
  }
  await browser.close();
  console.log(`16 badges, ${Math.round(total / 1024)} Ko`);
}
rmSync(work, { recursive: true, force: true });
