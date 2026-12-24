/** Partage depuis une autre appli, import Strava, courses et calendrier, sur le vrai service worker. */
import { expect, test, type Page } from '@playwright/test';
import { gpx, HEAD_FR, stravaCsv } from '../helpers/strava';
import { makeZip } from '../helpers/zip';
import { importNotebooks, noViolation, phonePhoto, watchNetwork } from './helpers';

/** Ce que fait Android quand on choisit WE GO GYM dans le menu « Partager ». */
async function share(page: Page, files: { name: string; type: string; b64: string; age?: number }[]) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
  await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
  // Android envoie depuis l'extérieur de l'appli, dont la CSP interdit tout formulaire : on part d'un simple texte
  await page.goto('/models/LICENSE.txt');
  await page.evaluate((list) => {
    const form = document.createElement('form');
    Object.assign(form, { method: 'POST', enctype: 'multipart/form-data', action: '/share' });
    const input = document.createElement('input');
    Object.assign(input, { type: 'file', name: 'files', multiple: true });
    const dt = new DataTransfer();
    for (const f of list) dt.items.add(new File([Uint8Array.from(atob(f.b64), (c) => c.charCodeAt(0))], f.name, { type: f.type, lastModified: Date.now() - (f.age ?? 0) }));
    input.files = dt.files;
    form.append(input);
    document.body.append(form);
    form.submit();
  }, files);
}
const cached = (page: Page) => page.evaluate(() => caches.has('shared-files'));

test.describe('partager vers l’appli', () => {
  test.use({ reducedMotion: 'reduce' });
  test('le manifeste annonce le partage de photos et de fichiers Strava', async ({ page }) => {
    const m = await (await page.request.get('/manifest.webmanifest')).json();
    expect(m.share_target).toMatchObject({ action: './share', method: 'POST', enctype: 'multipart/form-data' });
    expect(m.share_target.params.files[0].accept).toEqual(expect.arrayContaining(['image/*', '.gpx', '.zip']));
  });

  test('deux photos partagées : deux fiches repas, l’une après l’autre, gardées au rechargement', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    const b64 = (await phonePhoto(page)).toString('base64');
    await share(page, [{ name: 'a.jpg', type: 'image/jpeg', b64 }, { name: 'b.jpg', type: 'image/jpeg', b64 }]);
    const sheet = page.getByRole('dialog', { name: 'New meal' });
    for (const name of ['Midi', 'Soir']) {
      await expect(sheet.getByAltText('Photo of the meal')).toBeVisible();
      await expect(sheet.getByLabel('Usual meal name (optional)')).toHaveValue('');
      await sheet.getByLabel('Usual meal name (optional)').fill(name);
      await sheet.getByRole('button', { name: 'Save' }).click();
      await expect(page.getByRole('button', { name: new RegExp(`meal, ${name}`) })).toBeVisible();
    }
    await expect(sheet).toHaveCount(0);
    expect(await cached(page)).toBe(false); // rien ne traîne après la réception
    await page.reload();
    await expect(page.getByRole('button', { name: /edit the .* meal/i })).toHaveCount(2);
    await expect(sheet).toHaveCount(0);
    expect(net.external).toEqual([]);
    expect(net.errors.filter((e) => !/404/.test(e))).toEqual([]); // l'icône que le navigateur cherche pour LICENSE.txt
  });

  test('un GPX partagé demande une validation avant d’ajouter la course', async ({ page }) => {
    await importNotebooks(page);
    await share(page, [{ name: 'course.gpx', type: 'application/gpx+xml', b64: Buffer.from(gpx(Array(12).fill(3), { hr: 150 })).toString('base64') }]);
    const sheet = page.getByRole('dialog', { name: 'Import from Strava' });
    await expect(sheet.getByText('New runs')).toBeVisible();
    await expect(page.getByText('No run yet.')).toBeVisible();
    await sheet.getByRole('button', { name: 'Import' }).click();
    await expect(sheet).toHaveCount(0); // la fiche se ferme une fois la course enregistrée
    const run = page.getByRole('button', { name: /course du matin/i });
    await expect(run).toBeVisible();
    await page.reload();
    await expect(run, 'gardée au rechargement').toBeVisible();
    await run.click();
    await expect(page.getByRole('region', { name: 'Time of each kilometre' })).toContainText('5:33');
  });
});

test.describe('courses et calendrier', () => {
  test.use({ reducedMotion: 'reduce' });
  test('archive Strava importée hors ligne, deux fois sans doublon ; écrans accessibles de jour et de nuit', async ({ page, context }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
    const list = Array.from({ length: 12 }, (_, i) => {
      const d = new Date(Date.now() - (i * 5 + 1) * 86_400_000);
      return { id: String(100 + i), date: `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}, 09:00:00`, name: `Footing ${i}`, type: 'Course à pied', metres: 5000 + i * 100, moving: 1500 + i * 40, avgHr: 150, up: 30, gear: 'Nike Pegasus', file: i < 3 ? `activities/${100 + i}.gpx` : undefined };
    });
    const zip = { name: 'export.zip', mimeType: 'application/zip', buffer: Buffer.from(makeZip({ 'activities.csv': stravaCsv(HEAD_FR, list), ...Object.fromEntries([0, 1, 2].map((i) => [`activities/${100 + i}.gpx`, gpx(Array(26).fill(3.3), { hr: 150 })])) })) };
    await context.setOffline(true);
    await page.goto('/#/runs');
    const sheet = page.getByRole('dialog', { name: 'Import from Strava' });
    await page.getByRole('button', { name: 'Import from Strava' }).click();
    await noViolation(page, 'import Strava');
    await sheet.getByLabel('Strava file').setInputFiles(zip);
    await expect(sheet.getByRole('status')).toContainText('12');
    await sheet.getByRole('button', { name: 'Import' }).click();
    await expect(sheet).toHaveCount(0);
    await page.getByRole('button', { name: 'Import from Strava' }).click();
    await sheet.getByLabel('Strava file').setInputFiles(zip);
    await expect(sheet.getByText('Already there')).toBeVisible();
    await expect(sheet.getByRole('button', { name: 'Import', exact: true })).toHaveCount(0);
    await page.keyboard.press('Escape');
    for (const theme of ['Night', 'Light']) {
      await page.goto('/#/settings');
      await page.getByRole('button', { name: theme, exact: true }).click();
      await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');
      await page.goto('/#/runs');
      await expect(page.getByRole('region', { name: 'Pace chart' })).toBeVisible();
      for (const name of ['Estimated times', 'Even pace', 'Shoes']) await expect(page.getByRole('region', { name })).toBeVisible();
      await expect(page.getByRole('button', { name: /nike pegasus.*66.6 \/ 700 km/i })).toBeVisible();
      await page.getByRole('tab', { name: 'At 150 bpm' }).click();
      await noViolation(page, `courses, ${theme}`);
      await page.getByRole('button', { name: /nike pegasus/i }).click();
      await noViolation(page, `paire de chaussures, ${theme}`);
      await page.keyboard.press('Escape');
      await page.getByRole('button', { name: /footing 0/i }).click();
      await noViolation(page, `fiche d’une course, ${theme}`);
      await page.goto('/#/year');
      await expect(page.getByText('weeks in a row')).toBeVisible();
      await noViolation(page, `calendrier, ${theme}`);
    }
    expect(net.external).toEqual([]);
  });
});
