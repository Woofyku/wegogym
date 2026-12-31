import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, watchNetwork } from './helpers';

/** Mes grades, avec un barème et un poids. */
async function openGrade(page: Page) {
  await importNotebooks(page);
  await page.goto('/#/rank');
  await page.getByRole('button', { name: 'Men', exact: true }).click();
  await page.getByLabel('Body weight in kilograms').fill('78');
  await page.getByRole('button', { name: 'See my grades' }).click();
  const badge = page.locator('.rank-hero').getByRole('slider', { name: 'Turn the badge' });
  await expect(badge).toBeVisible({ timeout: 20_000 });
  return badge;
}

/** Un doigt qui glisse, avec de vrais événements tactiles ; il s'arrête avant de se lever si `rest`. */
async function swipe(page: Page, from: { x: number; y: number }, dx: number, dy: number, rest: boolean) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x + (dx * i) / 10, y: from.y + (dy * i) / 10 }] });
    await page.waitForTimeout(16);
  }
  if (rest) await page.waitForTimeout(700);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
  await cdp.detach();
}

test.describe('badge à faire tourner', () => {
  test('sans fin au doigt, avec de l’élan, et au clavier ; glisser vers le haut fait défiler la page', async ({ page }) => {
    test.setTimeout(120_000); // la 3D est dessinée sans carte graphique ici
    const net = watchNetwork(page);
    const badge = await openGrade(page);
    const angle = async () => Number(await badge.getAttribute('aria-valuenow'));
    // le tour d'arrivée finit de face
    await expect.poll(angle, { timeout: 15_000 }).toBeGreaterThan(0);
    await expect.poll(angle, { timeout: 15_000 }).toBe(0);
    await badge.scrollIntoViewIfNeeded();
    const box = (await badge.boundingBox())!;
    const left = { x: box.x + 20, y: box.y + box.height / 2 };
    const front = await badge.screenshot();

    // chaque passage ajoute le même angle, bien après un tour complet
    const across = box.width - 40;
    const each = (across / box.width) * 180;
    for (let k = 1; k <= 6; k++) {
      const before = await angle();
      await swipe(page, left, across, 0, true);
      const moved = ((await angle()) - before + 360) % 360;
      expect(Math.abs(moved - each), `passage ${k}`).toBeLessThan(25);
      if (k === 1) expect((await badge.screenshot()).equals(front)).toBe(false);
    }

    // lancé, il continue seul puis s'arrête
    await swipe(page, { x: left.x + across, y: left.y }, -across, 0, false);
    const thrown = await angle();
    await expect.poll(angle).not.toBe(thrown);
    await expect.poll(async () => { const a = await angle(); await page.waitForTimeout(300); return (await angle()) === a; }, { timeout: 20_000 }).toBe(true);

    await badge.focus();
    const at = await angle();
    await page.keyboard.press('ArrowRight');
    await expect.poll(async () => Math.abs(((await angle()) - at + 360) % 360 - 15)).toBeLessThanOrEqual(1); // deux angles arrondis

    const still = await angle();
    await swipe(page, { x: box.x + box.width / 2, y: box.y + box.height - 20 }, 0, -160, true);
    await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(50);
    expect(Math.abs((await angle()) - still)).toBeLessThan(10);
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('un ancien badge gardé par le téléphone n’est jamais ressorti, et s’efface', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    const old = ['chest', 'back', 'shoulders', 'arms', 'legs'].map((m) => `/badges/${m}.bin`);
    await page.evaluate(async (names) => {
      const cache = await caches.open('images-v1');
      for (const n of names) await cache.put(n, new Response('ancien badge'));
      await cache.put('/exercises/studio/garde.webp', new Response('autre image'));
    }, old);
    await openGrade(page);
    await expect(page.locator('.spin-badge.ready')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => page.evaluate(async () => (await (await caches.open('images-v1')).keys()).map((r) => new URL(r.url)).filter((u) => !u.search).map((u) => u.pathname))).toEqual(['/exercises/studio/garde.webp']);
  });

  test('les trois badges d’un palier, puis tout marche encore hors ligne', async ({ page, context }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    const net = watchNetwork(page);
    await openGrade(page);
    const sheet = page.getByRole('dialog', { name: 'Silver' });
    const turning = sheet.getByRole('slider', { name: 'Turn the badge' });
    const seen = new Set<string>();
    await page.getByRole('button', { name: 'Silver', exact: true }).click();
    for (const name of ['Silver III', 'Silver II', 'Silver I']) {
      await sheet.getByRole('button', { name, exact: true }).click();
      await expect(turning).toHaveAttribute('aria-valuetext', name);
      await page.waitForTimeout(200);
      seen.add((await turning.screenshot()).toString('base64'));
    }
    expect(seen.size).toBe(3);
    await noViolation(page, 'badges d’un palier');

    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    // un badge ouvert une fois est gardé
    await expect(page.locator('.spin-badge.ready')).toBeVisible({ timeout: 20_000 });
    await expect.poll(() => page.evaluate(async () => {
      for (const name of await caches.keys()) if ((await (await caches.open(name)).keys()).some((r) => r.url.includes('.bin?v='))) return true;
      return false;
    })).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.spin-badge.ready')).toBeVisible({ timeout: 20_000 });
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });
});
