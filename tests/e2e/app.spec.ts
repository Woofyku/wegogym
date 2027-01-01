import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { expect, test, type Page } from '@playwright/test';
import { STACK_STEPS } from '../../src/domain/weights';
import { importNotebooks, noViolation, phonePhoto, setChip, typeSet, watchNetwork } from './helpers';

const NOTES = join(dirname(fileURLToPath(import.meta.url)), '../../fixtures/notes');
const noteFiles = () => readdirSync(NOTES).map((f) => join(NOTES, f));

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
    await expect(page.getByRole('region', { name: 'Next workout' })).toBeVisible();
    await expect(page).toHaveTitle('WE GO GYM');
    await expect(page.getByRole('navigation')).toBeVisible();
    const manifest = await page.request.get('/manifest.webmanifest').then((r) => r.json());
    expect(manifest).toMatchObject({ name: 'WE GO GYM', display: 'fullscreen' });
    // l'appli Android et le lien qui la relie au site
    const apk = await page.request.get('/wegogym.apk');
    expect([apk.status(), (await apk.body()).subarray(0, 2).toString()]).toEqual([200, 'PK']);
    expect(await page.request.get('/.well-known/assetlinks.json').then((r) => r.json())).toMatchObject([{ target: { package_name: 'wf.woofyku.wegogym' } }]);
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
    expect(await page.locator('.lines a.line').count()).toBeGreaterThan(10);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: /delete all my data/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^delete all my data$/i }).click();
    await expect(page.getByText('All data deleted')).toBeVisible();
    await page.reload();
    await page.goto('/#/history');
    await expect(page.locator('.lines a.line')).toHaveCount(0);
  });
});

