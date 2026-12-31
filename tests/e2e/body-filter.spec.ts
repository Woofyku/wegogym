import { expect, test } from '@playwright/test';
import { importNotebooks, noViolation } from './helpers';

test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' });

for (const scheme of ['light', 'dark'] as const) {
  test(`onglet Exercices, ${scheme} : silhouettes chargées, chaque muscle dans sa case, sans déborder`, async ({ page }) => {
    const asked: string[] = [];
    page.on('response', (r) => { if (/body-parts/.test(r.url()) && r.ok()) asked.push(r.url()); });
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: scheme === 'light' ? 'Light' : 'Night', exact: true }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    await page.goto('/#/exercises');
    await page.getByRole('button', { name: 'Legs' }).click();
    await page.getByRole('button', { name: 'Hamstrings' }).click();
    await expect.poll(() => new Set(asked).size).toBe(2);
    await noViolation(page, 'silhouettes');
    await page.screenshot({ path: test.info().outputPath(`${scheme}.png`) });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
    // aucune case vide ni répétée : 7 groupes puis 6 muscles des jambes, tous différents
    const at = await page.locator('.body-part i').evaluateAll((els) => els.map((e) => getComputedStyle(e).maskPosition));
    expect(at).toHaveLength(13);
    expect(new Set(at).size).toBe(13);
    const tile = (await page.getByRole('button', { name: 'Hamstrings' }).boundingBox())!;
    expect(Math.min(tile.width, tile.height)).toBeGreaterThanOrEqual(44);
  });
}

test('avec un autre accent, la première image de la liste garde sa tête', async ({ page }) => {
  await importNotebooks(page);
  const fit = () => page.locator('.tile-first .poster').evaluate((e) => getComputedStyle(e).objectFit);
  await page.goto('/#/exercises');
  expect(await fit()).toBe('cover'); // la photo de studio est déjà cadrée
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Blue', exact: true }).click();
  await page.goto('/#/exercises');
  await expect.poll(fit).toBe('contain');
});
