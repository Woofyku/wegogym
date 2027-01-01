import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, phonePhoto, watchNetwork } from './helpers';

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
    await expect(rows.first()).toContainText('This week');
    const from = (await rows.nth(4).boundingBox())!;
    const to = (await rows.nth(0).boundingBox())!;
    await page.mouse.move(from.x + 180, from.y + from.height / 2);
    await page.mouse.down();
    await expect(rows.nth(4)).toHaveClass(/held/);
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

test.describe('figure de l’en-tête', () => {
  const picture = (page: Page, where: string) => page.locator(where).screenshot({ animations: 'allow' });
  /** La figure change-t-elle en une seconde ? */
  const moves = async (page: Page, where = '.hero .figure'): Promise<boolean> => {
    const first = await picture(page, where);
    for (let i = 0; i < 5; i++) {
      await page.waitForTimeout(200);
      if (!(await picture(page, where)).equals(first)) return true;
    }
    return false;
  };

  for (const [width, height] of [[360, 740], [393, 786], [412, 915]] as const) {
    test(`« Démarrer » reste au-dessus de la barre du bas sur un écran de ${width} × ${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await importNotebooks(page);
      const start = (await page.locator('.hero .btn.primary').first().boundingBox())!;
      const bar = (await page.locator('nav.nav').boundingBox())!;
      expect(start.y + start.height).toBeLessThanOrEqual(bar.y);
    });
  }

  test('l’exo à faire bouge, entier au-dessus du bouton ; un toucher l’arrête et le relance', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await expect(page.locator('.hero .figure.ready')).toBeVisible({ timeout: 20_000 });
    const box = (sel: string) => page.locator(sel).first().boundingBox().then((b) => b!);
    const check = async () => {
      const [figure, button] = [await box('.hero .figure'), await box('.hero .btn.primary')];
      expect(figure.y + figure.height).toBeLessThanOrEqual(button.y); // le bouton ne coupe pas les jambes
      // à côté des muscles de la séance, jusqu'au bord : la caméra recule jusqu'à montrer la figure entière
      expect(figure.x + figure.width).toBe(page.viewportSize()!.width);
      expect(Math.min(figure.width, figure.height)).toBeGreaterThan(190);
    };
    await check();
    expect(await moves(page)).toBe(true);
    await page.locator('.hero').getByRole('button', { name: 'Pause animation' }).click();
    await page.waitForTimeout(200);
    expect(await moves(page)).toBe(false);
    await page.locator('.hero').getByRole('button', { name: 'Play animation' }).click();
    expect(await moves(page)).toBe(true);
    // derrière une feuille ouverte, rien ne sert de la dessiner
    await page.getByRole('button', { name: 'Start a workout' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await page.waitForTimeout(400);
    const frames = () => page.evaluate(() => new Promise<number>((ok) => {
      const gl = document.querySelector<HTMLCanvasElement>('.hero .figure canvas')!.getContext('webgl2')!;
      let n = 0;
      const draw = gl.drawElements.bind(gl);
      gl.drawElements = (...a) => { n += 1; draw(...a); };
      setTimeout(() => { delete (gl as Partial<WebGL2RenderingContext>).drawElements; ok(n); }, 600);
    }));
    expect(await frames()).toBe(0);
    await page.getByRole('dialog').getByRole('button', { name: 'Close' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    expect(await frames()).toBeGreaterThan(0);
    // séance en cours : elle reste entière
    await page.getByRole('button', { name: 'Start a workout' }).click();
    await page.getByRole('dialog').getByRole('button', { name: /ARMS/ }).click();
    await expect(page.getByRole('button', { name: 'Finish' })).toBeVisible();
    await page.goto('/#/');
    await expect(page.getByRole('button', { name: 'Resume workout' })).toBeVisible();
    await expect(page.locator('.hero .figure.ready')).toBeVisible({ timeout: 20_000 });
    await check();
    expect(net.errors).toEqual([]);
    expect(net.external).toEqual([]);
  });

  test('sortie de l’écran elle s’arrête, puis repart quand on remonte', async ({ page }) => {
    await page.setViewportSize({ width: 412, height: 420 });
    await importNotebooks(page);
    await expect(page.locator('.hero .figure.ready')).toBeVisible({ timeout: 20_000 });
    // chaque image commence par un effacement du canvas : on les compte
    await page.evaluate(() => {
      const w = window as unknown as { draws: number };
      w.draws = 0;
      const own = WebGL2RenderingContext.prototype.clear;
      WebGL2RenderingContext.prototype.clear = function (...a) { w.draws++; own.apply(this, a); };
    });
    const draws = async () => {
      await page.evaluate(() => { (window as unknown as { draws: number }).draws = 0; });
      await page.waitForTimeout(700);
      return page.evaluate(() => (window as unknown as { draws: number }).draws);
    };
    expect(await draws()).toBeGreaterThan(0);
    // au milieu de la page : ni l'en-tête ni la dernière séance ne sont visibles
    await page.locator('.rows').first().evaluate((el) => el.scrollIntoView({ block: 'end' }));
    await expect(page.locator('.hero .figure')).not.toBeInViewport();
    await expect(page.locator('.home-last .figure')).not.toBeInViewport();
    await page.waitForTimeout(300);
    expect(await draws()).toBe(0);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.waitForTimeout(300);
    expect(await draws()).toBeGreaterThan(0);
  });

  test('dernière séance : chargée en arrivant dessus, elle bouge, et une vignette montre un autre exo', async ({ page }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await expect(page.locator('.hero .figure.ready')).toBeVisible({ timeout: 20_000 });
    await expect(page.locator('.home-last .figure.ready')).toHaveCount(0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await expect(page.locator('.home-last .figure.ready')).toBeVisible({ timeout: 20_000 });
    expect(await moves(page, '.home-last .figure')).toBe(true);
    const name = page.locator('.home-last .now');
    const before = await name.textContent();
    await page.locator('.home-last .thumbs button').nth(1).click();
    await expect(name).not.toHaveText(before!);
    await expect(page.locator('.home-last .figure.ready')).toBeVisible({ timeout: 20_000 });
    expect(await moves(page, '.home-last .figure')).toBe(true);
    await page.getByRole('link', { name: 'See the workout' }).click();
    await expect(page.getByRole('button', { name: 'Delete workout' })).toBeVisible();
    expect(net.errors).toEqual([]);
  });

  test('aller et venir ne garde pas d’anciennes figures en mémoire', async ({ page }) => {
    const warnings: string[] = [];
    page.on('console', (m) => { if (/WebGL contexts/.test(m.text())) warnings.push(m.text()); });
    await importNotebooks(page);
    for (let i = 0; i < 18; i++) {
      await page.goto('/#/');
      await expect(page.locator('.hero .figure.ready')).toBeVisible({ timeout: 20_000 });
      await page.goto('/#/settings');
      await expect(page.locator('.figure')).toHaveCount(0);
    }
    expect(warnings).toEqual([]);
  });

  test.describe('téléphone réglé sur moins d’animations', () => {
    test.use({ reducedMotion: 'reduce' });
    test('une image fixe, sans charger la 3D', async ({ page }) => {
      const models: string[] = [];
      page.on('request', (r) => { if (/\/models\/|\/player-/.test(r.url()) && r.serviceWorker() === null) models.push(r.url()); });
      await importNotebooks(page);
      await expect(page.locator('.hero .figure .poster')).toBeVisible();
      await page.waitForTimeout(800);
      await expect(page.locator('.hero .figure.ready')).toHaveCount(0);
      expect(models).toEqual([]);
    });
  });
});

test.describe('blocs du bas de l’accueil', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 360, height: 780 } });
  test('repas en photos, course, poids et dernière séance : lisibles de jour et de nuit, sans déborder', async ({ page }) => {
    await importNotebooks(page);
    await page.getByLabel('Camera').setInputFiles({ name: 'p.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    const meals = page.getByRole('region', { name: 'Meals' });
    await expect(meals.locator('.line-shots img')).toBeVisible();
    await page.getByRole('button', { name: 'Log a run' }).click();
    await page.getByLabel('Distance in kilometres').fill('6.4');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('region', { name: 'Running' })).toContainText('6.4');
    await page.goto('/#/body');
    await page.getByRole('button', { name: 'Add my weight' }).click();
    await page.getByLabel('Body weight in kilograms').fill('78.5');
    await page.getByRole('dialog').getByRole('button', { name: 'Save' }).click();
    await expect(page.getByRole('dialog')).toHaveCount(0);
    for (const theme of ['Light', 'Night']) {
      await page.goto('/#/settings');
      await page.getByRole('button', { name: theme, exact: true }).click();
      await page.goto('/#/');
      await expect(page.getByRole('link', { name: /^Body weight/ })).toContainText('78.5');
      await expect(page.locator('.home-last .thumb').first()).toBeAttached();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await noViolation(page, `accueil ${theme}`);
    }
  });
});

test.describe('couleurs des playlists', () => {
  test.use({ reducedMotion: 'reduce', viewport: { width: 360, height: 780 } });
  test('posées en deux touchers, vues sur l’accueil, l’historique et la séance, de jour et de nuit', async ({ page }) => {
    await importNotebooks(page);
    await page.goto('/#/playlists');
    for (const [name, color] of [['ARMS', 'Violet'], ['PEKDO', 'Yellow'], ['WE GO GYM', 'Turquoise']]) {
      await page.getByRole('button', { name: `Actions for ${name}` }).click();
      await page.getByRole('dialog').getByRole('button', { name: color!, exact: true }).click();
      await expect(page.getByRole('dialog')).toHaveCount(0);
    }
    await page.reload();
    await expect(page.locator('.playlist .plate')).toHaveCount(3);
    await page.getByRole('button', { name: 'Actions for ARMS' }).click();
    await noViolation(page, 'choix de la couleur');
    await page.goto('/#/');
    // le choix de la séance montre chaque playlist avec son disque
    await page.getByRole('button', { name: 'Start a workout' }).click();
    await expect(page.getByRole('dialog').locator('.plate')).toHaveCount(3);
    await page.getByRole('dialog').getByRole('button', { name: /ARMS/ }).click();
    await expect(page.getByRole('button', { name: 'Finish', exact: true })).toBeVisible();
    for (const theme of ['Light', 'Night']) {
      await page.goto('/#/settings');
      await page.getByRole('button', { name: theme, exact: true }).click();
      await page.goto('/#/');
      await expect(page.locator('.home-last .c-turquoise')).toBeAttached();
      await noViolation(page, `accueil ${theme}`);
      await page.goto('/#/history');
      await expect(page.locator('.lines .c-turquoise').first()).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
      await noViolation(page, `historique ${theme}`);
    }
  });
});

test('la salle se change dans la playlist, pas sur l’accueil ni dans les fiches', async ({ page }) => {
  await importNotebooks(page);
  const gym = page.getByRole('button', { name: /^Gym: / });
  await expect(gym).toHaveCount(0);
  await page.goto('/#/exercises');
  await expect(page.locator('.ex-list li').first()).toBeVisible();
  await expect(page.locator('.ex-list')).not.toContainText(/\d+ ?×/);
  await page.goto('/#/exercises/lib-lat-pulldown');
  await expect(page.locator('.gym-here')).toHaveText('Basic-Fit');
  await expect(gym).toHaveCount(0);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /Back \/ Biceps/ }).click();
  await gym.click();
  await noViolation(page, 'salle dans la playlist');
  await page.getByRole('menuitemradio', { name: /On Air/ }).click();
  await expect(page.getByRole('button', { name: 'Gym: On Air. Change' })).toBeVisible();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page.getByRole('button', { name: 'Gym: On Air. Change' })).toBeVisible();
});