test.describe('parcours complet', () => {
  test('importer les carnets, faire une séance, la retrouver dans l’historique après rechargement', async ({ page }) => {
    test.setTimeout(90_000); // cinq scènes 3D, dessinées sans carte graphique en CI
    const net = watchNetwork(page);
    await importNotebooks(page);
    await planEveryDay(page, 'Back / Biceps');
    await expect(page.getByRole('heading', { name: 'Back / Biceps' })).toBeVisible();
    // l'encadré ne montre ni poids ni salle
    await expect(page.locator('.hero')).toContainText('15 exercises');
    await expect(page.locator('.hero')).not.toContainText(/kg|×|Basic-Fit/);

    await page.getByRole('button', { name: 'Start workout' }).click();
    await expect(page.getByRole('group', { name: 'Set 1', exact: true })).toBeVisible();
    await typeSet(page, '12', '45');
    await page.getByRole('button', { name: 'Log 12 × 45' }).click();
    await expect(setChip(page, 'Set 1: 12 × 45')).toBeVisible();

    // la séance en cours survit à un rechargement (une fois la série réellement enregistrée)
    await waitForSavedReps(page, 12);
    await page.reload();
    await expect(setChip(page, 'Set 1: 12 × 45')).toBeVisible();

    // une série pas encore faite se supprime
    await page.getByRole('button', { name: 'Add set' }).click();
    await page.getByRole('button', { name: 'Eccentric focus' }).click();
    await setChip(page, 'Eccentric set').click();
    await page.getByRole('button', { name: 'Add set' }).click();
    await page.getByRole('button', { name: 'Delete Eccentric set' }).click();
    await expect(setChip(page, 'Eccentric set')).toHaveCount(0);

    // on reprend à l'exo où on en était, pas au premier
    await page.getByRole('tab', { name: /^Exercise 3: / }).click();
    await expect(page.getByRole('button', { name: /^Exercise 3 of/ })).toBeVisible();
    await page.getByRole('button', { name: 'Back to home' }).click();
    await page.getByRole('button', { name: 'Resume workout' }).click();
    await expect(page.getByRole('button', { name: /^Exercise 3 of/ })).toBeVisible();

    await page.getByRole('button', { name: 'Finish', exact: true }).click();
    await page.getByRole('button', { name: 'Finish workout' }).click();
    await expect(page.getByLabel('Recap')).toBeVisible();

    await page.goto('/#/history');
    await expect(page.locator('.lines a.line').first()).toContainText('Back / Biceps');
    await page.reload();
    await expect(page.locator('.lines a.line').first()).toContainText('Back / Biceps');
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('l’objectif se règle échelon par échelon : le poids choisi est toujours un palier du stack', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/exercises');
    await page.getByRole('searchbox', { name: 'Search' }).fill('lat pulldown');
    await page.getByRole('link', { name: /lat pulldown/i }).first().click();
    await page.getByRole('button', { name: 'Set a goal' }).click();
    const sheet = page.getByRole('dialog');
    const value = async () => Number((await sheet.locator('.wt').first().textContent())!.replace(',', '.'));
    // au départ, son meilleur poids : 100 kg noté dans un carnet, au-delà de la pile standard
    expect([...STACK_STEPS, 100]).toContain(await value());
    await sheet.getByRole('button', { name: 'Previous step' }).click();
    const lower = await value();
    expect(STACK_STEPS).toContain(lower);
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    // l'objectif est enregistré et affiché
    await expect(page.getByRole('button', { name: 'Edit goal' })).toContainText(String(lower));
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

/** Charge une playlist et rend les noms de ses exos, dans l'ordre. */
const slotNames = (page: Page) => page.locator('.slots [data-reorder] a').allTextContents().then((t) => t.map((x) => x.replace(/Superset$/, '')));

/** Appui long au doigt puis glisser, avec de vrais événements tactiles. */
async function holdAndDrag(page: Page, from: { x: number; y: number }, dy: number, hold = 500) {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [from] });
  await page.waitForTimeout(hold);
  for (let i = 1; i <= 10; i++) {
    await cdp.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [{ x: from.x, y: from.y + (dy * i) / 10 }] });
    await page.waitForTimeout(16);
  }
  await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
}

test.describe('playlist', () => {
  test('PEKDO : 6 exercices ; maintenir une ligne la déplace et l’ordre est enregistré', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/playlists/pl-gym-pekdo');
    const before = ['Incline dumbbell press', 'Lat pulldown', 'Cable fly', 'Single arm cable row', 'Dips', 'Seated row'];
    expect(await slotNames(page)).toEqual(before);
    const row = (await page.locator('[data-reorder]').nth(1).boundingBox())!;
    const next = (await page.locator('[data-reorder]').nth(2).boundingBox())!;
    await holdAndDrag(page, { x: row.x + 150, y: row.y + 30 }, next.height + 12);
    const after = ['Incline dumbbell press', 'Cable fly', 'Lat pulldown', 'Single arm cable row', 'Dips', 'Seated row'];
    await expect.poll(() => slotNames(page)).toEqual(after);
    expect(page.url()).toContain('pl-gym-pekdo'); // le relâcher n'ouvre pas la fiche de l'exo
    await page.reload();
    await expect.poll(() => slotNames(page)).toEqual(after);
  });

  test('un glissé rapide fait défiler la page sans rien déplacer', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/playlists/pl-we-go-gym');
    const before = await slotNames(page);
    const row = (await page.locator('[data-reorder]').nth(3).boundingBox())!;
    await holdAndDrag(page, { x: row.x + 150, y: row.y + 30 }, -250, 0);
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(50);
    expect(await slotNames(page)).toEqual(before);
  });

  test('un OR a ses séries de référence et n’entre pas dans la séance', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/playlists/pl-gym-pekdo');
    await page.getByRole('button', { name: 'Actions for Lat pulldown' }).click();
    await page.getByRole('button', { name: 'Add an OR alternative' }).click();
    await page.getByRole('searchbox', { name: 'Search exercises' }).fill('pull-up');
    await page.getByRole('dialog').getByRole('button', { name: /pull-up/i }).first().click();
    await page.getByRole('button', { name: 'Edit Pull-up' }).click();
    await page.getByRole('button', { name: 'Reference sets' }).click();
    await page.getByLabel('Set 1 reps').fill('8-10');
    await page.getByLabel('Set 1 weight in kilograms').fill('10');
    await page.getByRole('button', { name: 'Add set' }).click();
    await page.getByLabel('Set 2 reps').fill('6');
    await page.getByLabel('Set 2 weight in kilograms').fill('15');
    await page.getByRole('button', { name: 'Save' }).click();
    const alt = page.locator('.alt-row', { hasText: 'Pull-up' });
    await expect(alt.locator('.ref-set')).toHaveText(['8-10×10', '6×15']);
    await page.getByRole('button', { name: 'Start this workout' }).click();
    await expect(page.getByRole('tab')).toHaveCount(6);
    await page.getByRole('tab').nth(1).click();
    await page.getByRole('button', { name: 'Replace', exact: true }).click();
    await expect(page.getByRole('dialog').locator('.card').first().locator('.ref-set')).toHaveText(['8-10×10', '6×15']);
    await page.getByRole('button', { name: 'Use Pull-up' }).click();
    await expect(page.getByRole('heading', { name: 'Pull-up', exact: true })).toBeVisible();
    await expect(page.getByRole('tab')).toHaveCount(6);
  });
});

