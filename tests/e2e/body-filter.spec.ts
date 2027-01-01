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

test('une étoile met l’exo en favori ; le filtre ne montre plus que lui, même après rechargement', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/exercises');
  await expect(page.getByRole('button', { name: /^Favourites/ })).toHaveCount(0);
  await page.getByRole('searchbox', { name: 'Search' }).fill('bench press');
  await page.getByRole('button', { name: 'Favourite: Bench press', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Favourite: Bench press', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await page.reload();
  await page.getByRole('button', { name: 'Favourites · 1' }).click();
  await expect(page.locator('.ex-list li')).toHaveCount(1);
  await noViolation(page, 'favoris');
  await page.locator('.ex-list li > a').click();
  await page.getByRole('button', { name: 'Favourite: Bench press' }).click();
  await page.goBack();
  await expect(page.locator('.ex-list li').nth(20)).toBeAttached(); // plus aucun favori : toute la liste revient
});
