// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Repo } from '../../src/data/repo';
import { PLAIN } from '../../src/domain/outfit';
import type { Playlist } from '../../src/domain/types';
import { setLang } from '../../src/i18n';
import { mkPlaylist, mkSession, mkSet } from '../helpers/factories';
import { freshRepo, mount } from '../helpers/ui';

const BENCH = 'lib-bench-press';
const PULL = 'lib-lat-pulldown';
const user = userEvent.setup();
const push: Playlist = { ...mkPlaylist('pl-push', [[BENCH], [PULL]], 'Push day'), color: 'orange' };

async function setup(...done: { id: string; date: string; kg: number; reps: number; ex?: string }[]): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.savePlaylist(push);
  for (const d of done) {
    const s = mkSession(d.id, d.date, [d.ex ?? BENCH], { title: 'Push day', playlistId: push.id, startedAt: `${d.date}T10:00:00.000Z`, endedAt: `${d.date}T11:00:00.000Z` });
    await repo.saveSession({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: d.reps, weight: d.kg })] })) });
  }
  return repo;
}

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-06-07T18:00:00') }); });
afterEach(() => { vi.useRealTimers(); setLang('en'); });

describe('mon personnage', () => {
  const outfit = (repo: Repo) => repo.getSetting<unknown>('outfit', null);
  it('chaque choix est gardé, les couleurs n’apparaissent que pour un habit porté, tout s’enlève', async () => {
    const repo = await setup();
    mount(repo, '#/settings');
    await user.click(await screen.findByRole('link', { name: 'My character' }));
    expect(await screen.findByRole('button', { name: 'Start over' })).toBeDisabled();
    expect(screen.queryByRole('group', { name: 'Top color' })).toBeNull();
    await user.click(within(screen.getByRole('group', { name: 'Top' })).getByRole('button', { name: 'T-shirt' }));
    await user.click(within(await screen.findByRole('group', { name: 'Top color' })).getByRole('button', { name: 'Pink' }));
    await user.click(screen.getByRole('button', { name: 'Zebra' }));
    await user.click(screen.getByRole('button', { name: 'Lifting belt' }));
    await waitFor(async () => expect(await outfit(repo)).toEqual({ ...PLAIN, head: 'zebra', top: 'tee', topColor: 'pink', extras: ['belt'] }));
    expect(screen.getByRole('button', { name: 'Lifting belt' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Start over' }));
    await waitFor(async () => expect(await outfit(repo)).toEqual(PLAIN));
    await user.click(screen.getByRole('button', { name: 'Surprise me' }));
    await waitFor(async () => expect(await outfit(repo)).not.toEqual(PLAIN));
  });
  it('sans 3D sur l’appareil : on le dit, et les vignettes d’origine restent', async () => {
    const repo = await setup();
    await repo.setSetting('outfit', { ...PLAIN, head: 'zebra' });
    const { container } = mount(repo, '#/outfit');
    expect(await screen.findByText('3D is not available on this device.')).toBeInTheDocument();
    window.location.hash = '#/exercises';
    await screen.findByRole('button', { name: 'Search exercises' });
    expect(container.querySelector('img')!.getAttribute('src')).toMatch(/exercises\/.+\.webp$/);
    expect(container.querySelector('img')!.style.opacity).toBe('');
  });
});

describe('accueil : muscles et équilibre', () => {
  it('sans 3D, la liste des muscles ; pousser et tirer comptent leurs séries', async () => {
    mount(await setup({ id: 'a', date: '2026-06-03', kg: 60, reps: 8 }, { id: 'b', date: '2026-06-04', kg: 50, reps: 8, ex: PULL }));
    // rien au programme : la ligne dit ce qui a été travaillé, et mène à la semaine
    const line = await screen.findByRole('link', { name: /^Muscles.*Chest/ });
    const week = line.getAttribute('href')!;
    expect(screen.getByRole('group', { name: /^Push and pull/ })).toHaveAccessibleName(/: 1 push set, 1 pull set$/);
    window.location.hash = week;
    expect(await screen.findByRole('region', { name: 'Muscles this week' })).toHaveTextContent(/Chest, 1 session/);
  });
});

describe('fin de séance : face à la dernière fois', () => {
  it('dit ce qui a changé, et mène à la séance d’avant', async () => {
    mount(await setup({ id: 'a', date: '2026-06-01', kg: 60, reps: 8 }, { id: 'b', date: '2026-06-05', kg: 62.5, reps: 8 }), '#/history/b');
    const box = await screen.findByRole('region', { name: 'Compared with last time' });
    expect(box).toHaveTextContent('+2.5 kg');
    expect(within(box).getByRole('link')).toHaveAttribute('href', '#/history/a');
  });
  it('en français, et une seule rep au singulier', async () => {
    const repo = await setup({ id: 'a', date: '2026-06-01', kg: 60, reps: 8 }, { id: 'b', date: '2026-06-05', kg: 60, reps: 9 });
    await repo.setSetting('language', 'fr');
    mount(repo, '#/history/b');
    expect(await screen.findByRole('region', { name: 'Face à la dernière fois' })).toHaveTextContent(/\+1 rep$/);
  });
  it('première séance de la playlist : rien à comparer', async () => {
    mount(await setup({ id: 'a', date: '2026-06-01', kg: 60, reps: 8 }), '#/history/a');
    await screen.findByRole('button', { name: 'Delete workout' });
    expect(screen.queryByRole('region', { name: 'Compared with last time' })).toBeNull();
  });
});

describe('séance oubliée', () => {
  const open = async () => {
    await user.click(await screen.findByRole('button', { name: 'Add a past workout' }));
    return within(await screen.findByRole('dialog'));
  };
  it('le jour, la playlist, puis les séries : rangée au bon jour, sans durée ni repos', async () => {
    const repo = await setup({ id: 'a', date: '2026-06-01', kg: 60, reps: 8 }, { id: 'c', date: '2026-06-06', kg: 90, reps: 8 });
    mount(repo, '#/history');
    const d = await open();
    const day = d.getByLabelText('Date');
    expect(day).toHaveValue('2026-06-06');
    expect(day).toHaveAttribute('max', '2026-06-07');
    fireEvent.change(day, { target: { value: '2026-06-04' } });
    await user.click(d.getByRole('button', { name: /Push day/ }));
    await screen.findByRole('button', { name: 'Finish' });
    const s = (await repo.listSessions()).find((x) => x.endedAt === null)!;
    expect(s).toMatchObject({ date: '2026-06-04', startedAt: null, playlistId: push.id });
    // « Last » : ce qui était connu ce jour-là, pas la séance d'après
    expect(screen.getByLabelText('Last time')).toHaveTextContent('60');
    expect(screen.getByLabelText('Last time')).not.toHaveTextContent('90');
  });
  it('jour à venir refusé ; séance en cours : on la finit d’abord', async () => {
    const repo = await setup();
    mount(repo, '#/history');
    const d = await open();
    fireEvent.change(d.getByLabelText('Date'), { target: { value: '2026-06-09' } });
    await user.click(d.getByRole('button', { name: /Push day/ }));
    expect(await screen.findByText('Enter a real date.')).toBeInTheDocument();
    expect(await repo.listSessions()).toHaveLength(0);
  });
  it('une séance déjà en cours n’est jamais remplacée', async () => {
    const repo = await setup();
    await repo.saveSession(mkSession('live', '2026-06-07', [BENCH], { startedAt: '2026-06-07T15:00:00.000Z' }));
    mount(repo, '#/history');
    const d = await open();
    await user.click(d.getByRole('button', { name: /Push day/ }));
    expect(await screen.findByText('Finish or cancel the workout in progress first.')).toBeInTheDocument();
    expect((await repo.listSessions()).map((s) => s.id)).toEqual(['live']);
  });
});

describe('calendrier de l’année', () => {
  it('les jours prennent la couleur de leur playlist', async () => {
    const { container } = mount(await setup({ id: 'a', date: '2026-06-01', kg: 60, reps: 8 }), '#/year/2026');
    await waitFor(() => expect(container.querySelectorAll('.days .yd.gym.c-orange')).toHaveLength(1));
    expect(container.querySelector('.year-lists')).toHaveTextContent('Push day 1');
  });
});
