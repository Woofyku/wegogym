#!/usr/bin/env node
/** Dessine les icônes de l'appli à partir de scripts/icon.svg. Usage : CHROMIUM=… node scripts/build-icons.mjs */
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const svg = readFileSync(join(root, 'scripts/icon.svg'), 'utf8').trim();
// favicon : coins arrondis (les navigateurs ne les ajoutent pas)
writeFileSync(join(root, 'public/favicon.svg'), svg.replace('<rect width="512" height="512"', '<rect width="512" height="512" rx="112"'));

const browser = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {});
const page = await browser.newPage();
/** scale < 1 : dessin réduit sur le même fond (zone sûre des icônes « maskable » d'Android) */
async function png(file, size, { rounded = false, scale = 1 } = {}) {
  await page.setViewportSize({ width: size, height: size });
  const src = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
  await page.setContent(`<style>body{margin:0;background:transparent}div{width:${size}px;height:${size}px;background:#5B3FE8;display:grid;place-items:center;border-radius:${rounded ? size * 0.22 : 0}px;overflow:hidden}img{width:${size * scale}px}</style><div><img src="${src}"></div>`);
  await page.waitForFunction(() => document.images[0].complete);
  writeFileSync(join(root, 'public/icons', file), await page.screenshot({ omitBackground: true }));
}
await png('icon-192.png', 192, { rounded: true });
await png('icon-512.png', 512, { rounded: true });
await png('maskable-512.png', 512, { scale: 0.8 });
await png('apple-touch-icon.png', 180);
await browser.close();
