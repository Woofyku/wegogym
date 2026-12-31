import { expect, test } from '@playwright/test';
import { PULL, PUSH, SUMMARY, page as lyftaPage } from '../helpers/lyfta';
import { noViolation } from './helpers';

test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' });

test('Lyfta par la clé : les séances arrivent dans l’historique, dans la vraie appli et sa CSP', async ({ page }) => {
  const asked: { what: string; auth: string | undefined }[] = [];
  // le relais est testé avec son vrai serveur dans tests/integration ; ici, Lyfta ne doit pas être appelé
  await page.route('http://127.0.0.1:8788/v1/lyfta', async (route) => {
    const cors = { 'Access-Control-Allow-Origin': 'http://127.0.0.1:4174', 'Access-Control-Allow-Headers': 'Authorization, Content-Type' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
    const { what } = route.request().postDataJSON() as { what: string };
    asked.push({ what, auth: route.request().headers().authorization });
    await route.fulfill({ headers: cors, json: what === 'workouts' ? lyftaPage([PUSH, PULL]) : what === 'summary' ? SUMMARY : { status: true, weight_unit: 'kg' } });
  });
  await page.goto('http://127.0.0.1:4174/#/settings');
  await page.getByRole('link', { name: 'Import from Lyfta' }).click();
  await noViolation(page, 'Lyfta, sans clé');
  await page.getByLabel('Lyfta key').fill('lyfta_test-key.123');
  await page.getByRole('button', { name: 'Connect' }).click();
  await expect(page.getByRole('region', { name: 'Import summary' })).toContainText('New workouts2');
  await noViolation(page, 'Lyfta, à importer');
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(360);
  await page.getByRole('button', { name: 'Import 2 workouts' }).click();
  await expect(page.getByText('2 workouts imported')).toBeVisible();
  await page.getByRole('link', { name: /Push day/ }).first().click();
  await expect(page.locator('.stat3').first()).toContainText('66');
  await expect(page.getByRole('link', { name: 'Bench press' }).last()).toBeVisible();
  expect(asked.map((a) => a.what)).toEqual(['workouts', 'summary', 'unit']);
  expect(asked.every((a) => a.auth === 'Bearer lyfta_test-key.123')).toBe(true);
});
