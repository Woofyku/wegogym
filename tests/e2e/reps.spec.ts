import { expect, test, type Locator, type Page } from '@playwright/test';
import { importNotebooks, noViolation, typeSet } from './helpers';

test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' });

/** Le doigt se pose sur `on` et monte de `px`, sans élan. */
async function drag(page: Page, on: Locator, px: number) {
  const b = (await on.boundingBox())!;
  const [x, y] = [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) await page.mouse.move(x, y - (px * i) / 8);
  for (let i = 0; i < 6; i++) { await page.waitForTimeout(40); await page.mouse.move(x, y - px + (i % 2)); }
  await page.mouse.up();
}

test('~ et fourchettes : au milieu de leurs touches et loin du poids, même à trois chiffres', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  for (const i of [0, 1, 4]) { // haltères, poulie, poids du corps
    await page.locator('.progress button').nth(i).click();
    for (const mode of ['Exact reps', 'About this many reps', 'Range of reps', '118', 'About this many reps', 'Range of reps']) {
      const big = mode === '118' || (await page.locator('.set-chip.done').count()) > 0;
      if (mode === '118') { // notée, puis rouverte
        await page.getByRole('button', { name: 'Exact reps' }).click();
        await typeSet(page, '118');
        await page.locator('.cta .primary').click();
        await page.locator('.set-chip.done', { hasText: '118' }).click();
        await expect(page.locator('.reps-wheel')).toHaveClass(/ long/);
      } else await page.getByRole('button', { name: mode }).click();
      const m = await page.evaluate(() => {
        const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
        const [a, b, k] = [box('.reps-wheel .big > :first-child'), box('.reps-wheel .big > :last-child'), box('.reps-mode')];
        return { off: (a.left + b.right) / 2 - (k.left + k.right) / 2, left: a.left, gap: box('.total-kg, .stack-wheel, .free-weight').left - b.right };
      });
      const what = `exo ${i + 1}, ${mode}${big ? ', 3 chiffres' : ''}`;
      expect(Math.abs(m.off), `${what} : centré`).toBeLessThanOrEqual(2);
      expect(m.gap, `${what} : loin du poids`).toBeGreaterThanOrEqual(14);
      expect(m.left, `${what} : loin du bord`).toBeGreaterThanOrEqual(16);
    }
  }
});

for (const theme of ['Light', 'Night']) {
  test(`reps à la roue, ${theme} : ~10, puis une fourchette dont chaque bout se tourne au doigt`, async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    await page.goto('/#/playlists');
    await page.getByRole('link', { name: /PEKDO/ }).click();
    await page.getByRole('button', { name: 'Start this workout' }).click();
    const count = await page.locator('.progress button').count();
    const cta = page.locator('.cta .primary');
    for (let i = 0; i < Math.min(count, 5); i++) {
      await page.locator('.progress button').nth(i).click();
      await expect(page.locator('.progress button').nth(i)).toHaveAttribute('aria-selected', 'true');
      await page.getByRole('button', { name: 'Exact reps' }).click();
      await page.getByRole('button', { name: 'About this many reps' }).click();
      await expect(cta).toContainText(/Log ~\d+/);
      await page.getByRole('button', { name: 'Range of reps' }).click();
      const [from, to] = (await cta.innerText()).match(/(\d+)-(\d+)/)!.slice(1).map(Number) as [number, number];
      expect(to).toBe(from + 2);
      await drag(page, page.getByRole('spinbutton', { name: 'Reps, to' }), 80);
      await expect(cta).toContainText(`${from}-${to + 2}`);
      await drag(page, page.getByRole('spinbutton', { name: 'Reps, from' }), -40);
      await expect(cta).toContainText(`${from - 1}-${to + 2}`);
      await expect(page.locator('.keypad')).toHaveCount(0);
      // les touches sont assez grandes, au-dessus de « Log », et rien ne sort de l'écran
      const bottom = (await page.locator('.cta').boundingBox())!.y;
      for (const b of await page.locator('.reps-mode button').all()) {
        const at = (await b.boundingBox())!;
        expect(at.height).toBeGreaterThanOrEqual(44);
        expect(at.width).toBeGreaterThanOrEqual(40);
        expect(at.y + at.height).toBeLessThanOrEqual(bottom + 1);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
      const col = await page.locator('.reps-wheel').evaluate((w) => [w.scrollWidth, w.clientWidth]);
      expect(col[0]).toBeLessThanOrEqual(col[1]! + 14); // les zones de toucher débordent un peu, pas les chiffres
    }
    await noViolation(page, 'fourchette');
  });
}
