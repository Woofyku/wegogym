import { expect, test } from '@playwright/test';
import { importNotebooks, noViolation, phonePhoto, watchNetwork } from './helpers';

test.use({ reducedMotion: 'reduce' });

test('profil : photo cadrée, enregistré, gardé hors ligne ; ni lieu caché ni requête vers l’extérieur', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 640 });
  const net = watchNetwork(page);
  await importNotebooks(page);
  await page.getByRole('link', { name: 'My profile' }).click();
  await noViolation(page, 'profil vide');
  await page.getByRole('link', { name: 'Fill in my profile' }).click();
  await page.getByLabel('Nickname').fill('Woofy');
  await page.getByLabel('Description').fill('Push, pull\nlegs');
  await page.getByLabel('Date of birth').fill('1998-03-14');
  await page.getByLabel('Height (cm)').fill('1,78');
  await page.getByLabel('Weight (kg)').fill('78.5');
  await page.getByRole('button', { name: 'Men', exact: true }).click();
  await noViolation(page, 'formulaire');

  // la photo de test, redressée, est rouge en haut et verte en bas
  await page.getByRole('button', { name: 'Profile picture' }).click();
  await page.getByLabel('Gallery').setInputFiles({ name: 'IMG.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });
  const frame = page.getByRole('group', { name: 'Move the photo' });
  await expect(frame.locator('img')).toHaveCSS('opacity', '1');
  await noViolation(page, 'cadrage');
  await page.getByLabel('Zoom').fill('3');
  const box = (await frame.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  // tirer vers le bas montre le haut de la photo
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x, y + 700, { steps: 4 });
  await page.mouse.up();
  await page.getByRole('button', { name: 'Use this photo' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('heading', { name: 'Woofy' })).toBeVisible();
  await expect(page.getByRole('link', { name: 'My grade' })).toBeVisible();
  await noViolation(page, 'profil rempli');

  const kept = () => page.locator('.profile-id .avatar img').evaluate(async (i: HTMLImageElement) => {
    // la page n'a pas le droit de relire une adresse blob: (CSP) : les octets viennent de la base
    const open = indexedDB.open('wegogym');
    const db = await new Promise<IDBDatabase>((ok) => { open.onsuccess = () => ok(open.result); });
    const all = db.transaction('media').objectStore('media').getAll();
    const media = await new Promise<{ data: Uint8Array }[]>((ok) => { all.onsuccess = () => ok(all.result); });
    db.close();
    const bytes = media[0]!.data;
    await i.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [i.naturalWidth, i.naturalHeight];
    const g = c.getContext('2d')!;
    g.drawImage(i, 0, 0);
    const at = (px: number, py: number) => [...g.getImageData(px, py, 1, 1).data.slice(0, 3)];
    return { photos: media.length, size: [i.naturalWidth, i.naturalHeight], top: at(240, 20), bottom: at(240, 460), bytes: bytes.length, place: new TextDecoder('latin1').decode(bytes).includes('SECRET') };
  });
  const p = await kept();
  expect(p).toMatchObject({ photos: 1, size: [480, 480] });
  for (const [r, g] of [p.top, p.bottom]) expect(r!).toBeGreaterThan(g! + 60); // rouge partout : bien le haut
  expect(p.bytes).toBeLessThan(150_000);
  expect(p.place).toBe(false);

  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByText(/^\d\d years$/)).toBeVisible();
  expect((await kept()).size).toEqual([480, 480]);
  await page.goto('/#/');
  await expect(page.getByRole('link', { name: 'My profile' }).locator('img')).toBeVisible();
  await context.setOffline(false);
  expect(net.external).toEqual([]);
  expect(net.errors).toEqual([]);
});

test('au doigt : pincer agrandit la photo sans zoomer la page', async ({ page, context }) => {
  await importNotebooks(page);
  await page.goto('/#/profile/edit');
  await page.getByRole('button', { name: 'Profile picture' }).click();
  await page.getByLabel('Gallery').setInputFiles({ name: 'IMG.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });
  const frame = page.getByRole('group', { name: 'Move the photo' });
  await expect(frame.locator('img')).toHaveCSS('opacity', '1');
  const box = (await frame.boundingBox())!;
  const [x, y] = [box.x + box.width / 2, box.y + box.height / 2];
  const cdp = await context.newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', gap: number) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y: y - gap, id: 1 }, { x, y: y + gap, id: 2 }] });
  await touch('touchStart', 30);
  for (const g of [40, 50, 60]) await touch('touchMove', g);
  await touch('touchEnd', 0);
  await expect.poll(async () => Number(await page.getByLabel('Zoom').inputValue())).toBeCloseTo(2, 1);
  expect(await page.evaluate(() => visualViewport!.scale)).toBe(1);
});

test('de nuit et en français, le profil reste lisible', async ({ page }) => {
  await importNotebooks(page);
  await page.goto('/#/settings');
  await page.getByRole('button', { name: 'Night', exact: true }).click();
  await page.getByRole('button', { name: 'Français' }).click();
  await page.getByRole('link', { name: 'Mon profil' }).click();
  await page.getByRole('link', { name: 'Remplir mon profil' }).click();
  await page.getByLabel('Pseudo').fill('Woofy');
  await page.getByRole('button', { name: 'Prendre du muscle' }).click();
  await noViolation(page, 'formulaire de nuit');
  await page.getByRole('button', { name: 'Enregistrer' }).click();
  await expect(page.getByRole('heading', { name: 'Woofy' })).toBeVisible();
  await noViolation(page, 'profil de nuit');
});
