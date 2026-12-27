#!/usr/bin/env node
/**
 * Mesure où commence et où se pose la figure dans chaque vignette : l'accueil la fait tenir debout sur la pile.
 * Écrit src/ui/stance.json : { clip: [haut, sol] }, en part de la hauteur de l'image.
 * Usage : node scripts/measure-thumbs.mjs   (après scripts/render-thumbs.mjs)
 */
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const dir = join(root, 'public/exercises');
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
const out = {};
for (const f of readdirSync(dir).filter((x) => x.endsWith('.webp')).sort()) {
  out[f.replace('.webp', '')] = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/webp;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [img.width, img.height];
    const g = c.getContext('2d');
    g.drawImage(img, 0, 0);
    const { data } = g.getImageData(0, 0, c.width, c.height);
    // l'ombre au sol est transparente : seule la matière compte
    const rows = Array.from({ length: c.height }, (_, y) => {
      let n = 0;
      for (let x = 0; x < c.width; x++) if (data[4 * (y * c.width + x) + 3] > 235) n++;
      return n > 2;
    });
    return [rows.indexOf(true), rows.lastIndexOf(true) + 1].map((y) => Math.round((y / c.height) * 1000) / 1000);
  }, readFileSync(join(dir, f)).toString('base64'));
}
await browser.close();
writeFileSync(join(root, 'src/ui/stance.json'), `${JSON.stringify(out)}\n`);
console.log(`${Object.keys(out).length} vignettes mesurées`);
