#!/usr/bin/env node
/**
 * Photographie le corps de face et de dos, au repos puis un muscle à la fois (ordre d'ALL_MUSCLES), pour
 * scripts/build-body-parts.py. Usage : node scripts/build-body-parts.mjs <dossier>
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const { chromium } = createRequire(import.meta.url)('@playwright/test');
const out = process.argv[2];
if (!out) throw new Error('Donner un dossier.');
mkdirSync(out, { recursive: true });
const server = await createServer({ root, configFile: false, server: { port: 4199 }, logLevel: 'error' });
await server.listen();
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1200, height: 1200 }, reducedMotion: 'reduce' });
await page.goto('http://localhost:4199/scripts/body-parts.html');
await page.waitForFunction(() => window.ready);
for (let i = -1; i < 18; i++) {
  await page.evaluate((n) => window.show(n), i);
  writeFileSync(join(out, `${i}.png`), await page.locator('canvas').screenshot({ omitBackground: true }));
}
await browser.close();
await server.close();
