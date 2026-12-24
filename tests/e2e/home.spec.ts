import { expect, test } from '@playwright/test';
import { importNotebooks, noViolation, watchNetwork } from './helpers';

test.describe('sauvegarde envoyée, bilan, accueil à la main', () => {
  test('envoyée en .txt au menu de partage, puis restaurée depuis ce fichier', async ({ page }) => {
    const net = watchNetwork(page);
    // comme Chrome sur Android : le .json est refusé, le .txt accepté
    await page.addInitScript(() => {
      Object.assign(navigator, {
        canShare: (d: ShareData) => !!d.files?.every((f) => f.type === 'text/plain'),
        share: async (d: ShareData) => { (window as unknown as { sent: string[] }).sent = [d.files![0]!.name, await d.files![0]!.text()]; },
      });
    });
    await page.goto('/');
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: /send a backup/i }).click();
    await expect(page.getByText('Backup sent')).toBeVisible();
    const [name, text] = await page.evaluate(() => (window as unknown as { sent: [string, string] }).sent);
    expect(name).toMatch(/^wegogym-backup-\d{4}-\d{2}-\d{2}\.txt$/);
    await page.getByLabel('Backup file').setInputFiles({ name, mimeType: 'text/plain', buffer: Buffer.from(text) });
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.getByText(/Restored \d+ workouts/)).toBeVisible();
    expect(net.external).toEqual([]);
  });

  test('un appui long déplace un bloc de l’accueil, et l’ordre reste après rechargement', async ({ page }) => {
    await page.goto('/');
    await importNotebooks(page);
    await page.goto('/#/home');
    const rows = page.locator('.home-row');
    await expect(rows.first()).toContainText('First exercises');
    const from = (await rows.nth(3).boundingBox())!;
    const to = (await rows.nth(0).boundingBox())!;
    await page.mouse.move(from.x + 180, from.y + from.height / 2);
    await page.mouse.down();
    await expect(rows.nth(3)).toHaveClass(/held/);
    await page.mouse.move(from.x + 180, to.y + 4, { steps: 8 });
    await page.mouse.up();
    await expect(rows.first()).toContainText('Meals');
    await page.reload();
    await expect(rows.first()).toContainText('Meals');
    await expect(page.getByRole('checkbox', { name: 'Meals' })).toBeChecked(); // déplacer ne masque pas
    await page.getByRole('checkbox', { name: 'Running' }).click();
    await expect(page.getByRole('checkbox', { name: 'Running' })).not.toBeChecked();
    await page.goto('/');
    await expect(page.getByText('Last workout')).toBeVisible();
    await expect(page.getByRole('region', { name: 'Running' })).toHaveCount(0);
  });
});

test.describe('annuler une séance', () => {
  test.use({ reducedMotion: 'reduce' }); // le contraste se mesure une fois la feuille en place
  test('une séance commencée s’annule depuis l’accueil, et ne revient pas au rechargement', async ({ page }) => {
    const net = watchNetwork(page);
    await page.goto('/');
    await importNotebooks(page);
    await page.goto('/#/playlists');
    await page.getByRole('link', { name: /back \/ biceps/i }).first().click();
    await page.getByRole('button', { name: /start this workout/i }).click();
    await page.getByRole('button', { name: 'Back to home' }).click(); // revient à la playlist, d'où on est parti
    await expect(page.getByRole('button', { name: 'Resume current workout' })).toBeVisible();
    await page.getByRole('button', { name: 'Cancel workout' }).click();
    await page.getByRole('button', { name: 'Keep going' }).click();
    await page.getByRole('link', { name: 'Home' }).click();
    await expect(page.getByRole('button', { name: 'Resume workout' })).toBeVisible();
    await noViolation(page, 'accueil, séance en cours');
    await page.getByRole('button', { name: 'Cancel workout' }).click();
    await expect(page.getByRole('dialog')).toContainText('Nothing is logged in it.');
    await noViolation(page, 'annuler la séance');
    await page.getByRole('dialog').getByRole('button', { name: 'Cancel workout' }).click();
    await expect(page.getByText('Workout cancelled')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume workout' })).toHaveCount(0);
    await page.reload();
    await expect(page.getByRole('region', { name: 'Next workout' })).toBeVisible();
    await expect(page.getByRole('button', { name: 'Resume workout' })).toHaveCount(0);
    expect(net.errors).toEqual([]);
  });
});
