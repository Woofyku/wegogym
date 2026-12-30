import { expect, test } from '@playwright/test';
import { noViolation, watchNetwork } from './helpers';
import { stuckBackup } from '../helpers/stuck';

test.use({ reducedMotion: 'reduce' });

for (const theme of ['Light', 'Night']) {
  test(`objectif de course, semaine légère, séance courte, échauffement, force (${theme})`, async ({ page }) => {
    const net = watchNetwork(page);
    await page.goto('/#/settings');
    const today = await page.evaluate(() => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; });
    await page.getByLabel('Backup file').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(stuckBackup(today)) });
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.getByText(/Restored \d+ workouts/)).toBeVisible();
    await page.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');

    await page.goto('/#/runs');
    await page.getByRole('button', { name: 'Set a race goal' }).click();
    await page.getByLabel('Time to beat').fill('50:00');
    await noViolation(page, 'choix de l’objectif');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Race goal' })).toContainText('to gain');
    await noViolation(page, 'objectif de course');

    await page.goto('/#/');
    const light = page.getByRole('region', { name: 'Light week' });
    await expect(light).toContainText('stuck at the same time');
    await noViolation(page, 'accueil, semaine légère proposée');
    await light.getByRole('button', { name: 'Plan it' }).click();
    await expect(light).toContainText('Same weights, half the sets');
    await expect(page.getByText('Light week planned')).toBeVisible();
    await page.reload();
    await expect(light.getByRole('button', { name: 'Cancel' })).toBeVisible();
    await expect(page.getByRole('link', { name: /10 km in 50:00/ })).toBeVisible();

    await page.getByRole('button', { name: 'Short workout' }).click();
    await page.getByRole('button', { name: '30 min' }).click();
    await noViolation(page, 'séance courte');
    await page.getByRole('dialog').getByRole('button', { name: /^Start/ }).click();
    await expect(page.getByText('Light week: 2 sets instead of 4')).toBeVisible();
    await page.getByRole('button', { name: 'Warm-up', exact: true }).click();
    await page.getByRole('button', { name: 'Log 10 reps' }).click();
    await expect(page.locator('.set-chips').getByRole('button', { name: 'Warm-up: 10' })).toBeVisible();
    await noViolation(page, 'séance avec échauffement');
    await page.reload();
    await expect(page.locator('.set-chips').getByRole('button', { name: 'Warm-up: 10' })).toBeVisible();

    for (const at of ['body', 'exercises/lib-bench-press']) {
      await page.goto(`/#/${at}`);
      await expect(page.getByRole('region', { name: 'Strength for your weight' })).toBeVisible();
      await noViolation(page, at);
    }
    // la courbe se lit au doigt et au clavier
    await page.getByRole('button', { name: 'See all' }).click();
    const curve = page.getByRole('dialog').getByRole('slider');
    const last = await curve.getAttribute('aria-valuemax');
    await expect(curve).toHaveAttribute('aria-valuenow', last!);
    await curve.click({ position: { x: 36, y: 60 } });
    await expect(curve).toHaveAttribute('aria-valuenow', '1');
    await curve.press('End');
    await expect(curve).toHaveAttribute('aria-valuenow', last!);
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });
}
