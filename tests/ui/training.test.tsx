// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setLang } from '../../src/i18n';
import { addDays } from '../../src/domain/planning';
import { weekStartOf } from '../../src/domain/stats';
import { todayISO } from '../../src/ui/lib/time';
import { stuckBackup } from '../helpers/stuck';
import { freshRepo, mount, setChips } from '../helpers/ui';

const today = todayISO();
beforeEach(() => {
  localStorage.clear();
  setLang('en');
});
async function athlete() {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const r = await repo.importBackup(stuckBackup(today), 'replace');
  expect(r).toMatchObject({ ok: true });
  return repo;
}

describe('objectif de course', () => {
  it('se choisit, montre le temps à gagner, se retrouve sur l’accueil, se retire', async () => {
    const user = userEvent.setup();
    const repo = await athlete();
    const view = mount(repo, '#/runs');
    await user.click(await screen.findByRole('button', { name: 'Set a race goal' }));
    const sheet = screen.getByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/check the time/i)).toBeInTheDocument();
    expect((await repo.getPlan()).raceGoal).toBeUndefined();
    await user.type(within(sheet).getByLabelText('Time to beat'), '50:00');
    expect(sheet).toHaveTextContent('50:00 · 5:00 /km');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    const card = await screen.findByRole('region', { name: 'Race goal' });
    expect(card).toHaveTextContent('10 km in 50:00');
    expect(card).toHaveTextContent(/Today, you can run53:12.*3:12 to gain/);
    expect((await repo.getPlan()).raceGoal).toEqual({ km: 10, seconds: 3000, date: null });
    view.unmount();
    const home = mount(repo, '#/');
    expect(await screen.findByRole('link', { name: /10 km in 50:00.*3:12 to gain/ })).toBeInTheDocument();
    home.unmount();
    mount(repo, '#/runs');
    await user.click(await screen.findByRole('button', { name: 'Edit race goal' }));
    expect(screen.getByLabelText('Time to beat')).toHaveValue('50:00');
    await user.click(screen.getByRole('button', { name: 'Remove the goal' }));
    expect(await screen.findByRole('button', { name: 'Set a race goal' })).toBeInTheDocument();
  });
});

describe('séance courte et warm-up', () => {
  it('ne garde que les exos cochés ; le warm-up s’ajoute sans poids proposé', async () => {
    const user = userEvent.setup();
    const repo = await athlete();
    mount(repo, '#/playlists/pl-upper');
    await user.click(await screen.findByRole('button', { name: 'Short workout' }));
    const sheet = screen.getByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: '20 min' }));
    const boxes = within(sheet).getAllByRole('checkbox');
    const on = boxes.filter((b) => (b as HTMLInputElement).checked);
    expect(on.length).toBeGreaterThan(0);
    expect(on.length).toBeLessThan(boxes.length);
    for (const b of on) await user.click(b);
    expect(within(sheet).getByRole('button', { name: /^Start/ })).toBeDisabled();
    await user.click(within(sheet).getByRole('checkbox', { name: /^Bench press/ }));
    await user.click(within(sheet).getByRole('button', { name: /^Start · 1 exercise · about 12 min/ }));
    const warm = await screen.findByRole('button', { name: 'Warm-up' });
    const s = (await repo.listSessions()).find((x) => x.endedAt === null)!;
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['lib-bench-press']);
    await user.click(warm);
    const set = await screen.findByRole('group', { name: 'Warm-up' });
    expect(setChips()).toEqual(['Warm-up', 'Set 1', 'Set 2', 'Set 3']);
    expect(within(set).getByRole('button', { name: 'Type the weight' })).toHaveTextContent('–');
    expect(document.querySelector('.set-chip.warm')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Log 10 reps' }));
    await waitFor(() => expect(setChips()[0]).toBe('Warm-up: 10'));
    await waitFor(async () => expect((await repo.listSessions()).find((x) => x.id === s.id)!.exercises[0]!.sets.map((x) => [x.kind, x.reps, x.weight])).toEqual([['warmup', 10, null]]));
  });
});

