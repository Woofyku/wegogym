import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation } from './helpers';

test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' });

const kg = (page: Page) => page.getByRole('spinbutton', { name: 'Weight in kilograms' });

/** Fait glisser l'objet d'un cran vers la gauche : le poids d'après arrive. */
async function slide(page: Page, sel: string) {
  const box = (await page.locator(sel).boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  await page.mouse.move(x, y);
  await page.mouse.down();
  for (let i = 1; i <= 8; i++) {
    await page.mouse.move(x - i * 5, y);
    await page.waitForTimeout(40);
  }
  await page.waitForTimeout(200);
  await page.mouse.up();
}

async function add(page: Page, name: string) {
  await page.locator('.count').click();
  await page.getByRole('dialog').getByRole('button', { name: 'Add an exercise' }).click();
  await page.getByRole('searchbox').fill(name);
  await page.getByRole('dialog').last().getByRole('button', { name: new RegExp(`^${name}`) }).first().click();
  await expect(page.locator('.title-row h1')).toHaveText(name);
}

test('la pile pour les poulies, le râtelier pour les haltères, le cadran pour les machines, un chariot pour la presse', async ({ page }) => {
  test.setTimeout(90_000);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();

  await expect(page.locator('.title-row h1')).toHaveText('Incline dumbbell press');
  await expect(page.locator('.rack .dumbbell.cur')).toHaveText('38');
  await expect(page.locator('.stack-wheel, .dial')).toHaveCount(0);
  await slide(page, '.rack');
  await expect(kg(page)).toHaveAttribute('aria-valuenow', '40');
  await kg(page).press('ArrowDown');
  await expect(kg(page)).toHaveAttribute('aria-valuenow', '38');
  await noViolation(page, 'haltères');

  // ailleurs qu'à Basic-Fit, le même râtelier monte à 60 kg
  await page.getByRole('button', { name: 'Gym: Basic-Fit. Change' }).click();
  await page.getByRole('menuitemradio', { name: /On Air/ }).click();
  await expect(page.locator('.rack .dumbbell.cur')).toBeVisible();
  await expect(kg(page)).toHaveAttribute('aria-valuemax', '60');
  await kg(page).press('ArrowUp');
  await expect(kg(page)).toHaveAttribute('aria-valuenow', '40');
  await page.getByRole('button', { name: 'Gym: On Air. Change' }).click();
  await page.getByRole('menuitemradio', { name: /Basic-Fit/ }).click();
  await expect(page.locator('.rack .dumbbell.cur')).toBeVisible();

  await page.locator('.progress button').nth(1).click();
  await expect(page.locator('.title-row h1')).toHaveText('Lat pulldown');
  await expect(page.locator('.stack-wheel')).toBeVisible();
  await expect(page.locator('.rack, .dial')).toHaveCount(0);

  await add(page, 'Leg extension');
  await expect(page.locator('.dial .cran.cur')).toHaveText('73');
  await expect(page.locator('.stack-wheel, .rack')).toHaveCount(0);
  await slide(page, '.dial');
  await expect(kg(page)).toHaveAttribute('aria-valuenow', '79');
  await noViolation(page, 'machine');
  await page.getByRole('button', { name: /^Log \d+ × 79/ }).click();
  await expect(page.locator('.set-chip.done')).toContainText('79');

  await add(page, 'Leg press');
  await expect(page.locator('.bar-loader.sled')).toBeAttached();
  await noViolation(page, 'presse');
});