test.describe('modèle 3D', () => {
  test('la fiche anime le modèle, sans erreur ni requête externe, puis le garde hors ligne', async ({ page, context }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
    await page.reload();
    await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
    await page.goto('/#/exercises/lib-lat-pulldown');
    await expect(page.locator('.studio.ready')).toBeVisible({ timeout: 20_000 });
    await page.getByRole('button', { name: 'Pause animation' }).click();
    await expect(page.getByRole('button', { name: 'Play animation' })).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.locator('.studio.ready')).toBeVisible({ timeout: 20_000 });
    // les badges aussi, même jamais vus
    expect(await page.evaluate(async () => (await Promise.all(['chest', 'back', 'shoulders', 'arms', 'legs'].flatMap((m) => Array.from({ length: 16 }, (_, s) => fetch(`badges/${m}-${s}-176.webp`))))).map((r) => r.headers.get('content-type')))).toEqual(Array(80).fill('image/webp'));
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });
});

test.describe('mise à jour', () => {
  test('une version déjà installée passe à la nouvelle, sans couper une séance', async ({ page }) => {
    const DIST = join(dirname(fileURLToPath(import.meta.url)), '../../dist');
    const TYPES: Record<string, string> = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
    let version = 1;
    const server = createServer((req, res) => {
      const path = decodeURIComponent(req.url!.split('?')[0]!).replace(/\/$/, '/index.html');
      const file = join(DIST, path);
      if (!existsSync(file)) return void res.writeHead(404).end();
      let body: Buffer | string = readFileSync(file);
      if (path === '/index.html') body = body.toString().replace('</head>', `<meta name="v" content="${version}"></head>`);
      if (path === '/sw.js') body = body.toString().replace(/(url:"index\.html",revision:")/, `$1v${version}-`);
      res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream', 'cache-control': 'max-age=600' }).end(body);
    });
    await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
    const base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    const shown = () => page.locator('meta[name="v"]').getAttribute('content');
    const comeBack = () => page.evaluate(() => void document.dispatchEvent(new Event('visibilitychange')));
    try {
      await page.goto(`${base}/`);
      await expect(page.getByText('Last workout')).toBeVisible();
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      version = 2;
      await comeBack();
      await expect.poll(shown).toBe('2');

      await page.goto(`${base}/#/playlists/pl-gym-pekdo`);
      await page.getByRole('button', { name: 'Start this workout' }).click();
      await typeSet(page, '11');
      version = 3;
      await comeBack();
      await page.waitForTimeout(2500);
      expect(await shown()).toBe('2');
      await expect(page.getByRole('textbox', { name: 'Reps', exact: true })).toHaveValue('11');
      await page.getByRole('button', { name: 'Back to home' }).click();
      await expect.poll(shown).toBe('3');
    } finally {
      server.closeAllConnections();
      server.close();
    }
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
    await page.getByRole('searchbox', { name: 'Search' }).fill('barbell curl');
    await expect(page.getByRole('link', { name: /barbell curl/i }).first()).toBeVisible();
    // les images embarquées sont aussi servies hors ligne
    await expect(page.locator('img').first()).toBeVisible();
    await expect.poll(() => page.evaluate(() => [...document.images].filter((i) => !(i.complete && i.naturalWidth > 0)).map((i) => i.src))).toEqual([]);
  });
});

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`accessibilité (axe), ${scheme === 'light' ? 'jour' : 'nuit'}`, () => {
    test.use({ reducedMotion: 'reduce' });
    const look = async (page: Page) => {
      await page.goto('/#/settings');
      await page.getByRole('button', { name: scheme === 'light' ? 'Light' : 'Night', exact: true }).click();
      await expect(page.locator('html')).toHaveAttribute('data-theme', scheme);
    };
    test('écrans principaux', async ({ page }) => {
      await importNotebooks(page);
      await look(page);
      for (const hash of ['/', '/#/exercises', '/#/exercises/lib-lat-pulldown', '/#/playlists', '/#/history', '/#/month', '/#/muscles', '/#/week', '/#/year', '/#/runs', '/#/home', '/#/body', '/#/meals', '/#/settings', '/#/import']) {
        await page.goto(hash);
        await expect(page.locator('.top, .scene, .studio').first()).toBeVisible();
        await page.waitForTimeout(300);
        await noViolation(page, hash);
      }
    });
    test('playlist, séance, disques, record et chrono', async ({ page }) => {
      await importNotebooks(page);
      await look(page);
      await page.goto('/#/playlists');
      await page.getByRole('link', { name: /pekdo/i }).first().click();
      await expect(page.getByRole('button', { name: 'Start this workout' })).toBeVisible();
      await noViolation(page, 'playlist');
      await page.getByRole('button', { name: 'Start this workout' }).click();
      await expect(page.getByRole('group', { name: 'Set 1', exact: true })).toBeVisible();
      await noViolation(page, 'saisie');
      await page.getByRole('button', { name: 'Add set' }).click();
      await noViolation(page, 'choix de la série');
      await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
      for (const i of [1, 2, 3, 4]) { // haltères, pile, disques, poids du corps
        await page.getByRole('tab').nth(i).click();
        await noViolation(page, `saisie, exo ${i + 1}`);
      }
      await page.getByRole('button', { name: 'Gym: Basic-Fit. Change' }).click();
      await noViolation(page, 'choix de la salle');
      await page.getByRole('menuitemradio', { name: /On Air/ }).click();
      await page.getByRole('tab').nth(1).click();
      await noViolation(page, 'poids libre');
      await page.getByRole('tab').nth(0).click(); // haltères : les mêmes partout, donc un record à battre
      await typeSet(page, '5', '200');
      await noViolation(page, 'clavier');
      await page.getByRole('button', { name: 'Log 5 × 200' }).click();
      await expect(page.getByText(/new best weight/i)).toBeVisible();
      await expect(page.getByRole('timer')).toContainText(/Rest 0:0\d/);
      await noViolation(page, 'record et chrono');
    });
  });
}

