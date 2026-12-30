#!/usr/bin/env node
/**
 * Photographie chaque modèle 3D (public/models) en vignette public/exercises/<clip>.webp, fond transparent.
 * Usage : node scripts/render-thumbs.mjs [--add]   (après scripts/build-models.mjs)
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const models = JSON.parse(readFileSync(join(root, 'src/ui/models.json'), 'utf8'));
const clips = new Map(Object.values(models).map((m) => [m.clip, m.shares]));
const out = join(root, 'public/exercises');
const only = process.argv.includes('--add'); // seulement les vignettes qui manquent
mkdirSync(out, { recursive: true });
// les zooms (public/exercises/studio) viennent d'un autre script
if (only) { for (const clip of [...clips.keys()]) if (existsSync(join(out, `${clip}.webp`))) clips.delete(clip); }
else for (const f of readdirSync(out)) if (f.endsWith('.webp')) rmSync(join(out, f));

const server = await createServer({ root, configFile: false, server: { port: 4199 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage({ viewport: { width: 600, height: 600 }, deviceScaleFactor: 1, reducedMotion: 'reduce' });
page.on('pageerror', (e) => console.error(e.message));
await page.goto('http://localhost:4199/scripts/thumbs.html');
await page.waitForFunction(() => window.ready);
let total = 0;
for (const [clip, shares] of clips) {
  await page.evaluate(([c, s]) => window.show(c, s), [clip, shares]);
  const png = await page.locator('canvas').screenshot({ omitBackground: true });
  const webp = await page.evaluate(async (b64) => {
    const img = new Image();
    img.src = `data:image/png;base64,${b64}`;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = img.width;
    c.height = img.height;
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.8).split(',')[1];
  }, png.toString('base64'));
  const bytes = Buffer.from(webp, 'base64');
  total += bytes.length;
  writeFileSync(join(out, `${clip}.webp`), bytes);
}
await browser.close();
await server.close();
console.log(`${clips.size} vignettes, ${(total / 1024).toFixed(0)} Ko`);
