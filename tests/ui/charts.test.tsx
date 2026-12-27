// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { fireEvent, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setLang } from '../../src/i18n';
import { addDays } from '../../src/domain/planning';
import { todayISO } from '../../src/ui/lib/time';
import { stuckBackup } from '../helpers/stuck';
import { freshRepo, mount } from '../helpers/ui';

const today = todayISO();
beforeEach(() => {
  localStorage.clear();
  setLang('en');
});
async function athlete() {
  const repo = freshRepo();
  await repo.ensureLibrary();
  expect(await repo.importBackup(stuckBackup(today), 'replace')).toMatchObject({ ok: true });
  return repo;
}

describe('courbes', () => {
  it('poids du corps : les flèches et le doigt changent la mesure lue', async () => {
    const user = userEvent.setup();
    mount(await athlete(), '#/body');
    const card = await screen.findByRole('region', { name: 'Weight chart' });
    const curve = within(card).getByRole('slider');
    const max = Number(curve.getAttribute('aria-valuemax'));
    expect(curve).toHaveAttribute('aria-valuenow', String(max));
    const lastRead = curve.getAttribute('aria-valuetext');
    curve.focus();
    await user.keyboard('{ArrowLeft}');
    expect(curve).toHaveAttribute('aria-valuenow', String(max - 1));
    expect(curve.getAttribute('aria-valuetext')).not.toBe(lastRead);
    await user.keyboard('{Home}{ArrowLeft}');
    expect(curve).toHaveAttribute('aria-valuenow', '1');
    curve.getBoundingClientRect = () => ({ left: 0, width: 340 }) as DOMRect;
    fireEvent.pointerDown(curve, { clientX: 335, buttons: 1 });
    expect(curve).toHaveAttribute('aria-valuenow', String(max));
    // peu de pesées : pas de tendance, donc pas de légende
    expect(within(card).queryByText('trend')).toBeNull();
  });

  it('beaucoup de pesées : une tendance et sa légende', async () => {
    const repo = await athlete();
    for (let i = 1; i <= 12; i++) await repo.saveBody({ id: `body-${addDays(today, -i * 3)}`, date: addDays(today, -i * 3), weightKg: 80 + (i % 2), parts: {} });
    mount(repo, '#/body');
    const card = await screen.findByRole('region', { name: 'Weight chart' });
    expect(within(card).getByText('trend')).toBeInTheDocument();
    expect(within(card).getByText('weigh-in')).toBeInTheDocument();
  });

  it('exercice : les plaques de la fiche ; « See all » ouvre la courbe, et la séance choisie s’affiche dessous', async () => {
    const user = userEvent.setup();
    mount(await athlete(), '#/exercises/lib-bench-press');
    const card = await screen.findByRole('region', { name: 'Progress chart' });
    expect(within(card).getByRole('img').getAttribute('aria-label')).toMatch(/^Weight per workout, from /);
    expect(card.textContent).not.toMatch(/SEP|OCT|NOV|DEC/);
    await user.click(screen.getByRole('button', { name: 'See all' }));
    const sheet = await screen.findByRole('dialog', { name: 'Bench press' });
    const all = within(sheet).getByRole('region', { name: 'Progress chart' });
    const before = within(all).getByRole('link').getAttribute('href');
    within(all).getByRole('slider').focus();
    await user.keyboard('{Home}');
    expect(within(all).getByRole('link').getAttribute('href')).not.toBe(before);
    expect(screen.getByRole('dialog', { name: 'Bench press' })).toBeInTheDocument(); // on reste sur la courbe
  });

  it('kilomètres par semaine : chaque barre porte sa valeur, un appui choisit la semaine', async () => {
    const user = userEvent.setup();
    mount(await athlete(), '#/runs');
    const card = await screen.findByRole('region', { name: 'Kilometres per week' });
    const bars = within(card).getAllByRole('button');
    expect(bars).toHaveLength(8);
    await user.click(bars[0]!);
    expect(bars[0]).toHaveClass('cur');
    expect(bars.at(-1)).not.toHaveClass('cur');
  });
});
