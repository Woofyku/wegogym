// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { fetchLyfta } from '../../src/data/lyfta-server';
import { readLyftaApi } from '../../src/domain/lyfta';
import { PULL, PUSH, SUMMARY, page } from '../helpers/lyfta';
import { freshRepo, mount } from '../helpers/ui';

vi.mock('../../src/data/lyfta-server', async (real) => ({ ...(await real<object>()), fetchLyfta: vi.fn() }));
const KEY = 'lyfta_test-key.123';
const user = userEvent.setup();
beforeEach(() => { vi.stubEnv('VITE_FRIENDS_URL', 'http://127.0.0.1:1'); vi.mocked(fetchLyfta).mockReset().mockResolvedValue({ ok: true, unit: 'kg', workouts: readLyftaApi([page([PUSH, PULL])], [SUMMARY]) }); });
afterEach(() => { cleanup(); vi.unstubAllEnvs(); });

const open = async () => {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.setSetting('seeded', true);
  mount(repo, '#/lyfta');
  return repo;
};
const connect = async () => {
  await user.type(await screen.findByLabelText('Lyfta key'), KEY);
  await user.click(screen.getByRole('button', { name: 'Connect' }));
};

describe('import Lyfta', () => {
  it('une clé, un exo corrigé, importé ; la fois d’après, tout est déjà là', async () => {
    const repo = await open();
    await connect();
    expect(await screen.findByRole('region', { name: 'Import summary' })).toHaveTextContent('New workouts2');
    expect(fetchLyfta).toHaveBeenCalledWith(KEY);
    const check = screen.getByRole('region', { name: 'To check' });
    await user.click(within(check).getByRole('button', { name: 'Lever Zercher Thing: New exercise. Change' }));
    await user.type(await screen.findByRole('searchbox'), 'chest press machine');
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: /^Chest press machine/ }));
    expect(within(check).getByRole('button', { name: 'Lever Zercher Thing: Chest press machine. Change' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Import 2 workouts' }));
    await waitFor(async () => expect((await repo.listSessions()).map((s) => s.id).sort()).toEqual(['lyfta-5001', 'lyfta-5002']));
    const push = (await repo.getSession('lyfta-5001'))!;
    expect(push.exercises.map((e) => e.exerciseId)).toEqual(['lib-bench-press', expect.stringContaining('chest') as string]);
    cleanup();
    mount(repo, '#/lyfta');
    const summary = await screen.findByRole('region', { name: 'Import summary' });
    expect(summary).toHaveTextContent('New workouts0');
    expect(summary).toHaveTextContent('Already there2');
    expect(screen.queryByRole('button', { name: /^Import/ })).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Remove the key' }));
    await waitFor(async () => expect(await repo.getSetting('lyfta', 'x')).toBeNull());
  });
  it('clé refusée : message, rien d’enregistré', async () => {
    vi.mocked(fetchLyfta).mockResolvedValue({ ok: false, why: 'key' });
    const repo = await open();
    await connect();
    expect(await screen.findByRole('alert')).toHaveTextContent('Lyfta refused this key');
    expect(await repo.getSetting('lyfta', null)).toBeNull();
  });
  it('sans clé : un fichier CSV suffit ; la clé ne part jamais dans la sauvegarde', async () => {
    const repo = await open();
    await screen.findByLabelText('Lyfta key');
    await repo.setSetting('lyfta', KEY);
    const file = new File(['Title,Date,Exercise,Weight (kg),Reps\nLegs,2025-07-16 06:00:00,Barbell Squat,100,5'], 'lyfta.csv');
    await user.upload(screen.getByLabelText('Lyfta file'), file);
    await user.click(await screen.findByRole('button', { name: 'Import 1 workout' }));
    await waitFor(async () => expect(await repo.listSessions()).toHaveLength(1));
    expect(JSON.stringify(await repo.exportBackup())).not.toContain(KEY);
  });
  it('fichier sans séance : message', async () => {
    await open();
    await user.upload(await screen.findByLabelText('Lyfta file'), new File(['a,b\n1,2'], 'x.csv'));
    expect(await screen.findByRole('alert')).toHaveTextContent('No workout found');
  });
});