test.describe('nouvelles fonctions', () => {
  test('poids du corps gardé après rechargement ; bilan du mois téléchargé en image, sans requête externe', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.goto('/#/body');
    await page.getByRole('button', { name: 'Add my weight' }).click();
    await page.getByLabel('Body weight in kilograms').fill('78.5');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.big-number')).toHaveText('78.5kg');
    await page.reload();
    await expect(page.locator('.big-number')).toHaveText('78.5kg');

    await page.goto('/#/month');
    // sans menu de partage (ordinateur), l'image est téléchargée
    await page.evaluate(() => Object.defineProperty(navigator, 'canShare', { value: undefined }));
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Share this month' }).click()]);
    expect(file.suggestedFilename()).toMatch(/^wegogym-\d{4}-\d{2}\.png$/);
    const png = readFileSync((await file.path())!);
    expect(png.subarray(1, 4).toString()).toBe('PNG');
    expect(png.readUInt32BE(16)).toBe(1080);
    expect(png.length).toBeGreaterThan(20_000); // pas une image vide
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('sauvegarde complète : exportée, tout effacé, restaurée avec les mensurations', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/body');
    await page.getByRole('button', { name: 'Add my weight' }).click();
    await page.getByLabel('Body weight in kilograms').fill('80');
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(page.locator('.big-number')).toHaveText('80kg');
    await page.goto('/#/settings');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /export a backup/i }).click()]);
    const path = (await file.path())!;
    await page.getByRole('button', { name: /delete all my data/i }).click();
    await page.getByRole('dialog').getByRole('button', { name: /^delete all my data$/i }).click();
    await expect(page.getByText('All data deleted')).toBeVisible();
    await page.goto('/#/settings');
    await page.getByLabel('Backup file').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: readFileSync(path) });
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.getByText(/restored/i)).toBeVisible();
    await page.goto('/#/body');
    await expect(page.locator('.big-number')).toHaveText('80kg');
  });

  test('raccourci de l’icône : la séance prévue démarre toute seule', async ({ page }) => {
    await importNotebooks(page);
    await planEveryDay(page, 'Back / Biceps');
    await expect(page.getByRole('heading', { name: 'Back / Biceps' })).toBeVisible();
    const manifest = await page.request.get('/manifest.webmanifest').then((r) => r.json());
    const shortcut = manifest.shortcuts.find((x: { name: string }) => x.name === 'Start workout');
    await page.goto('about:blank');
    await page.goto(new URL(shortcut.url, 'http://127.0.0.1:4173/').href);
    await expect(page.getByRole('button', { name: /^Exercise 1 of/ })).toBeVisible();
  });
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

