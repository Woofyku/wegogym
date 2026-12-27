import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, watchNetwork } from './helpers';

test.use({ reducedMotion: 'reduce' });

/** Chaque badge de l'écran est vraiment dessiné. */
async function badgesDrawn(page: Page, least: number): Promise<void> {
  const badges = page.locator('img.rank-badge');
  expect(await badges.count()).toBeGreaterThanOrEqual(least);
  for (const b of await badges.all()) await expect.poll(() => b.evaluate((i: HTMLImageElement) => i.complete && i.naturalWidth > 0)).toBe(true);
}

/** Lit le QR code affiché, sans le cadre arrondi autour de sa marge blanche. */
async function scanQr(page: Page): Promise<string> {
  const box = (await page.locator('.qr').boundingBox())!;
  const png = (await page.screenshot({ clip: { x: box.x + 10, y: box.y + 10, width: box.width - 20, height: box.height - 20 } })).toString('base64');
  const { luma, w, h } = await page.evaluate(async (src) => {
    const i = new Image();
    i.src = `data:image/png;base64,${src}`;
    await i.decode();
    const c = document.createElement('canvas');
    [c.width, c.height] = [i.width, i.height];
    const g = c.getContext('2d')!;
    g.drawImage(i, 0, 0);
    const d = g.getImageData(0, 0, i.width, i.height).data;
    return { luma: Array.from({ length: i.width * i.height }, (_, k) => d[k * 4]!), w: i.width, h: i.height };
  }, png);
  const lib = await import('@zxing/library');
  const { BinaryBitmap, DecodeHintType, HybridBinarizer, QRCodeReader, RGBLuminanceSource } = 'default' in lib ? lib.default : lib;
  return new QRCodeReader().decode(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(Uint8ClampedArray.from(luma), w, h))), new Map([[DecodeHintType.PURE_BARCODE, true]])).getText();
}

for (const theme of ['Light', 'Night']) {
  test(`du grade au classement entre deux téléphones (${theme})`, async ({ page, browser }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');

    // 1. mon grade, à partir des carnets et de mon poids
    await page.goto('/#/');
    await page.getByRole('link', { name: 'Find out my grades' }).click();
    await page.getByRole('button', { name: 'Men', exact: true }).click();
    await page.getByLabel('Body weight in kilograms').fill('78');
    await noViolation(page, 'choix du barème');
    await page.getByRole('button', { name: 'See my grades' }).click();
    const mine = page.locator('.rank-hero');
    await expect(mine).toContainText(/Bronze|Silver|Gold|Platinum|Diamond/);
    await badgesDrawn(page, 8); // les six paliers, au moins deux muscles
    await noViolation(page, 'mon grade');
    const muscle = (await mine.getAttribute('aria-label'))!;
    const grade = (await mine.locator('b').textContent())!;

    // 2. une séance faite à trois
    await page.goto('/#/history');
    await page.locator('a[href^="#/history/"]').first().click();
    await page.getByRole('button', { name: 'With someone' }).click();
    for (const [name, kg] of [['Léo', '4200'], ['Sam', '3650']] as const) {
      await page.getByLabel('First name').fill(name);
      await page.getByRole('button', { name: 'Add', exact: true }).click();
      await page.getByLabel(`Total lifted by ${name}, in kilograms`).fill(kg);
    }
    await noViolation(page, 'qui était là');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Together' })).toContainText('Total lifted');
    await noViolation(page, 'séance à plusieurs');

    // 3. le lien : le QR code affiché se lit vraiment
    await page.getByRole('button', { name: 'Share' }).click();
    await page.getByLabel('How your friends see you').fill('Wolf');
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('img', { name: 'QR code of your link' })).toBeVisible();
    await noViolation(page, 'partage');
    const url = await scanQr(page);
    expect(url).toMatch(/^http:\/\/127\.0\.0\.1:\d+\/#\/friend\/[\w-]+$/);

    // 4. le téléphone neuf de l'ami : ma carte, et aucune de mes données
    const other = await browser.newContext({ viewport: { width: 360, height: 640 }, reducedMotion: 'reduce' });
    const friend = await other.newPage();
    const net2 = watchNetwork(friend);
    await friend.goto(url);
    await expect(friend.getByRole('heading', { name: 'Wolf' })).toBeVisible();
    await expect(friend.getByRole('img', { name: `${muscle} ${grade}` })).toBeVisible();
    await expect(friend.getByRole('region', { name: 'Workout' })).toContainText('with Léo and Sam');
    await badgesDrawn(friend, 1);
    await noViolation(friend, 'carte reçue');
    await friend.getByRole('button', { name: 'Add to my friends' }).click();
    await expect(friend.getByRole('list', { name: 'Ranking' }).getByRole('listitem').first()).toContainText(`Wolf${grade}`);
    await noViolation(friend, 'classement');
    await friend.getByRole('button', { name: /Wolf/ }).click();
    await expect(friend.getByRole('dialog', { name: 'Wolf' })).toContainText(`${muscle}${grade}`);
    await noViolation(friend, 'face à face');
    await friend.goto('/#/history');
    await expect(friend.locator('a[href^="#/history/"]')).toHaveCount(0);
    await friend.reload();
    await friend.goto('/#/friends');
    await expect(friend.getByRole('button', { name: /Wolf/ })).toBeVisible();
    await other.close();

    expect([...net.errors, ...net2.errors]).toEqual([]);
    expect([...net.external, ...net2.external]).toEqual([]);
  });
}
