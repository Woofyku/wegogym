import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, setChip, watchNetwork } from './helpers';

test.use({ viewport: { width: 360, height: 727 } });

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
/** Touche un muscle là où il est vraiment atteignable du doigt. */
async function touch(page: Page, zone: string) {
  const at = await page.evaluate((name) => {
    const e = document.querySelector<SVGPathElement>(`.hit.wide[aria-label="${name}"]`)!;
    const m = e.getScreenCTM()!.inverse();
    const r = e.getBoundingClientRect();
    for (let y = r.top + 2; y < r.bottom; y += 3) for (let x = r.left + 2; x < r.right; x += 3) {
      if (e.isPointInFill(new DOMPoint(x, y).matrixTransform(m)) && document.elementFromPoint(x, y)?.getAttribute('d') === e.getAttribute('d')) return [x, y] as const;
    }
    return null;
  }, zone);
  expect(at, `${zone} touchable`).not.toBeNull();
  await page.mouse.click(at![0], at![1]);
}

test('la vignette grandit jusqu’à la fiche, et le retour retrouve la liste filtrée au même endroit', async ({ page }) => {
  const net = watchNetwork(page);
  await importNotebooks(page);
  await page.goto('/#/exercises');
  await expect(page.locator('.ex-list li > a').first()).toBeVisible();
  await page.getByRole('button', { name: 'Legs', exact: true }).click();
  await page.evaluate(() => window.scrollTo(0, 400));
  await page.evaluate(() => {
    const seen: string[] = [];
    (window as unknown as { seen: string[] }).seen = seen;
    const watch = () => {
      for (const a of document.getAnimations()) {
        const p = (a.effect as KeyframeEffect | null)?.pseudoElement;
        if (p && !seen.includes(p)) seen.push(p);
      }
      requestAnimationFrame(watch);
    };
    watch();
  });
  const seen = () => page.evaluate(() => (window as unknown as { seen: string[] }).seen.splice(0));
  const tile = page.locator('.ex-list li > a').nth(5);
  const name = await tile.locator('b').innerText();
  await tile.scrollIntoViewIfNeeded();
  const at = await page.evaluate(() => scrollY);
  expect(at).toBeGreaterThan(200);
  await tile.click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(name);
  await expect.poll(seen).toContain('::view-transition-group(exo)');
  await page.goBack();
  await expect(page.getByRole('button', { name: 'Legs', exact: true })).toHaveAttribute('aria-pressed', 'true');
  await expect(tile).toContainText(name);
  await expect(tile).toBeInViewport();
  expect(await page.evaluate(() => scrollY)).toBe(at);
  await expect.poll(seen).toContain('::view-transition-group(exo)');
  expect(net.errors).toEqual([]);
});

test('pendant qu’un écran arrive, la page garde sa largeur et répond déjà au doigt', async ({ page }) => {
  await importNotebooks(page);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Animation.enable');
  await cdp.send('Animation.setPlaybackRate', { playbackRate: 0.05 });
  await page.evaluate(() => { location.hash = '#/playlists/pl-gym-pekdo'; });
  await expect(page.locator('html')).toHaveAttribute('data-move', 'on');
  const button = page.locator('[data-reorder] a, [data-reorder] button').first();
  await expect(button).toBeAttached();
  const during = await button.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { moving: document.getAnimations().length > 0, wide: document.documentElement.scrollWidth, hit: e.contains(document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)) };
  });
  expect(during).toEqual({ moving: true, wide: 360, hit: true });
});

test('une série validée se remplit, et les chiffres qui roulent redeviennent du texte', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /pekdo/i }).first().click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  const chip = setChip(page, 'Set 1');
  await expect(chip).toHaveCSS('background-size', '100% 0px');
  const reps = page.getByRole('spinbutton', { name: 'Reps' });
  const was = await reps.innerText();
  await reps.press('ArrowUp');
  await expect(reps).not.toHaveText(was);
  await expect(page.locator('.digits')).toHaveCount(0);
  await page.locator('.cta .primary').click();
  await expect(page.locator('.set-chip.done').first()).toHaveCSS('background-size', '100% 100%');
  await expect(page.locator('.digits')).toHaveCount(0);
});

