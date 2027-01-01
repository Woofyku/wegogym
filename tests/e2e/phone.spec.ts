import { expect, test } from '@playwright/test';
import { importNotebooks, noViolation, setChip, typeSet } from './helpers';

/** Un Android courant : 360 px de large, barres du téléphone déduites. */
test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' }); // la 3D ne change pas la mise en page

test('la séance tient dans l’écran, sans rien qui se chevauche', async ({ page }) => {
  test.setTimeout(90_000);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /BACK \/ TRICEPS/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page.locator('.board')).toBeVisible();
  const tabs = page.locator('.progress button');
  for (let i = 0; i < await tabs.count(); i++) {
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveClass(/(^| )cur$/);
    await page.getByRole('button', { name: 'Range of reps' }).click(); // ce qui prend le plus de place
    const m = await page.evaluate(() => {
      const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      return {
        name: document.querySelector('.title-row h1')!.textContent,
        width: document.documentElement.scrollWidth,
        log: box('.board > .cta').bottom,
        reps: box('.reps-wheel .big > :last-child').right,
        from: box('.reps-wheel .big > :first-child').left,
        keys: box('.reps-mode'),
        weight: box('.total-kg, .stack-wheel, .free-weight').left,
        buttons: Math.max(...[...document.querySelectorAll('.studio .over button')].map((b) => b.getBoundingClientRect().bottom)),
        board: box('.board').top,
        over: box('.board > .cta').top - Math.max(...[...document.querySelectorAll('.work .reps-mode, .work .tray, .work .rack, .work .stack-wheel')].map((e) => e.getBoundingClientRect().bottom)),
      };
    });
    expect(m.width, `${m.name} : largeur`).toBe(360);
    expect(m.log, `${m.name} : « Valider » sort de l'écran`).toBeLessThanOrEqual(727.5);
    expect(m.weight - m.reps, `${m.name} : les reps collent au poids`).toBeGreaterThanOrEqual(14);
    expect(Math.abs((m.from + m.reps) / 2 - (m.keys.left + m.keys.right) / 2), `${m.name} : les reps ne sont pas centrées`).toBeLessThanOrEqual(2);
    expect(m.over, `${m.name} : le bas des réglages passe sous « Valider »`).toBeGreaterThanOrEqual(-1);
    expect(m.buttons, `${m.name} : un bouton du haut est coupé`).toBeLessThanOrEqual(m.board);
  }
});

