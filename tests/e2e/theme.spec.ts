import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, phonePhoto, watchNetwork } from './helpers';

test.use({ reducedMotion: 'reduce' });

const color = (page: Page, name: string) => page.evaluate((n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim(), name);

/** Part des pixels de la vignette où le vert, ou l’orange vif, domine nettement. */
const hues = (page: Page) => page.locator('.screen img').first().evaluate(async (i: HTMLImageElement) => {
  await i.decode();
  const c = document.createElement('canvas');
  c.width = c.height = 240;
  const g = c.getContext('2d')!;
  g.drawImage(i, 0, 0, 240, 240);
  const { data } = g.getImageData(0, 0, 240, 240);
  let [green, orange] = [0, 0];
  for (let k = 0; k < data.length; k += 4) {
    const [r, v, b, a] = data.slice(k, k + 4) as unknown as [number, number, number, number];
    if (a < 200) continue;
    if (v > r + 40 && v > b + 25) green++;
    if (r > 150 && r > v + 55 && v > b + 15 && r > b + 90) orange++;
  }
  return { green, orange };
});

test('un autre accent change toute l’appli, jusqu’aux muscles des vignettes, et reste après rechargement', async ({ page }) => {
  const net = watchNetwork(page);
  await importNotebooks(page);
  await page.goto('/#/exercises');
  await expect(page.locator('.screen img').first()).toHaveAttribute('src', /\.webp$/);
  const before = await hues(page);
  expect(before.orange).toBeGreaterThan(20);
  expect(before.green).toBe(0);

  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Green', exact: true }).click();
  await expect.poll(() => color(page, '--now')).toBe('#4e9a52');
  await page.goto('/#/exercises');
  await expect(page.locator('.screen img').first()).toHaveAttribute('src', /^blob:/, { timeout: 60_000 });
  const after = await hues(page);
  expect(after.green).toBeGreaterThan(20);
  expect(after.orange).toBeLessThan(before.orange / 2);

  // relu avant le premier affichage, barre du téléphone comprise
  await page.goto('/#/');
  await page.reload({ waitUntil: 'commit' });
  await expect.poll(() => color(page, '--now')).toBe('#4e9a52');
  // le haut de l'accueil reste crème foncé, quel que soit l'accent
  await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#cdc2ac');
  await expect(page.locator('.top.hero')).toHaveCSS('background-color', 'rgb(205, 194, 172)');

  // retour à l'orange : les vignettes livrées avec l'appli reviennent
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Orange', exact: true }).click();
  await expect.poll(() => color(page, '--now')).toBe('#d9541e');
  await page.goto('/#/exercises');
  await expect(page.locator('.screen img').first()).toHaveAttribute('src', /\.webp$/);
  expect(net.errors).toEqual([]);
  expect(net.external).toEqual([]);
});

for (const [theme, name] of [['Night', 'Pink'], ['Light', 'Ochre'], ['Light', 'My color']] as const) {
  test(`lisible partout : ${name}, ${theme}`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 740 });
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    await page.getByRole('button', { name, exact: true }).click();
    if (name === 'My color') {
      // au doigt, sur la glissière : la couleur suit
      const box = (await page.getByRole('slider', { name }).boundingBox())!;
      await page.mouse.click(box.x + box.width * 0.28, box.y + box.height / 2);
      await expect.poll(() => page.evaluate(() => document.documentElement.dataset.palette)).toMatch(/^hue-(8|9|10|11)\d$/);
    }
    await expect(page.getByRole('button', { name, exact: true })).toHaveAttribute('aria-pressed', 'true');
    for (const s of ['settings', '', 'rank', 'playlists', 'history', 'year', 'friends', 'meals', 'exercises/lib-bench-press']) {
      await page.goto(`/#/${s}`);
      await expect(page.locator('.screen').first()).toBeVisible();
      await noViolation(page, `${name} #/${s}`);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), s).toBeLessThanOrEqual(0);
    }
  });
}

test('la photo du profil est dans le classement entre amis', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/friends');
  await expect(page.locator('.standings .me .avatar svg')).toBeVisible();
  await page.locator('.standings .me a').click();
  await page.getByRole('link', { name: 'Fill in my profile' }).click();
  await page.getByLabel('Nickname').fill('Woofy');
  await page.getByRole('button', { name: 'Profile picture' }).click();
  await page.getByLabel('Gallery').setInputFiles({ name: 'IMG.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });
  await page.getByRole('button', { name: 'Use this photo' }).click();
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Woofy' })).toBeVisible();
  await page.goto('/#/friends');
  const photo = page.locator('.standings .me .avatar img');
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((i: HTMLImageElement) => i.decode().then(() => i.naturalWidth))).toBe(480);
  await noViolation(page, 'classement avec photo');
});

test('la nuit, la barre du bas flotte et son bouton rond démarre ou reprend la séance', async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 727 });
  await importNotebooks(page);
  const go = page.getByRole('navigation').getByRole('link', { name: 'Start workout' });
  await expect(go).toBeHidden(); // le jour garde ses quatre onglets
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await page.goto('/#/playlists');
  await expect(go).toBeVisible();
  // des icônes seules, mais chaque onglet garde son nom, et tout est assez grand pour le pouce
  for (const name of ['Home', 'Playlists', 'Exercises', 'History', 'Start workout']) {
    const at = (await page.getByRole('navigation').getByRole('link', { name, exact: true }).boundingBox())!;
    expect(Math.min(at.width, at.height), name).toBeGreaterThanOrEqual(48);
  }
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page.locator('.title-row h1')).toHaveText('Incline dumbbell press');
  await page.goto('/#/history');
  await go.click();
  await expect(page.locator('.title-row h1')).toHaveText('Incline dumbbell press');
  await noViolation(page, 'séance de nuit');
});
