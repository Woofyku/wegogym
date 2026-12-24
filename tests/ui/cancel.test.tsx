// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setLang } from '../../src/i18n';
import { todayISO } from '../../src/ui/lib/time';
import { mkSession, mkSet } from '../helpers/factories';
import { freshRepo, mount } from '../helpers/ui';

beforeEach(() => {
  localStorage.clear();
  setLang('en');
});

/** Une séance finie hier, et une en cours avec `sets` séries notées. */
async function setup(sets: number, exercises = ['lib-bench-press']) {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.saveSession(mkSession('old', '2026-12-01', ['lib-bench-press'], { endedAt: '2026-12-01T10:00:00.000Z' }));
  const s = mkSession('now', todayISO(), exercises, { startedAt: new Date().toISOString() });
  if (s.exercises[0]) s.exercises[0].sets = [...Array.from({ length: sets }, () => mkSet()), mkSet({ weight: null, reps: null })];
  await repo.saveSession(s);
  return repo;
}
const ids = async (repo: Awaited<ReturnType<typeof setup>>) => (await repo.listSessions()).map((s) => s.id);

describe('annuler une séance commencée', () => {
  it('depuis l’accueil : on dit ce qui sera perdu, puis plus rien à reprendre ; l’historique ne bouge pas', async () => {
    const user = userEvent.setup();
    const repo = await setup(2);
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Cancel workout' }));
    expect(screen.getByText('2 logged sets will be deleted.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Keep going' }));
    expect(await ids(repo)).toHaveLength(2);
    await user.click(screen.getByRole('button', { name: 'Cancel workout' }));
    await user.click(screen.getAllByRole('button', { name: 'Cancel workout' }).at(-1)!);
    await waitFor(() => expect(screen.queryByRole('button', { name: 'Resume workout' })).toBeNull());
    expect(await ids(repo)).toEqual(['old']);
    expect(screen.queryByRole('button', { name: 'Cancel workout' })).toBeNull();
    expect(await screen.findByText('Workout cancelled')).toBeInTheDocument();
  });
  it('depuis la séance, même vide de tout exercice', async () => {
    const user = userEvent.setup();
    const repo = await setup(0, []);
    mount(repo, '#/workout/now');
    await user.click(await screen.findByRole('button', { name: 'Cancel workout' }));
    expect(screen.getByText('Nothing is logged in it.')).toBeInTheDocument();
    await user.click(screen.getAllByRole('button', { name: 'Cancel workout' }).at(-1)!);
    await waitFor(async () => expect(await ids(repo)).toEqual(['old']));
    expect(screen.queryByText('Workout not found')).toBeNull();
  });
  it('une écriture encore en attente ne fait pas revenir la séance', async () => {
    const user = userEvent.setup();
    const repo = await setup(1);
    const real = repo.saveSession;
    let release = () => {};
    vi.spyOn(repo, 'saveSession').mockImplementation(async (s) => { await new Promise<void>((r) => { release = r; }); return real(s); });
    mount(repo, '#/workout/now');
    await user.click(await screen.findByRole('button', { name: 'Add set' }));
    await user.click(screen.getByRole('button', { name: /work set/i })); // enregistrement bloqué
    await user.click(screen.getByRole('button', { name: 'Finish' }));
    await user.click(screen.getByRole('button', { name: 'Cancel workout' }));
    await user.click(screen.getByRole('button', { name: 'Cancel workout' }));
    release();
    await waitFor(async () => expect(await ids(repo)).toEqual(['old']));
    expect(await screen.findByText('Workout cancelled')).toBeInTheDocument();
    expect(await ids(repo)).toEqual(['old']);
  });
});