test('chercher un exo : la feuille se range au-dessus du clavier, les résultats se voient', async ({ page }) => {
  // le clavier d'Android recouvre la page et ne réduit que la vue : on rejoue ce qu'il annonce
  await page.addInitScript(() => {
    const view = Object.assign(new EventTarget(), { height: innerHeight, offsetTop: 0, scale: 1 });
    Object.defineProperty(window, 'visualViewport', { value: view });
    Object.assign(window, { keyboard: (px: number) => { view.height = innerHeight - px; view.dispatchEvent(new Event('resize')); } });
  });
  const keyboard = (px: number) => page.evaluate((n) => (window as unknown as { keyboard: (n: number) => void }).keyboard(n), px);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Add exercise' }).click();
  const field = page.getByRole('searchbox');
  await expect(page.getByRole('dialog').getByRole('button', { name: 'Chest', exact: true })).toBeInViewport({ ratio: 1 }); // les filtres d'abord, sans clavier
  await field.click();
  await keyboard(366);
  await field.fill('Trice');
  const sheet = page.getByRole('dialog');
  await expect(sheet.locator('.results .list-row').nth(2)).toBeInViewport({ ratio: 1 });
  expect((await sheet.boundingBox())!.y).toBeLessThanOrEqual(8);
  expect(await sheet.evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(361);
  expect(await sheet.locator('.results .list-row').nth(2).evaluate((e) => e.getBoundingClientRect().bottom)).toBeLessThanOrEqual(361);
  await noViolation(page, 'recherche au-dessus du clavier');
  if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/recherche.png` });
  await field.press('Enter');
  await expect(field).not.toBeFocused();
  await keyboard(0);
  expect(await sheet.evaluate((e) => e.getBoundingClientRect().bottom)).toBe(727);
});

test('warm-up : aucun poids proposé, haltères et poulie', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /PEKDO/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  for (const i of [0, 1]) {
    await page.locator('.progress button').nth(i).click();
    await expect(page.locator('.progress button').nth(i)).toHaveClass(/(^| )cur$/);
    await page.locator('.set-chip.warm').click();
    await expect(page.getByRole('spinbutton', { name: 'Weight in kilograms' })).toHaveAttribute('aria-valuetext', '–');
    await expect(page.getByRole('button', { name: 'Log 10 reps' })).toBeVisible();
    await noViolation(page, `warm-up ${i}`);
    if (process.env.SHOTS) await page.screenshot({ path: `${process.env.SHOTS}/warm-${i}.png` });
  }
});

test('ajouter un exo en pleine séance, puis corriger la séance une fois finie', async ({ page }) => {
  test.setTimeout(90_000);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /BACK \/ TRICEPS/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await page.getByRole('button', { name: 'Add an exercise', exact: true }).click();
  await page.getByRole('searchbox').fill('zottman');
  await page.getByRole('dialog').getByRole('button', { name: /^Zottman curl/ }).click();
  await expect(page.getByRole('heading', { name: 'Zottman curl' })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Exercise 2 of/ })).toBeVisible();
  await typeSet(page, '10', '12');
  await page.getByRole('button', { name: /^Log 10/ }).click();
  await expect(setChip(page, 'Set 1: 10 × 12')).toBeVisible();
  await page.getByRole('button', { name: 'Finish', exact: true }).click();
  await page.getByRole('button', { name: 'Finish workout' }).click();

  await page.getByRole('link', { name: 'Edit workout' }).click();
  await expect(page.locator('.board')).toBeVisible();
  await noViolation(page, 'corriger une séance');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await setChip(page, 'Set 1: 10 × 12').click();
  await typeSet(page, '10', '14');
  await page.getByRole('button', { name: /^Save 10/ }).click();
  await expect(setChip(page, 'Set 1: 10 × 14')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).first().click();
  await expect(page.locator('.done-sets')).toContainText('14');
  await page.reload();
  await expect(page.locator('.done-sets')).toContainText('14');
});

test('maintenir un trait de la barre et le glisser change l’ordre des exos, un toucher y va', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /BACK \/ TRICEPS/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  const bars = page.locator('.progress button');
  await expect(bars.first()).toBeVisible();
  const order = () => bars.evaluateAll((all) => all.map((b) => b.getAttribute('aria-label')!.replace(/^.*?: /, '')));
  const before = await order();
  const middle = async (i: number) => { const b = (await bars.nth(i).boundingBox())!; return [b.x + b.width / 2, b.y + b.height / 2] as const; };
  const [x, y] = await middle(0);
  const [x2] = await middle(2);
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.waitForTimeout(450);
  await page.mouse.move(x2 + 6, y, { steps: 6 });
  await expect(page.locator('.moving')).toHaveText(`3. ${before[0]}`);
  await page.mouse.up();
  const after = [before[1]!, before[2]!, before[0]!, ...before.slice(3)];
  await expect.poll(order).toEqual(after);
  await expect(page.locator('.moving')).toHaveCount(0);
  await expect(page.locator('.board h1')).toHaveText(before[0]!);
  await page.reload();
  await expect.poll(order).toEqual(after);
  await bars.nth(0).click();
  await expect(page.locator('.board h1')).toHaveText(after[0]!);
});

test('pendant la séance, la figure tient entre les boutons et le panneau', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /BACK \/ TRICEPS/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page.locator('.studio .room')).toBeAttached();
  const at = await page.evaluate(() => {
    const box = (s: string) => document.querySelector(s)!.getBoundingClientRect();
    return { top: box('.studio .room').top, bottom: box('.studio .room').bottom, buttons: box('.studio .over').bottom, board: box('.board').top };
  });
  expect(at.top).toBeGreaterThanOrEqual(at.buttons);
  expect(at.bottom).toBeLessThanOrEqual(at.board);
  expect(at.bottom - at.top).toBeGreaterThan(110);
});