test.describe('téléphone en français', () => {
  test.use({ locale: 'fr-FR', colorScheme: 'dark', reducedMotion: 'reduce' });
  test('l’appli s’ouvre en français et en clair ; une séance complète, sans déborder ni appeler ailleurs', async ({ page }) => {
    const net = watchNetwork(page);
    await page.goto('/');
    await expect(page.getByText('Dernière séance')).toBeVisible();
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    const cream = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(await cream()).toBe('rgb(243, 238, 227)');
    for (const hash of ['/', '/#/exercises', '/#/exercises/lib-lat-pulldown', '/#/playlists', '/#/history', '/#/month', '/#/muscles', '/#/week', '/#/year', '/#/runs', '/#/home', '/#/body', '/#/meals', '/#/settings', '/#/import']) {
      await page.goto(hash);
      await expect(page.locator('.top, .scene, .studio').first()).toBeVisible();
      await page.waitForTimeout(300);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), `largeur de ${hash}`).toBeLessThanOrEqual(0);
      await noViolation(page, hash);
    }
    // la barre du téléphone garde la couleur de l'encadré partout : l'heure et la batterie, écrites en blanc, se lisent
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#cdc2ac');

    await page.goto('/#/playlists');
    await page.getByRole('link', { name: /pekdo/i }).first().click();
    await page.getByRole('button', { name: 'Démarrer cette séance' }).click();
    await typeSet(page, '8', '22,5', 'Poids en kilos');
    await page.getByRole('button', { name: 'Valider 8 × 22,5' }).click();
    await setChip(page, 'Série 1: 8 × 22,5').click();
    await expect(page.getByRole('button', { name: 'Enregistrer 8 × 22,5' })).toBeVisible();
    await page.getByRole('button', { name: 'Enregistrer 8 × 22,5' }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), 'largeur de la séance').toBeLessThanOrEqual(0);
    await noViolation(page, 'séance');
    expect(net.external).toEqual([]);
    expect(net.errors).toEqual([]);
  });
  test('« comme le téléphone » suit le mode nuit, et le choix survit au rechargement', async ({ page }) => {
    await page.goto('/#/settings');
    await page.getByRole('button', { name: 'Comme le téléphone' }).click();
    const bg = () => page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    await expect.poll(bg).toBe('rgb(10, 10, 10)'); // l'apparence suit l'enregistrement du choix
    await page.reload();
    await expect(page.getByRole('button', { name: 'Comme le téléphone' })).toHaveAttribute('aria-pressed', 'true');
    expect(await bg()).toBe('rgb(10, 10, 10)');
    // le téléphone change pendant que l'appli est ouverte : elle suit, barre du haut comprise
    await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute('content', '#1a1a1a');
    await page.emulateMedia({ colorScheme: 'light' });
    await expect.poll(bg).toBe('rgb(243, 238, 227)');
    await page.getByRole('button', { name: 'English' }).click();
    await expect(page.getByRole('heading', { name: 'Settings' })).toBeVisible();
  });
});