describe('semaine légère', () => {
  it('proposée, prévue, rappelée dans la séance, annulée', async () => {
    const user = userEvent.setup();
    const repo = await athlete();
    const view = mount(repo, '#/');
    const card = await screen.findByRole('region', { name: 'Light week' });
    expect(card).toHaveTextContent('3 exercises are stuck at the same time');
    expect(screen.getByRole('heading', { name: 'Stuck exercises' })).toBeInTheDocument();
    await user.click(within(card).getByRole('button', { name: 'Plan it' }));
    await waitFor(async () => expect((await repo.getPlan()).lightWeeks).toEqual([weekStartOf(today)]));
    await waitFor(() => expect(screen.queryByRole('heading', { name: 'Stuck exercises' })).toBeNull());
    view.unmount();
    const pl = mount(repo, '#/playlists/pl-upper');
    await user.click(await screen.findByRole('button', { name: 'Start this workout' }));
    expect(await screen.findByText('Light week: 2 sets instead of 4')).toBeInTheDocument();
    pl.unmount();
    mount(repo, '#/');
    await user.click(within(await screen.findByRole('region', { name: 'Light week' })).getByRole('button', { name: 'Cancel' }));
    await waitFor(async () => expect((await repo.getPlan()).lightWeeks).toBeUndefined());
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Light week' })).toBeNull()); // pas reproposée dans la foulée
  });
  it('« Not now » la fait taire, même après rechargement', async () => {
    const user = userEvent.setup();
    const repo = await athlete();
    const view = mount(repo, '#/');
    await user.click(await screen.findByRole('button', { name: 'Not now' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Light week' })).toBeNull());
    view.unmount();
    mount(repo, '#/');
    expect(await screen.findByRole('heading', { name: 'Stuck exercises' })).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Light week' })).toBeNull();
  });
});

describe('force selon le poids du corps', () => {
  it('sur la fiche de l’exo et l’écran du poids ; rien sans pesée', async () => {
    const repo = await athlete();
    const view = mount(repo, '#/exercises/lib-bench-press');
    // 60 × 8 → 1RM 76 kg, pour 81 kg
    expect(await screen.findByRole('region', { name: 'Strength for your weight' })).toHaveTextContent(/0\.94 × your weight0\.87 × on/);
    view.unmount();
    const body = mount(repo, '#/body');
    expect(await screen.findByRole('region', { name: 'Strength for your weight' })).toHaveTextContent(/Bench press1RM 76 kg.*0\.94/);
    body.unmount();
    for (const b of await repo.listBody()) await repo.deleteBody(b.id);
    mount(repo, '#/body');
    expect(await screen.findByText('No measurement yet.')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Strength for your weight' })).toBeNull();
  });
});

describe('sauvegarde', () => {
  it('objectif et semaines légères font l’aller-retour ; la fusion garde l’objectif du téléphone', async () => {
    const repo = await athlete();
    const plan = { ...(await repo.getPlan()), raceGoal: { km: 21.1, seconds: 6300, date: addDays(today, 60) }, lightWeeks: [weekStartOf(today)] };
    await repo.savePlan(plan);
    const file = await repo.exportBackup();
    await repo.wipeAll();
    expect(await repo.importBackup(file, 'replace')).toMatchObject({ ok: true });
    expect(await repo.getPlan()).toEqual(plan);
    const fresh = freshRepo();
    await fresh.ensureLibrary();
    await fresh.savePlan({ ...(await fresh.getPlan()), raceGoal: { km: 5, seconds: 1500, date: null } });
    await fresh.importBackup(file, 'merge');
    expect(await fresh.getPlan()).toEqual({ ...plan, raceGoal: { km: 5, seconds: 1500, date: null } });
  });
});
