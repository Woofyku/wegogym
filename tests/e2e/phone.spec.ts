import { expect, test } from '@playwright/test';
import { importNotebooks } from './helpers';

/** Un Android courant : 360 px de large, barres du téléphone déduites. */
test.use({ viewport: { width: 360, height: 727 }, reducedMotion: 'reduce' }); // la 3D ne change pas la mise en page

test('la séance tient dans l’écran, sans rien qui se chevauche', async ({ page }) => {
  test.setTimeout(90_000);
  await importNotebooks(page);
  await page.goto('/#/playlists');
  await page.getByRole('link', { name: /BACK \/ TRICEPS/ }).click();
  await page.getByRole('button', { name: 'Start this workout' }).click();
  await expect(page.locator('.board')).toBeVisible();
  const tabs = page.locator('.progress button');
  for (let i = 0; i < await tabs.count(); i++) {
    await tabs.nth(i).click();
    await expect(tabs.nth(i)).toHaveClass('cur');
    const m = await page.evaluate(() => {
      const box = (sel: string) => document.querySelector(sel)!.getBoundingClientRect();
      return {
        name: document.querySelector('.title-row h1')!.textContent,
        width: document.documentElement.scrollWidth,
        log: box('.board > .cta').bottom,
        reps: box('.reps-wheel .big small').right,
        weight: box('.total-kg, .stack-wheel, .free-weight').left,
        buttons: Math.max(...[...document.querySelectorAll('.studio .over button')].map((b) => b.getBoundingClientRect().bottom)),
        board: box('.board').top,
      };
    });
    expect(m.width, `${m.name} : largeur`).toBe(360);
    expect(m.log, `${m.name} : « Valider » sort de l'écran`).toBeLessThanOrEqual(727.5);
    expect(m.reps, `${m.name} : « reps » passe sous le poids`).toBeLessThanOrEqual(m.weight);
    expect(m.buttons, `${m.name} : un bouton du haut est coupé`).toBeLessThanOrEqual(m.board);
  }
});