test.describe('journal des repas', () => {
  test.use({ reducedMotion: 'reduce' });
  test('photo réduite, redressée et sans lieu caché ; gardée après rechargement ; sauvegarde et restauration ; rien ne sort du téléphone', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    const file = { name: 'IMG_1.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) };
    await page.getByLabel('Camera').setInputFiles(file);
    const sheet = page.getByRole('dialog', { name: 'New meal' });
    await sheet.getByRole('button', { name: 'Protein' }).click();
    await sheet.getByRole('button', { name: 'Vegetables' }).click();
    await sheet.getByLabel('Usual meal name (optional)').fill('Poke bowl');
    await noViolation(page, 'nouveau repas');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Meals' })).toContainText('1 meal');

    const check = async () => {
      await page.goto('/#/meals');
      const img = page.getByRole('button', { name: /edit the .* meal, Poke bowl, Protein · Vegetables/i }).locator('img');
      await expect(img).toBeVisible();
      const got = await img.evaluate(async (el: HTMLImageElement) => {
        await el.decode();
        const c = document.createElement('canvas');
        [c.width, c.height] = [el.naturalWidth, el.naturalHeight];
        const g = c.getContext('2d')!;
        g.drawImage(el, 0, 0);
        const at = (y: number) => [...g.getImageData(c.width / 2, y, 1, 1).data];
        const db = await new Promise<IDBDatabase>((res) => { const q = indexedDB.open('wegogym'); q.onsuccess = () => res(q.result); });
        const rows = await new Promise<{ mime: string; data: Uint8Array }[]>((res) => { const q = db.transaction('media').objectStore('media').getAll(); q.onsuccess = () => res(q.result); });
        db.close();
        return { w: c.width, h: c.height, top: at(60), bottom: at(c.height - 60), rows: rows.map((r) => ({ mime: r.mime, size: r.data.length, text: new TextDecoder('latin1').decode(r.data) })) };
      });
      expect([got.w, got.h]).toEqual([675, 900]);
      expect(got.top[0]).toBeGreaterThan(got.top[1]! + 60); // rouge en haut
      expect(got.bottom[1]).toBeGreaterThan(got.bottom[0]! + 60); // vert en bas
      expect(got.rows).toHaveLength(1);
      expect(got.rows[0]!.mime).toBe('image/webp');
      expect(got.rows[0]!.size).toBeLessThan(200_000);
      expect(got.rows[0]!.text).not.toMatch(/SECRET-PLACE|Exif/);
    };
    await page.reload();
    await check();
    await noViolation(page, 'journal');

    await page.goto('/#/settings');
    const [backup] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: /export a backup/i }).click()]);
    const saved = await backup.path();
    await page.getByRole('button', { name: 'Delete all my data' }).click();
    await page.getByRole('dialog').getByRole('button', { name: 'Delete all my data' }).click();
    await expect(page.getByRole('heading', { name: 'Ready when you are' })).toBeVisible(); // l'effacement ramène à l'accueil
    await page.goto('/#/meals');
    await expect(page.getByRole('region', { name: 'Week summary' })).toHaveCount(0);
    await page.goto('/#/settings');
    await page.getByLabel('Backup file').setInputFiles(saved);
    await page.getByRole('button', { name: 'Replace my data' }).click();
    await expect(page.getByText(/restored/i)).toBeVisible();
    await check();
    expect(net.external).toEqual([]);
    expect(net.errors).toEqual([]);
  });
  for (const look of ['light', 'dark'] as const) {
    test(`calories : objectif, aliment cherché en français, hors ligne, gardé après rechargement (${look === 'light' ? 'jour' : 'nuit'})`, async ({ page, context }) => {
      await page.setViewportSize({ width: 360, height: 727 });
      await page.emulateMedia({ colorScheme: look, reducedMotion: 'reduce' });
      const net = watchNetwork(page);
      await page.goto('/#/meals');
      const fits = async (what: string) => expect(await page.evaluate(() => document.documentElement.scrollWidth), what).toBeLessThanOrEqual(360);
      await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined));
      await page.reload();
      await expect.poll(() => page.evaluate(() => !!navigator.serviceWorker.controller)).toBe(true);
      await context.setOffline(true);
      await page.getByRole('button', { name: 'Set a goal' }).click();
      const goal = page.getByRole('dialog', { name: 'Daily goal' });
      for (const [k, v] of [['Calories (kcal)', '2400'], ['Protein (g)', '150'], ['Carbs (g)', '280'], ['Fat (g)', '70']]) await goal.getByLabel(k!).fill(v!);
      await noViolation(page, 'objectif');
      await goal.getByRole('button', { name: 'Save' }).click();
      await page.getByRole('button', { name: 'Add to dinner' }).click();
      const picker = page.getByRole('dialog', { name: 'Add a food' });
      await picker.getByRole('searchbox').fill('banane');
      await noViolation(page, 'recherche');
      await picker.getByRole('button', { name: /^Banana/ }).first().click();
      const portion = page.getByRole('dialog', { name: 'Banana' });
      await portion.getByLabel('Grams', { exact: true }).fill('200');
      await noViolation(page, 'portion');
      await fits('portion');
      await portion.getByRole('button', { name: 'Add to dinner' }).click();
      await expect(page.getByRole('img', { name: '2222 kcal left of 2400' })).toBeVisible();
      await page.reload();
      await expect(page.getByRole('region', { name: 'Dinner' })).toContainText('178 kcal');
      await fits('repas');
      await noViolation(page, 'repas');
      await page.goto('/');
      await expect(page.getByRole('region', { name: 'Meals' })).toContainText('178');
      // le premier shaker demande ce qu'il contient, puis il compte ; le lendemain comme après rechargement, plus de question
      const whey = page.getByRole('button', { name: 'Whey shake' });
      await whey.click();
      const shake = page.getByRole('dialog', { name: 'What is in your shake?' });
      await noViolation(page, 'shaker');
      await fits('shaker');
      await shake.getByRole('button', { name: /^Whey protein/ }).click();
      await page.getByRole('dialog', { name: 'Whey protein' }).getByRole('button', { name: 'Save' }).click();
      await expect(page.getByRole('region', { name: 'Meals' })).toContainText('284');
      await page.reload();
      await expect(whey).toHaveAttribute('aria-pressed', 'true');
      await page.goto('/#/meals');
      await expect(page.getByRole('region', { name: 'Whey shake' })).toContainText('106');
      // ce qu'il reste de protéines : un aliment proposé, ajouté en deux touchers
      const left = page.getByRole('region', { name: 'Protein left' });
      const before = Number((await left.getByRole('heading').innerText()).split(' ')[0]);
      expect(before).toBeGreaterThan(100);
      await noViolation(page, 'protéines');
      await fits('protéines');
      await left.getByRole('button').first().click();
      await page.getByRole('dialog').getByRole('button', { name: /^Add to/ }).click();
      await expect.poll(async () => Number((await left.getByRole('heading').innerText()).split(' ')[0])).toBeLessThan(before);
      expect([net.external, net.errors]).toEqual([[], []]);
    });
  }
  test('un fichier qui n’est pas une image est refusé', async ({ page }) => {
    await page.goto('/#/meals');
    await page.getByLabel('Gallery').setInputFiles({ name: 'x.jpg', mimeType: 'image/jpeg', buffer: Buffer.from('<svg onload=alert(1)>') });
    await expect(page.getByText('This photo could not be read.')).toBeVisible();
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('nouveaux exos : la machine en plusieurs pièces s’anime, et aucune étiquette ne sort de l’écran, même sous l’encoche', async ({ page, context }) => {
  await page.setViewportSize({ width: 360, height: 787 });
  const cdp = await context.newCDPSession(page);
  await cdp.send('Emulation.setSafeAreaInsetsOverride', { insets: { top: 39, topMax: 39 } } as never);
  const net = watchNetwork(page);
  await page.goto('/');
  for (const id of ['rowing-machine', 'pendulum-squat', 'cable-triceps-kickback']) {
    await page.goto(`/#/exercises/lib-${id}`);
    await expect(page.locator('.studio.ready .tags > span').first()).toBeVisible({ timeout: 20_000 });
    const board = await page.locator('.board').first().boundingBox();
    for (const b of await page.locator('.studio .tags > span').evaluateAll((all) => all.map((e) => e.getBoundingClientRect().toJSON()))) {
      expect(b.left, id).toBeGreaterThanOrEqual(8);
      expect(b.right, id).toBeLessThanOrEqual(352);
      expect(b.bottom, id).toBeLessThanOrEqual(board!.y);
    }
    expect((await page.getByRole('button', { name: /retour|back/i }).first().boundingBox())!.y).toBeGreaterThanOrEqual(39);
  }
  expect(net.errors).toEqual([]);
});
