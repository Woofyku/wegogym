import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation } from './helpers';

test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' });

const kg = (page: Page) => page.getByRole('spinbutton', { name: 'Weight in kilograms' });
const cylinder = (page: Page, n: number) => page.getByRole('button', { name: `2.3 kg cylinder, number ${n}` });

async function pulldown(page: Page) {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await page.locator('.progress button').nth(1).click();
  await expect(page.locator('.title-row h1')).toHaveText('Lat pulldown');
}

test('poulie à Basic-Fit : les cylindres de 2,3 kg se posent sur la pile et suivent la plaque ; rien ailleurs', async ({ page }) => {
  test.setTimeout(90_000);
  await pulldown(page);
  const from = Number(await kg(page).getAttribute('aria-valuenow'));
  await cylinder(page, 1).click();
  await expect(kg(page)).toHaveAttribute('aria-valuenow', String(Math.round((from + 2.3) * 10) / 10));
  await expect(cylinder(page, 1)).toHaveAttribute('aria-pressed', 'true');
  await cylinder(page, 2).click();
  await expect(kg(page)).toHaveAttribute('aria-valuenow', String(Math.round((from + 4.6) * 10) / 10));
  await cylinder(page, 2).click();
  await noViolation(page, 'cylindres');
  await kg(page).press('ArrowUp');
  const next = Number(await kg(page).getAttribute('aria-valuenow'));
  expect(next).toBeGreaterThan(from + 2.3);
  await expect(cylinder(page, 1)).toHaveAttribute('aria-pressed', 'true');
  const box = (await cylinder(page, 1).boundingBox())!;
  expect(Math.min(box.width, box.height)).toBeGreaterThanOrEqual(44);
  const logged = page.getByRole('button', { name: new RegExp(`^Set 1: .*${next}$`) });
  await page.getByRole('button', { name: new RegExp(`^Log .*${next}$`) }).click();
  await expect(logged).toBeVisible();
  await page.reload();
  await expect(logged).toBeVisible();
  await expect(cylinder(page, 1)).toHaveAttribute('aria-pressed', 'true');

  await page.locator('.progress button').first().click();
  await expect(page.locator('.title-row h1')).toHaveText('Incline dumbbell press');
  await expect(page.locator('.add-ons')).toHaveCount(0);
});

test('chronomètre : une série, son repos, et leurs durées dans la séance finie', async ({ page }) => {
  test.setTimeout(90_000);
  await pulldown(page);
  await page.getByRole('button', { name: 'Start the set' }).click();
  const watch = page.getByRole('timer');
  await expect(watch).toContainText('0:02');
  await noViolation(page, 'chrono en marche');
  await page.reload(); // l'appli fermée puis rouverte
  await expect(watch).toContainText(/Set 0:0[3-9]/);
  await page.getByRole('button', { name: 'Stop the set' }).click();
  await expect(watch).not.toContainText('+');
  await page.getByRole('button', { name: /^Log / }).click();
  await expect(watch).toContainText(/Rest 0:0[1-9]/);
  await noViolation(page, 'chrono au repos');
  const [w, side] = [(await watch.boundingBox())!, (await page.locator('.studio').boundingBox())!];
  expect(w.x + w.width).toBeLessThanOrEqual(side.x + side.width - 8);
  await page.getByRole('button', { name: 'Start the set' }).click();
  await expect(watch).toContainText('0:01');
  await page.getByRole('button', { name: /^Log / }).click();
  await page.getByRole('button', { name: 'Finish' }).first().click();
  await page.getByRole('dialog').getByRole('button', { name: /finish/i }).last().click();
  await expect(page.locator('.done-sets .times').first()).toHaveText(/^0:0\d · rest 0:0\d$/);
  await expect(page.locator('.took')).toHaveCount(1);
});

test('fermer l’appli à l’instant où la série s’affiche ne la perd pas', async ({ page }) => {
  test.setTimeout(90_000);
  await pulldown(page);
  await (await page.context().newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: 4 }); // un téléphone moyen
  for (const n of [1, 2, 3]) {
    await expect(page.locator('.cta .primary')).toHaveText(/^Log /);
    const again = page.waitForEvent('load');
    await page.evaluate((count) => {
      new MutationObserver((_, o) => {
        if (document.querySelectorAll('.set-chips .done').length < count) return;
        o.disconnect();
        location.reload();
      }).observe(document.body, { subtree: true, childList: true, attributes: true });
      (document.querySelector('.cta .primary') as HTMLElement).click();
    }, n);
    await again;
    await expect(page.locator('.set-chips .done')).toHaveCount(n);
  }
});
