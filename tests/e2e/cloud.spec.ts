/** Google Drive simulé : aller-retour chez Google, envoi, réinstallation, restauration. Rien ne part pour de vrai. */
import { expect, test, type Page } from '@playwright/test';
import { answerDrive, fakeDrive, type FakeDrive } from '../helpers/drive';
import { stuckBackup } from '../helpers/stuck';
import { noViolation } from './helpers';

test.use({ reducedMotion: 'reduce' });

const CORS = { 'access-control-allow-origin': '*', 'access-control-expose-headers': 'location' };
async function google(page: Page, drive: FakeDrive) {
  const logins: URL[] = [];
  const other: string[] = [];
  page.on('request', (r) => { const h = new URL(r.url()).hostname; if (!['127.0.0.1', 'accounts.google.com', 'www.googleapis.com', ''].includes(h)) other.push(r.url()); });
  await page.route('https://accounts.google.com/**', (route) => {
    const u = new URL(route.request().url());
    logins.push(u);
    // comme le vrai : des champs en plus et des barres obliques non codées
    const back = `state=${u.searchParams.get('state')}&iss=https://accounts.google.com&access_token=ya29.abcdefghijkl&token_type=Bearer&expires_in=3599&scope=${u.searchParams.get('scope')}`;
    return route.fulfill({ status: 302, headers: { location: `${u.searchParams.get('redirect_uri')}#${back}` } });
  });
  await page.route('https://www.googleapis.com/**', async (route) => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': r.headers()['access-control-request-headers'] ?? '*', 'access-control-allow-methods': 'GET,POST,PUT,DELETE' } });
    const a = answerDrive(drive, { method: r.method(), url: r.url(), auth: r.headers().authorization ?? null, body: r.postData() });
    return route.fulfill({ status: a.status, headers: { ...CORS, ...a.headers }, ...(a.text !== undefined ? { body: a.text } : a.status === 204 ? {} : { json: a.json ?? {} }) });
  });
  return { logins, other };
}

for (const theme of ['Light', 'Night']) {
  test(`Drive : connexion, envoi, téléphone neuf, restauration (${theme})`, async ({ page, browser }) => {
    const drive = fakeDrive();
    const errors: string[] = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
    const { logins, other } = await google(page, drive);
    await page.goto('/#/settings');
    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(stuckBackup(today)) });
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.getByText(/Restored \d+ workouts/)).toBeVisible();
    await page.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await noViolation(page, 'Drive non branché');

    await page.getByRole('button', { name: 'Connect Google Drive' }).click();
    const card = page.getByRole('region', { name: 'Google Drive' });
    await expect(card).toContainText('athlete@example.com');
    await expect(card).toContainText('Last one');
    expect(page.url()).toMatch(/#\/settings$/);
    expect(logins[0]!.searchParams.get('redirect_uri')).toBe('http://127.0.0.1:4173/');
    expect(drive.files).toHaveLength(1);
    await noViolation(page, 'Drive branché');

    // téléphone neuf : même Drive, aucune donnée
    const context = await browser.newContext({ reducedMotion: 'reduce', baseURL: 'http://127.0.0.1:4173' });
    const fresh = await context.newPage();
    await google(fresh, drive);
    await fresh.goto('/#/settings');
    await fresh.getByRole('button', { name: 'Connect Google Drive' }).click();
    const ask = fresh.getByRole('dialog', { name: 'A backup is already in your Drive' });
    await expect(ask).toBeVisible();
    await noViolation(fresh, 'sauvegarde déjà présente');
    expect(drive.files).toHaveLength(1);
    await ask.getByRole('button', { name: 'Replace my data' }).click();
    await expect(fresh.getByText(/Restored \d+ workouts/)).toBeVisible();
    await expect(ask).toHaveCount(0);
    await fresh.goto('/#/');
    await expect(fresh.getByText('Upper').first()).toBeVisible();
    await context.close();
    expect(errors).toEqual([]);
    expect(other).toEqual([]);
  });
}