test('mois en story : chaque page tient à l’écran, le doigt posé met en pause', async ({ page }) => {
  const net = watchNetwork(page);
  await importNotebooks(page);
  await page.goto('/#/month');
  await page.getByRole('link', { name: 'Play this month' }).click();
  const story = page.locator('.story');
  await expect(story).toBeVisible();
  const next = page.getByRole('button', { name: 'Next page' });
  // le doigt posé : la page reste, et le relâcher ne tourne pas la page
  const text = () => page.locator('.story .page').innerText();
  await page.waitForTimeout(1200);
  const before = await text();
  await page.mouse.move(300, 400);
  await page.mouse.down();
  await expect(story).toHaveClass(/held/);
  await page.waitForTimeout(400);
  await page.mouse.up();
  await expect(story).not.toHaveClass(/held/);
  expect(await text()).toBe(before);
  for (let i = 0; i < 12; i++) {
    await page.waitForTimeout(700);
    expect(await overflow(page), `page ${i + 1}`).toBeLessThanOrEqual(0);
    const out = await page.evaluate(() => [...document.querySelectorAll('.story .page > *')].filter((e) => { const r = e.getBoundingClientRect(); return r.top < 0 || r.bottom > innerHeight || r.right > innerWidth; }).map((e) => e.className));
    expect(out, `page ${i + 1}`).toEqual([]);
    await noViolation(page, `page ${i + 1} de la story`);
    if (!(await next.count())) break;
    await next.click();
  }
  await expect(page.getByRole('button', { name: 'Play again' })).toBeVisible();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page).toHaveURL(/#\/month\/\d{4}-\d{2}$/);
  expect(net.errors).toEqual([]);
  expect(net.external).toEqual([]);
});

test('la story avance seule', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/month');
  await page.getByRole('link', { name: 'Play this month' }).click();
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
  await expect(page.getByRole('button', { name: 'Previous page' })).toBeEnabled({ timeout: 9000 });
});

test('toucher des muscles : la séance se remplit et démarre', async ({ page }) => {
  const net = watchNetwork(page);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: 'Pick my muscles' }).click();
  await expect(page.locator('.flat-body')).toBeVisible();
  await page.waitForTimeout(400);
  for (const z of ['Quads', 'Hamstrings', 'Glutes', 'Back', 'Chest', 'Shoulders', 'Inner and outer thighs', 'Calves', 'Triceps', 'Biceps', 'Forearms', 'Core']) {
    await page.evaluate(() => window.scrollTo(0, 0));
    await touch(page, z);
    await expect(page.locator(`.hit.wide[aria-label="${z}"]`)).toHaveAttribute('aria-pressed', 'true');
    await touch(page, z);
    await expect(page.locator(`.hit.wide[aria-label="${z}"]`)).toHaveAttribute('aria-pressed', 'false');
  }
  await touch(page, 'Back');
  await touch(page, 'Triceps');
  await expect(page.getByRole('heading', { name: 'Back / Triceps' })).toBeVisible();
  expect(await overflow(page)).toBeLessThanOrEqual(0);
  await noViolation(page, 'muscles choisis');
  // la fiche d'un exo puis retour : le choix est toujours là
  await page.locator('.pick-list a').first().click();
  await expect(page.locator('.studio')).toBeVisible();
  await page.goBack();
  await expect(page.getByRole('heading', { name: 'Back / Triceps' })).toBeVisible();
  await page.getByRole('button', { name: /^Start/ }).click();
  await expect(page.getByRole('group', { name: 'Set 1', exact: true })).toBeVisible();
  await page.goto('/#/');
  await expect(page.getByRole('heading', { name: 'Back / Triceps' })).toBeVisible();
  expect(net.errors).toEqual([]);
  expect(net.external).toEqual([]);
});

test.describe('mouvements réduits', () => {
  test.use({ reducedMotion: 'reduce' });
  test('la story attend le doigt, les écrans changent d’un coup', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/month');
    await page.getByRole('link', { name: 'Play this month' }).click();
    await page.waitForTimeout(6000);
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await page.getByRole('button', { name: 'Next page' }).click();
    await expect(page.getByRole('button', { name: 'Previous page' })).toBeEnabled();
  });
});
