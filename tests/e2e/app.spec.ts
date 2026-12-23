import { readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { STACK_STEPS } from '../../src/domain/weights';

const NOTES = join(dirname(fileURLToPath(import.meta.url)), '../../fixtures/notes');
const noteFiles = () => readdirSync(NOTES).map((f) => join(NOTES, f));

/** Toute requête vers un autre domaine que l'appli est une faute : les données restent sur le téléphone. */
function watchNetwork(page: Page) {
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
async function importNotebooks(page: Page) {
  await page.goto('/');
  await expect(page.getByText('Last workout')).toBeVisible();
}

/** Les écritures sont enregistrées en arrière-plan : on attend qu'elles soient en base avant de recharger la page. */
async function waitForSavedReps(page: Page, reps: number) {
  await expect
    .poll(() =>
      page.evaluate(async (wanted) => {
        const db = await new Promise<IDBDatabase>((res, rej) => {
          const q = indexedDB.open('wegogym');
          q.onsuccess = () => res(q.result);
          q.onerror = () => rej(q.error);
        });
        const sessions = await new Promise<{ exercises: { sets: { reps: number | null }[] }[] }[]>((res) => {
          const q = db.transaction('sessions').objectStore('sessions').getAll();
          q.onsuccess = () => res(q.result);
        });
        db.close();
        return sessions.some((s) => s.exercises.some((e) => e.sets.some((x) => x.reps === wanted)));
      }, reps),
    )
    .toBe(true);
}

async function planEveryDay(page: Page, playlist: string) {
  await page.getByRole('button', { name: /choose days|edit days/i }).first().click();
  for (const d of ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']) {
    await page.getByRole('button', { name: d, exact: true }).click();
    await page.getByLabel(`Workout on ${d}`).selectOption({ label: playlist });
  }
  await page.getByRole('button', { name: 'Save' }).click();
}

test.describe('smoke', () => {
  test('démarre sans erreur ni requête externe, avec le manifeste PWA', async ({ page }) => {
    const net = watchNetwork(page);
    await page.goto('/');
    await expect(page.getByText('WE GO GYM').first()).toBeVisible();
    await expect(page.getByRole('navigation')).toBeVisible();
    const manifest = await page.request.get('/manifest.webmanifest').then((r) => r.json());
    expect(manifest).toMatchObject({ name: 'WE GO GYM', display: 'standalone' });
    const csp = await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
    expect(csp).toContain("default-src 'self'");
    expect(csp).not.toContain('unsafe-eval');
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('les quatre onglets s’ouvrent', async ({ page }) => {
    await page.goto('/');
    for (const tab of ['Playlists', 'Exercises', 'History', 'Home']) {
      await page.getByRole('navigation').getByRole('link', { name: tab }).click();
      await expect(page.getByRole('navigation').getByRole('link', { name: tab })).toHaveAttribute('aria-current', 'page');
    }
  });
});

test.describe('premier lancement', () => {
  test('les carnets sont déjà là, sans import ; après « Delete all », rien n’est réimporté', async ({ page }) => {
    await page.goto('/');
    await expect(page.getByText('Last workout')).toBeVisible();
    await page.goto('/#/history');
    expect(await page.locator('a.list-row').count()).toBeGreaterThan(10);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: /delete all my data/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^delete all my data$/i }).click();
    await expect(page.getByText('All data deleted')).toBeVisible();
    await page.reload();
    await page.goto('/#/history');
    await expect(page.locator('a.list-row')).toHaveCount(0);
  });
});

test.describe('parcours complet', () => {
  test('importer les carnets, faire une séance, la retrouver dans l’historique après rechargement', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await planEveryDay(page, 'Back / Biceps');
    await expect(page.getByRole('heading', { name: 'Back / Biceps' })).toBeVisible();
    await expect(page.getByText('First exercises')).toBeVisible();

    await page.getByRole('button', { name: 'Start workout' }).click();
    await expect(page.getByRole('heading', { level: 2 }).or(page.getByRole('heading', { level: 1 })).first()).toBeVisible();
    await page.getByRole('button', { name: 'Add set' }).click();
    await page.getByRole('button', { name: 'Work set' }).click();
    await page.getByLabel('Set 1 reps').fill('12');
    await page.getByLabel('Set 1 weight in kilograms').fill('45');
    await page.getByRole('button', { name: 'Save Set 1' }).click();
    await expect(page.getByLabel('Sets').locator('.reps').first()).toHaveText('12');
    await expect(page.getByLabel('Sets').locator('.wt').first()).toHaveText('45');

    // la séance en cours survit à un rechargement (une fois la série réellement enregistrée)
    await waitForSavedReps(page, 12);
    await page.reload();
    await expect(page.getByLabel('Sets').locator('.reps').first()).toHaveText('12');

    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByLabel('Recap')).toBeVisible();

    await page.goto('/#/history');
    await expect(page.locator('a.list-row').first()).toContainText('Back / Biceps');
    await page.reload();
    await expect(page.locator('a.list-row').first()).toContainText('Back / Biceps');
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('l’objectif se règle échelon par échelon : le poids choisi est toujours un palier du stack', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/exercises');
    await page.getByRole('searchbox', { name: 'Search exercises' }).fill('lat pulldown');
    await page.getByRole('link', { name: /lat pulldown/i }).first().click();
    await page.getByRole('button', { name: /set a goal|^goal/i }).first().click();
    const sheet = page.getByRole('dialog');
    const value = async () => Number((await sheet.locator('.wt').first().textContent())!.replace(',', '.'));
    expect(STACK_STEPS).toContain(await value());
    await sheet.getByRole('button', { name: 'Previous step' }).click();
    const lower = await value();
    expect(STACK_STEPS).toContain(lower);
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // l'objectif est enregistré et affiché (on retrouve le poids dans la carte Goal)
    await expect(page.locator('.card', { hasText: 'Goal' }).first()).toContainText(String(lower));
  });

  test('export puis restauration d’une sauvegarde', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/settings');
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /export a backup/i }).click()]);
    expect(download.suggestedFilename()).toMatch(/^wegogym-backup-\d{4}-\d{2}-\d{2}\.json$/);
    const path = await download.path();
    await page.getByRole('button', { name: /delete all my data/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^delete all my data$/i }).click();
    await expect(page.getByText('All data deleted')).toBeVisible();
    await page.goto('/#/settings');
    await page.getByLabel('Backup file').setInputFiles(path);
    await page.getByRole('button', { name: /replace my data/i }).click();
    await expect(page.getByText(/Restored \d+ workouts/)).toBeVisible();
  });
});

