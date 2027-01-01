import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, typeSet, watchNetwork } from './helpers';

const dress = async (page: Page, ...names: string[]) => {
  await page.goto('/#/outfit');
  await expect(page.locator('.mannequin.ready')).toBeVisible({ timeout: 20_000 });
  for (const n of names) await page.getByRole('button', { name: n, exact: true }).first().click();
};

test.describe('mon personnage', () => {
  test.use({ reducedMotion: 'reduce' });
  test('habillé, il se voit tout de suite ; les vignettes suivent, et restent après rechargement', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await dress(page);
    const before = await page.locator('.mannequin').screenshot();
    await dress(page, 'Zebra', 'T-shirt', 'Joggers', 'Trainers', 'Cap', 'Lifting belt');
    await expect.poll(async () => (await page.locator('.mannequin').screenshot()).equals(before)).toBe(false);
    await noViolation(page, 'mon personnage');

    await page.goto('/#/exercises');
    const thumb = page.locator('.screen img').first();
    await expect(thumb).toHaveAttribute('src', /^blob:/, { timeout: 30_000 });
    expect(await thumb.evaluate((i: HTMLImageElement) => i.decode().then(() => [i.naturalWidth, i.naturalHeight]))).toEqual([480, 480]);
    const names = () => page.evaluate(async () => (await (await caches.open('outfit-v2')).keys()).map((r) => new URL(r.url).pathname));
    await expect.poll(async () => (await names()).length).toBeGreaterThan(0);
    await page.reload();
    await expect(thumb).toHaveAttribute('src', /^blob:/, { timeout: 5000 }); // déjà faite : pas reprise en photo

    // les têtes qui ont leur propre modèle : l'otarie, le pied-de-biche, le poulet
    for (const head of ['Sea lion', 'Crowbar', 'Chicken']) {
      await dress(page);
      const last = await page.locator('.mannequin').screenshot();
      const model = page.waitForResponse(/(sealion|crowbar|chicken)-mask\.bin$/);
      await dress(page, head);
      expect((await model).status()).toBe(200);
      await expect.poll(async () => (await page.locator('.mannequin').screenshot()).equals(last)).toBe(false);
    }

    // une autre tenue jette les images d'avant ; tout enlever ramène les vignettes d'origine
    await dress(page, 'Unicorn');
    await page.goto('/#/exercises');
    await expect(thumb).toHaveAttribute('src', /^blob:/, { timeout: 30_000 });
    await expect.poll(async () => (await names()).every((n) => n.includes('/unicorn_'))).toBe(true);
    await dress(page, 'Start over');
    await page.goto('/#/exercises');
    await expect(thumb).toHaveAttribute('src', /exercises\/.+\.webp$/);
    expect(net.external).toEqual([]);
    expect(net.errors).toEqual([]);
  });

  test('le bouton posé sur un exo en 3D ouvre l’éditeur', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/exercises/lib-bench-press');
    await page.locator('.studio').getByRole('link', { name: 'My character' }).click({ timeout: 20_000 });
    await expect(page.getByRole('heading', { name: 'My character' })).toBeVisible();
  });
});

test.describe('corps de la semaine, équilibre, séance oubliée, année', () => {
  test.use({ reducedMotion: 'reduce' });
  test('une séance oubliée hier : récap comparé, muscles colorés, jour coloré', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.goto('/#/playlists');
    const menu = page.getByRole('button', { name: /^Actions for/ }).first();
    const list = (await menu.getAttribute('aria-label'))!.replace('Actions for ', '');
    await menu.click();
    await page.getByRole('dialog').getByRole('button', { name: 'Green' }).click();

    await page.goto('/#/history');
    await page.getByRole('button', { name: 'Add a past workout' }).click();
    const sheet = page.getByRole('dialog');
    const today = await sheet.getByLabel('Date').getAttribute('max');
    await noViolation(page, 'séance oubliée');
    await sheet.getByLabel('Date').fill(today!);
    await sheet.getByRole('button', { name: list }).click();
    await expect(page.getByRole('button', { name: 'Finish', exact: true })).toBeVisible();
    await typeSet(page, '10', '40');
    await page.getByRole('button', { name: 'Log 10 × 40' }).click();
    await expect(page.getByRole('button', { name: 'Add 15 seconds' })).toHaveCount(0); // pas de repos à chronométrer
    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('dialog').getByRole('button', { name: /finish/i }).first().click();
    await expect(page.getByRole('button', { name: 'Delete workout' })).toBeVisible();
    await noViolation(page, 'fin de séance');

    await page.goto(`/#/year/${today!.slice(0, 4)}`);
    await expect(page.locator('.yd.gym.c-green')).toHaveCount(1);
    await noViolation(page, 'année en couleurs');

    await page.goto('/#/');
    await expect(page.getByText('Last workout')).toBeVisible();
    await noViolation(page, 'accueil');
    await page.goto('/#/week');
    await page.getByRole('region', { name: 'Muscles this week' }).scrollIntoViewIfNeeded();
    await expect(page.locator('.body-map.ready')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.body-map')).toHaveAttribute('aria-label', /1 session/);
    await noViolation(page, 'semaine');
    expect(net.external).toEqual([]);
    expect(net.errors).toEqual([]);
  });
});

for (const [theme, top] of [['Light', '#cdc2ac'], ['Night', '#171717']] as const) test(`aucun écran ne finit sous la barre du bas, et le haut du téléphone suit la scène de l’accueil et de la fiche d’un exo, ${theme}`, async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  await importNotebooks(page);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: theme, exact: true }).click();
  await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');
  const screens = ['', 'playlists', 'exercises', 'exercises/lib-bench-press', 'history', 'month', 'muscles', 'week', 'year', 'runs', 'home', 'outfit', 'body', 'meals', 'start', 'settings', 'import', 'rank', 'friends', 'friend/casse', 'profile', 'profile/edit'];
  for (const s of screens) {
    await page.goto(`/#/${s}`);
    await expect(page.locator('.screen, .session').first()).toBeVisible();
    await page.waitForTimeout(150);
    const hidden = await page.evaluate(() => {
      window.scrollTo(0, 1e6);
      const end = document.querySelector('.nav-inner')?.getBoundingClientRect().top ?? innerHeight;
      return [...document.querySelectorAll('.screen button, .screen a, .screen input, .screen p, .screen .card')]
        .filter((e) => !e.closest('.sticky-cta') && e.getBoundingClientRect().height > 1 && e.getBoundingClientRect().bottom > end + 0.5)
        .map((e) => e.textContent!.slice(0, 40));
    });
    expect(hidden, `bas de #/${s}`).toEqual([]);
    expect(await page.locator('meta[name="theme-color"]').getAttribute('content'), `haut de #/${s}`).toBe(top);
  }
});
