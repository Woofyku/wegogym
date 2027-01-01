/** Services des repas (Claude, Open Food Facts), simulés, et scan avec une fausse caméra. */
import { existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { expect, test, type Page } from '@playwright/test';
import { barcodeVideo } from '../helpers/barcode-video';
import { importNotebooks, noViolation, phonePhoto, watchNetwork } from './helpers';

const CODE = '3017620422003';
// `launchOptions` remplace celui de la configuration : on y remet le navigateur du bac à sable
const BROWSER = process.env.PW_CHROMIUM ?? (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const VIDEO = join(tmpdir(), 'wegogym-ean.y4m');
writeFileSync(VIDEO, barcodeVideo(CODE));
// sans navigateur imposé, Playwright prend une version allégée qui n'a pas de caméra : `chromium` est la version complète
test.use({ channel: BROWSER ? undefined : 'chromium', launchOptions: { executablePath: BROWSER, args: ['--no-sandbox', '--use-fake-device-for-media-stream', `--use-file-for-fake-video-capture=${VIDEO}`] } });

const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*' };
/** Faux services : on vérifie ce que l'appli envoie, sans rien envoyer pour de vrai. */
async function fakeServices(page: Page) {
  const asked: { url: string; body: string | null; headers: Record<string, string> }[] = [];
  const answer = {
    is_food: true, short_name: 'Poulet, riz, brocolis', foods: [{ name: 'poulet', is_fruit_or_vegetable: false, grams: 150, per_100g: { kcal: 165, protein: 31, carbs: 0, fat: 4 } }, { name: 'brocolis', is_fruit_or_vegetable: true, grams: 100, per_100g: { kcal: 35, protein: 2, carbs: 7, fat: 0 } }],
    contains: { protein: true, vegetables: true, carbs: true, drink: false }, protein_sources: ['meat'], cooking: ['grilled'], size: 'normal', origin: 'home',
    question: { text: 'Is there a sauce?', answers: [{ label: 'Cream', adds: { name: 'cream sauce', is_fruit_or_vegetable: false, grams: 30, per_100g: null } }, { label: 'No', adds: null }] },
  };
  await page.route(/api\.anthropic\.com|openfoodfacts\.org/, async (route) => {
    const r = route.request();
    if (r.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: { ...CORS, 'access-control-allow-headers': r.headers()['access-control-request-headers'] ?? '*' } });
    asked.push({ url: r.url(), body: r.postData(), headers: r.headers() });
    if (r.url().includes('/v1/models/')) return route.fulfill({ json: { id: 'claude-sonnet-5-6', type: 'model' }, headers: CORS });
    if (r.url().includes('/v1/messages')) return route.fulfill({ headers: CORS, json: { id: 'msg', type: 'message', role: 'assistant', model: 'claude-sonnet-5-6', stop_reason: 'end_turn', stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 }, content: [{ type: 'text', text: JSON.stringify(answer) }] } });
    return route.fulfill({ headers: CORS, json: { product: { product_name: 'Skyr nature', brands: 'Siggi', nutriscore_grade: 'a', nova_group: 3, categories_tags: ['en:skyrs'], ingredients_text: 'Milk', serving_quantity: 150, nutriments: { 'energy-kcal_100g': 62, proteins_100g: 10, carbohydrates_100g: 4, fat_100g: 0.2 } } } });
  });
  return asked;
}

