import { expect, test, type Page } from '@playwright/test';
import { importNotebooks, noViolation, watchNetwork } from './helpers';

// un deuxième site, construit avec l'adresse d'un vrai serveur d'amis (voir playwright.config.ts)
test.use({ reducedMotion: 'reduce', baseURL: 'http://127.0.0.1:4174' });

/** Une séance du jour, faite et terminée, sur un téléphone neuf. */
async function train(page: Page, kg: string, reps: string) {
  await page.goto('/#/start');
  await page.goto('/#/exercises/lib-bench-press');
  await page.evaluate(async ([w, r]) => {
    const open = indexedDB.open('wegogym');
    const db = await new Promise<IDBDatabase>((ok, no) => { open.onsuccess = () => ok(open.result); open.onerror = () => no(open.error); });
    const now = new Date();
    const set = { kind: 'work', weight: Number(w), reps: Number(r), repsMax: null, approx: false, drop: false, tags: [], note: null };
    const day = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    const s = { id: `ses-${w}`, title: 'Push', date: day, playlistId: null, source: 'app', importIndex: null, notes: [], nextTime: null, startedAt: new Date(now.getTime() - 3_600_000).toISOString(), endedAt: now.toISOString(), exercises: [{ exerciseId: 'lib-bench-press', setup: null, sets: [set, set, set], notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null }] };
    const tx = db.transaction('sessions', 'readwrite');
    tx.objectStore('sessions').put(s);
    await new Promise((ok) => { tx.oncomplete = ok; });
    db.close();
  }, [kg, reps]);
}
const today = (page: Page) => page.getByRole('region', { name: 'Together' });

for (const theme of ['Light', 'Night']) {
  test(`un ami ajouté à ma séance : ses stats arrivent toutes seules, et les miennes chez lui (${theme})`, async ({ page, browser }) => {
    const net = watchNetwork(page);
    await importNotebooks(page);
    await page.goto('/#/settings');
    await page.getByRole('button', { name: theme, exact: true }).click();
    await expect(page.getByRole('button', { name: theme, exact: true })).toHaveAttribute('aria-pressed', 'true');
    await train(page, '80', '8');

    // 1. j'invite : le lien, une seule fois
    await page.goto('/#/friends');
    await page.reload();
    await page.getByRole('button', { name: 'Invite a friend' }).click();
    await page.getByLabel('How your friends see you').fill('Wolf');
    const synced = page.waitForResponse((r) => r.url().endsWith('/v1/sync') && r.ok());
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByRole('img', { name: 'QR code of your link' })).toBeVisible();
    await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', { value: { writeText: async (x: string) => { (window as unknown as { copied: string }).copied = x; } } }); });
    await page.getByRole('button', { name: 'Copy the link' }).click();
    const url = /http\S+/.exec(await page.evaluate(() => (window as unknown as { copied: string }).copied))![0];
    await synced;
    await page.getByRole('button', { name: 'Close' }).first().click();

    // 2. Léo, sur son téléphone, l'ouvre et donne son prénom
    const other = await browser.newContext({ baseURL: 'http://127.0.0.1:4174', viewport: { width: 360, height: 640 }, reducedMotion: 'reduce' });
    const leo = await other.newPage();
    const net2 = watchNetwork(leo);
    await leo.goto(url);
    await expect(leo.getByRole('heading', { name: 'Wolf' })).toBeVisible();
    await train(leo, '95', '5');
    await leo.goto(url);
    await leo.reload();
    await leo.getByRole('button', { name: 'Add to my friends' }).click();
    await leo.getByLabel('How your friends see you').fill('Léo');
    const joined = leo.waitForResponse((r) => r.url().endsWith('/v1/sync') && r.ok());
    await leo.getByRole('button', { name: 'Next' }).click();
    await expect(leo.getByRole('list', { name: 'Ranking' })).toContainText('Wolf');
    await joined;

    // 3. sans rien faire de plus, il est dans mes amis
    await page.reload();
    await expect(page.getByRole('list', { name: 'Ranking' })).toContainText('Léo');
    await noViolation(page, 'amis en direct');

    // 4. je l'ajoute à ma séance : ses stats du jour sont là
    await page.goto('/#/history/ses-80');
    await page.getByRole('button', { name: 'With someone' }).click();
    const tagged = page.waitForResponse((r) => r.url().endsWith('/v1/sync') && r.ok());
    await page.getByRole('button', { name: 'Léo', exact: true }).click();
    await page.getByRole('button', { name: 'Save' }).click();
    await expect(today(page)).toContainText('Total lifted');
    await expect(today(page).getByRole('row', { name: /Duration/ })).toHaveText('Duration60 min60 min');
    await expect(today(page).getByRole('row', { name: /Volume/ })).toHaveText('Volume1.9 t1.4 t');
    await expect(today(page).getByRole('row', { name: /Bench press/ })).toHaveText('Bench press8×805×95');
    await noViolation(page, 'séance à plusieurs en direct');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await today(page).getByRole('button', { name: 'Léo' }).click();
    await expect(page.getByRole('dialog', { name: 'Léo' })).toContainText('Push');
    await tagged;

    // 5. chez lui, je suis entré dans sa séance sans qu'il touche à rien
    await leo.goto('/#/history/ses-95');
    await leo.reload();
    await expect(today(leo).getByRole('row', { name: /Bench press/ })).toHaveText('Bench press5×958×80');
    await noViolation(leo, 'séance complétée chez l’ami');
    expect(await leo.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);

    // 6. il m'en retire : je n'y reviens pas tout seul
    await leo.getByRole('button', { name: 'Edit who was there' }).click();
    await leo.getByRole('button', { name: 'Remove Wolf' }).click();
    await leo.getByRole('button', { name: 'Save' }).click();
    await expect(today(leo)).toHaveCount(0);
    // la feuille se ferme une fois la séance vraiment enregistrée
    await expect(leo.getByRole('dialog')).toHaveCount(0);
    const again = leo.waitForResponse((r) => r.url().endsWith('/v1/sync') && r.ok());
    await leo.reload();
    await again;
    await expect(leo.getByRole('button', { name: 'With someone' })).toBeVisible();

    // 7. hors ligne, je garde ce que j'ai reçu
    await page.reload();
    await page.context().setOffline(true);
    await page.goto('/#/history/ses-80');
    await expect(today(page)).toContainText('Léo');
    await page.context().setOffline(false);

    // 8. il arrête le partage : plus rien de lui sur le serveur
    await leo.goto('/#/friends');
    await leo.getByRole('button', { name: 'Stop sharing' }).click();
    await leo.getByRole('dialog').getByRole('button', { name: 'Stop sharing' }).click();
    await expect(leo.getByRole('button', { name: 'Stop sharing' })).toHaveCount(0);
    await other.close();

    expect([...net.errors.filter((e) => !/ERR_INTERNET_DISCONNECTED/.test(e)), ...net2.errors]).toEqual([]);
    expect([...net.external, ...net2.external]).toEqual([]);
  });
}
