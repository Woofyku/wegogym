import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

/** Toute requête vers un autre domaine que l'appli est une faute : les données restent sur le téléphone. */
export function watchNetwork(page: Page) {
  const external: string[] = [];
  const errors: string[] = [];
  page.on('request', (r) => {
    const u = new URL(r.url());
    if (!['127.0.0.1', 'localhost'].includes(u.hostname) && !['data:', 'blob:'].includes(u.protocol)) external.push(r.url());
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  return { external, errors };
}

/** Les carnets sont embarqués : ils sont importés tout seuls au premier lancement. */
export async function importNotebooks(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Last workout')).toBeVisible();
}

/** Une vraie photo de téléphone : 1600 × 1200 rangée couchée, à tourner d'un quart de tour, avec un lieu caché dans le fichier. */
export async function phonePhoto(page: Page): Promise<Buffer> {
  const b64 = await page.evaluate(() => {
    const c = document.createElement('canvas');
    [c.width, c.height] = [1600, 1200];
    const g = c.getContext('2d')!;
    g.fillStyle = '#c33';
    g.fillRect(0, 0, 800, 1200); // moitié gauche rouge : en haut une fois la photo redressée
    g.fillStyle = '#3a5';
    g.fillRect(800, 0, 800, 1200);
    return c.toDataURL('image/jpeg', 0.9).split(',')[1]!;
  });
  const jpeg = Buffer.from(b64, 'base64');
  const tiff = Buffer.from('4d4d002a00000008' + '0001' + '011200030000000100060000' + '00000000', 'hex'); // orientation = 6
  const exif = Buffer.concat([Buffer.from('Exif\0\0', 'latin1'), tiff, Buffer.from('SECRET-PLACE', 'latin1')]);
  const size = Buffer.alloc(2);
  size.writeUInt16BE(exif.length + 2);
  return Buffer.concat([jpeg.subarray(0, 2), Buffer.from([0xff, 0xe1]), size, exif, jpeg.subarray(2)]);
}

/** Aucune violation sérieuse (contrastes, noms, rôles…) sur ce qui est affiché. */
export async function noViolation(page: Page, where: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
  expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`), where).toEqual([]);
}

/** Tape reps et poids de la série en cours, dans la langue de l'appli. */
export async function typeSet(page: Page, reps: string, kg?: string, kgLabel = 'Weight in kilograms') {
  if ((await page.getByRole('textbox', { name: 'Reps', exact: true }).count()) === 0) await page.getByRole('spinbutton', { name: 'Reps', exact: true }).click();
  await page.getByRole('textbox', { name: 'Reps', exact: true }).fill(reps);
  if (kg !== undefined) await page.getByRole('textbox', { name: kgLabel, exact: true }).fill(kg);
}

/** Une série notée, telle qu'elle se lit en haut du plan de travail. */
export const setChip = (page: Page, name: string) => page.locator('.set-chips').getByRole('button', { name, exact: true });