test.describe('analyse, scan et compléments', () => {
  test.use({ reducedMotion: 'reduce' });
  test('la clé active l’analyse : seule la photo part ; tout est rempli et gardé', async ({ page }) => {
    const net = watchNetwork(page);
    const asked = await fakeServices(page);
    await importNotebooks(page);
    await page.goto('/#/settings');
    const key = `sk-ant-${'k'.repeat(40)}`;
    await page.getByLabel('Claude key').fill(key);
    await page.getByRole('region', { name: 'Meal photo analysis' }).getByRole('button', { name: 'Turn on' }).click();
    await expect(page.getByRole('button', { name: 'Sonnet' })).toHaveAttribute('aria-pressed', 'true');
    await noViolation(page, 'réglages avec clé');
    await page.goto('/#/');
    await page.getByLabel('Camera').setInputFiles({ name: 'IMG.jpg', mimeType: 'image/jpeg', buffer: await phonePhoto(page) });
    const sheet = page.getByRole('dialog', { name: 'New meal' });
    await sheet.getByRole('button', { name: 'Cream' }).click();
    await expect(sheet.getByRole('button', { name: 'Protein', exact: true })).toHaveAttribute('aria-pressed', 'true');
    await sheet.getByText('Details').click();
    await noViolation(page, 'repas analysé, détails ouverts');
    await sheet.getByRole('button', { name: 'Save' }).click();
    await expect(sheet).toHaveCount(0); // enregistré : la feuille se ferme
    await page.reload();
    await page.goto('/#/meals');
    await expect(page.getByRole('button', { name: /edit the .* meal, poulet, brocolis, cream sauce.*283 kcal/i })).toBeVisible(); // 150 g de poulet et 100 g de brocolis
    await expect(page.getByText('Different fruits and vegetables')).toBeVisible();
    await noViolation(page, 'journal avec détails');

    const [sent] = asked.filter((a) => a.url.includes('/v1/messages'));
    expect(asked.map((a) => new URL(a.url).pathname)).toEqual(['/v1/models/claude-sonnet-5-6', '/v1/messages']);
    expect(sent!.headers.authorization).toBe(`Bearer ${key}`);
    const image = JSON.parse(sent!.body!).messages[0].content[0].source;
    expect(Buffer.from(image.data, 'base64').toString('latin1')).not.toMatch(/SECRET-PLACE|Exif/);
    expect(sent!.body).not.toMatch(/WE GO GYM|LEGS|weightKg/);
    expect(net.errors).toEqual([]);
  });
  test('créatine et whey : un toucher, gardé après rechargement', async ({ page }) => {
    await importNotebooks(page);
    const today = page.getByRole('group', { name: 'Supplements today' });
    await today.getByRole('button', { name: 'Creatine' }).click();
    await expect(today.getByRole('button', { name: 'Creatine' })).toHaveAttribute('aria-pressed', 'true');
    await page.reload();
    await expect(today.getByRole('button', { name: 'Creatine' })).toHaveAttribute('aria-pressed', 'true');
    await expect(today.getByRole('button', { name: 'Whey shake' })).toHaveAttribute('aria-pressed', 'false');
    await noViolation(page, 'accueil avec créatine');
  });
});

test.describe('scan avec la caméra', () => {
  test.use({ permissions: ['camera'], reducedMotion: 'reduce' }); // sans animation : les couleurs se lisent dès l'ouverture
  test('le code-barres filmé est lu, le produit trouvé et enregistré', async ({ page }) => {
    const net = watchNetwork(page);
    const asked = await fakeServices(page);
    await page.goto('/#/meals');
    await page.getByRole('button', { name: 'Scan' }).click();
    const sheet = page.getByRole('dialog', { name: 'Skyr nature' });
    await expect(sheet.getByLabel('Grams', { exact: true })).toHaveValue('150');
    await noViolation(page, 'produit scanné');
    await sheet.getByRole('button', { name: 'Snack' }).click();
    await sheet.getByRole('button', { name: 'Add to snack' }).click();
    await expect(page.getByRole('region', { name: 'Snack' })).toContainText('93 kcal');
    await expect(page.getByRole('button', { name: 'Edit Skyr nature, 150 g, 93 kcal' })).toBeVisible();
    expect(asked).toHaveLength(1);
    expect(asked[0]!.url).toContain(`/api/v2/product/${CODE}.json`);
    expect(net.errors).toEqual([]);
  });
});