test.describe('hors ligne', () => {
  test('après la première visite, l’appli et les données restent utilisables sans réseau', async ({ page, context }) => {
    await importNotebooks(page);
    // le service worker s'active après la première visite (précache terminé) ; on recharge pour qu'il contrôle la page
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByText('Last workout')).toBeVisible();
    await page.goto('/#/exercises');
    await expect(page.getByRole('searchbox', { name: 'Search exercises' })).toBeVisible();
    await page.getByRole('searchbox', { name: 'Search exercises' }).fill('barbell curl');
    await expect(page.getByRole('link', { name: /barbell curl/i }).first()).toBeVisible();
    // les images embarquées sont aussi servies hors ligne
    await expect(page.locator('img').first()).toBeVisible();
    expect(await page.evaluate(() => [...document.images].every((i) => i.complete && i.naturalWidth > 0))).toBe(true);
  });
});

test.describe('accessibilité (axe)', () => {
  for (const [name, hash] of [['accueil', '/'], ['exercices', '/#/exercises'], ['playlists', '/#/playlists'], ['historique', '/#/history'], ['réglages', '/#/settings']] as const) {
    test(`${name} : aucune violation sérieuse`, async ({ page }) => {
      await importNotebooks(page);
      await page.goto(hash);
      await page.waitForTimeout(400);
      const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
      const serious = r.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(serious.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`)).toEqual([]);
    });
  }
});

test.describe('performance perçue', () => {
  test('affiche l’accueil en moins de 2 s avec 20 séances importées', async ({ page }) => {
    await importNotebooks(page);
    const t0 = Date.now();
    await page.reload();
    await expect(page.getByText('Last workout')).toBeVisible();
    expect(Date.now() - t0).toBeLessThan(2000);
  });
});
