// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addDays } from '../../src/domain/planning';
import type { Repo } from '../../src/data/repo';
import type { Run } from '../../src/domain/types';
import { setLang } from '../../src/i18n';
import { mkSession, mkSet } from '../helpers/factories';
import { freshRepo, mount, seededRepo } from '../helpers/ui';

const BENCH = 'lib-bench-press';
const SUN = '2026-06-07';
const user = userEvent.setup();

async function setup(sessions = 5): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  for (let i = 0; i < sessions; i++) {
    const date = addDays(SUN, -1 - 3 * i);
    const s = mkSession(`s${i}`, date, [BENCH], { startedAt: `${date}T10:00:00.000Z`, endedAt: `${date}T11:00:00.000Z` });
    await repo.saveSession({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 8, weight: 60 })] })) });
  }
  return repo;
}
const share = vi.fn<(d: ShareData) => Promise<void>>();
/** Un téléphone qui partage des fichiers ; Chrome refuse le .json. */
const phone = (accepts: (f: File) => boolean = () => true) =>
  Object.assign(navigator, { share, canShare: (d?: ShareData) => !!d?.files?.every(accepts) });
const lastBackup = async (repo: Repo) => (await repo.getSetting<{ lastAt: string | null }>('backup', { lastAt: null })).lastAt;
const reminder = () => screen.queryByRole('region', { name: 'Backup reminder' });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${SUN}T18:00:00`) });
  share.mockReset().mockResolvedValue(undefined);
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.useRealTimers();
  setLang('en');
  Reflect.deleteProperty(navigator, 'share');
  Reflect.deleteProperty(navigator, 'canShare');
});

describe('sauvegarde en un geste', () => {
  const send = async () => user.click(await screen.findByRole('button', { name: /save a backup/i }));
  it('un toucher ouvre le partage avec le fichier complet, puis le rappel disparaît', async () => {
    phone();
    const repo = await setup();
    mount(repo);
    await send();
    await waitFor(() => expect(reminder()).toBeNull());
    const file = share.mock.calls[0]![0].files![0]!;
    expect(file.name).toBe(`wegogym-backup-${SUN}.json`);
    expect(JSON.parse(await file.text()).sessions).toHaveLength(5);
    expect(URL.createObjectURL).not.toHaveBeenCalled();
    expect(await lastBackup(repo)).not.toBeNull();
  });
  it('Chrome refuse le .json : le même contenu part en .txt', async () => {
    phone((f) => f.type === 'text/plain');
    mount(await setup());
    await send();
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(share.mock.calls[0]![0].files![0]).toMatchObject({ name: `wegogym-backup-${SUN}.txt`, type: 'text/plain' });
  });
  it('partage refermé : rien n’est noté comme sauvegardé', async () => {
    phone();
    share.mockRejectedValue(new DOMException('x', 'AbortError'));
    const repo = await setup();
    mount(repo);
    await send();
    await waitFor(() => expect(screen.getByRole('button', { name: /save a backup/i })).toBeEnabled());
    expect(reminder()).not.toBeNull();
    expect(await lastBackup(repo)).toBeNull();
  });
  it('fichier trop long à préparer : un second toucher suffit ; nouveau refus : téléchargement', async () => {
    phone();
    share.mockRejectedValue(new DOMException('x', 'NotAllowedError'));
    const repo = await setup();
    mount(repo);
    await send();
    await user.click(await screen.findByRole('button', { name: 'Send it' }));
    await waitFor(() => expect(reminder()).toBeNull());
    expect(share).toHaveBeenCalledTimes(2);
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect(await lastBackup(repo)).not.toBeNull();
  });
  it('la clé Claude ne part jamais avec', async () => {
    phone();
    const repo = await setup();
    await repo.setSetting('ai', { key: `sk-ant-${'z'.repeat(40)}`, on: true, model: 'claude-sonnet-5-6' });
    mount(repo);
    await send();
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    expect(await share.mock.calls[0]![0].files![0]!.text()).not.toContain('sk-ant-');
  });
});

describe('restauration', () => {
  const pick = async (file: File) => user.upload(await screen.findByLabelText('Backup file'), file);
  it('accepte le .txt envoyé par Chrome', async () => {
    const from = await setup(3);
    const repo = freshRepo();
    mount(repo, '#/settings');
    await pick(new File([await from.exportBackup()], 'wegogym-backup.txt', { type: 'text/plain' }));
    await user.click(await screen.findByRole('button', { name: 'Replace my data' }));
    await waitFor(async () => expect(await repo.listSessions()).toHaveLength(3));
  });
  it('fichier illisible (resté sur Drive sans réseau) : on le dit', async () => {
    mount(await setup(0), '#/settings');
    const file = new File(['{}'], 'b.json', { type: 'application/json' });
    file.text = () => Promise.reject(new DOMException('x', 'NotReadableError'));
    await pick(file);
    expect(await screen.findByText(/this file cannot be read/i)).toBeVisible();
  });
});

describe('bilan et stagnation', () => {
  it('le dimanche, l’accueil propose le bilan de la semaine, avec une seule chose à améliorer', async () => {
    mount(await setup());
    await user.click(await screen.findByRole('link', { name: /week in review/i }));
    expect(await screen.findByRole('heading', { level: 1, name: 'Jun 1 – 7' })).toBeVisible();
    expect(within(screen.getByRole('region', { name: 'For next week' })).getByText(/^Bench press: Try 5 to 6 reps/)).toBeVisible();
    expect(screen.queryByRole('link', { name: 'Next week' })).toBeNull();
  });
  it('en semaine, pas de carte, mais le bilan reste à un toucher', async () => {
    vi.setSystemTime(new Date('2026-06-10T10:00:00'));
    mount(await setup());
    expect(await screen.findByRole('link', { name: 'Review' })).toBeVisible();
    expect(screen.queryByRole('link', { name: /week in review/i })).toBeNull();
  });
  it('adresse illisible ou future : la semaine en cours', async () => {
    mount(await setup(), '#/week/2099-13-99');
    expect(await screen.findByRole('heading', { level: 1, name: 'Jun 1 – 7' })).toBeVisible();
  });
  it('exo bloqué : signalé sur l’accueil et sur sa fiche', async () => {
    mount(await setup());
    await user.click(await screen.findByRole('link', { name: /bench press.*no progress for 4 workouts/i }));
    expect(await screen.findByRole('region', { name: 'Stuck' })).toHaveTextContent('Try 5 to 6 reps, around 62.5 kg');
  });
});

describe('accueil à la main', () => {
  it('masquer et déplacer un bloc ; gardé à la prochaine ouverture ; retour à l’origine', async () => {
    const repo = await setup();
    const view = mount(repo);
    await user.click(await screen.findByRole('link', { name: /edit my home screen/i }));
    await user.click(await screen.findByRole('checkbox', { name: 'Stuck exercises' }));
    for (let i = 0; i < 3; i++) await user.click(screen.getByRole('button', { name: 'Move Meals up' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Move Meals up' })).toBeDisabled());
    view.unmount();
    mount(repo);
    await screen.findByRole('link', { name: /edit my home screen/i });
    expect(screen.queryByRole('heading', { name: 'Stuck exercises' })).toBeNull();
    const regions = screen.getAllByRole('region').map((x) => x.getAttribute('aria-label'));
    expect(regions.indexOf('Meals')).toBeLessThan(regions.indexOf('This week'));
    await user.click(screen.getByRole('link', { name: /edit my home screen/i }));
    await user.click(await screen.findByRole('button', { name: 'Back to the original order' }));
    await waitFor(() => expect(screen.getByRole('checkbox', { name: 'Stuck exercises' })).toBeChecked());
    expect(screen.queryByRole('button', { name: 'Back to the original order' })).toBeNull();
  });
  it('deux touchers avant que le premier soit enregistré : les deux comptent', async () => {
    const repo = await setup(0);
    const real = repo.setSetting;
    vi.spyOn(repo, 'setSetting').mockImplementation(async (k, v) => { await new Promise((r) => setTimeout(r, 40)); await real(k, v); });
    mount(repo, '#/home');
    const up = await screen.findByRole('button', { name: 'Move Meals up' });
    fireEvent.click(up);
    fireEvent.click(up);
    await waitFor(() => expect(screen.getAllByRole('checkbox').map((x) => x.textContent).indexOf('Meals')).toBe(1));
  });
  it('base occupée : le changement ne s’affiche qu’une fois enregistré, jamais avant', async () => {
    const repo = await setup(0);
    let write = () => {};
    const real = repo.setSetting;
    vi.spyOn(repo, 'setSetting').mockImplementation((k, v) => new Promise((done) => { write = () => void real(k, v).then(done); }));
    mount(repo, '#/home');
    await user.click(await screen.findByRole('button', { name: 'Move Meals up' }));
    const rows = () => screen.getAllByRole('checkbox').map((x) => x.textContent);
    expect(rows().indexOf('Meals')).toBe(3);
    write();
    await waitFor(() => expect(rows().indexOf('Meals')).toBe(2));
    expect(await repo.getSetting<{ order: string[] }>('home', { order: [] })).toMatchObject({ order: expect.arrayContaining(['meals']) });
  });
});

describe('blocs du bas de l’accueil', () => {
  it('chaque bloc a son titre et sa propre information', async () => {
    const repo = await setup();
    await repo.saveRun({ id: 'r1', date: SUN, distanceKm: 6.4, durationMin: 38, note: null } as Run);
    await repo.saveRun({ id: 'r2', date: addDays(SUN, -8), distanceKm: 5, durationMin: 30, note: null } as Run);
    for (const [i, kg] of [82, 81.4, 81].entries()) await repo.saveBody({ id: `body-${addDays(SUN, -40 + i * 20)}`, date: addDays(SUN, -40 + i * 20), weightKg: kg, parts: {} });
    mount(repo);
    expect(await screen.findByRole('region', { name: 'Meals' })).toBeInTheDocument();
    const run = screen.getByRole('region', { name: 'Running' });
    expect(run).toHaveTextContent('Running6.4 km'); // la semaine en cours seulement
    expect(run.querySelectorAll('.line-weeks i')).toHaveLength(8);
    const body = screen.getByRole('link', { name: /^Body weight\s*81\s*kg/ });
    expect(body).toHaveAttribute('href', '#/body');
    expect(body.querySelector('svg path')).not.toBeNull();
    const last = screen.getByRole('region', { name: 'Last workout' });
    expect(last).toHaveTextContent('1 sets · 0.5 t');
    expect(last.querySelectorAll('.figure img')).toHaveLength(1);
    expect(screen.getByRole('link', { name: 'See the workout' })).toHaveAttribute('href', '#/history/s0');
  });
  it('rien de noté : pas de courbe ni de barres inventées', async () => {
    mount(await setup(0));
    const run = await screen.findByRole('region', { name: 'Running' });
    expect(run).toHaveTextContent('Running0/2');
    expect(run.querySelectorAll('.line-weeks i')).toHaveLength(0);
    const body = screen.getByRole('link', { name: /^Body weight\s*Add$/ });
    expect(body).toHaveAttribute('href', '#/body');
    expect(body.querySelector('.line-curve')).toBeNull();
    expect(screen.queryByRole('heading', { name: /^Last workout/ })).toBeNull();
  });
  it('le + de la course ouvre la saisie, et le total de la semaine suit', async () => {
    const repo = await setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: 'Log a run' }));
    await user.type(screen.getByLabelText('Distance in kilometres'), '7,5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Running' })).toHaveTextContent('Running7.5 km'));
  });
});

describe('couleur des playlists', () => {
  const colors = (el: Element) => [...el.querySelectorAll('.plate')].map((x) => x.className);
  it('choisie depuis le menu, elle suit la séance partout, carnets compris', async () => {
    const repo = await seededRepo();
    mount(repo, '#/playlists');
    await user.click(await screen.findByRole('button', { name: 'Actions for PEKDO' }));
    await user.click(screen.getByRole('button', { name: 'Orange' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect((await repo.listPlaylists()).filter((p) => p.color).map((p) => [p.name, p.color])).toEqual([['PEKDO', 'orange']]);
    expect(colors(document.body)).toEqual(['plate c-orange']);
    window.location.hash = '#/history';
    const chip = await screen.findByRole('button', { name: 'PEKDO' });
    expect(colors(chip)).toEqual(['plate c-orange']);
    const rows = [...document.querySelectorAll('.lines a.line')];
    for (const r of rows) expect(colors(r)).toEqual(/PEKDO/.test(r.textContent!) ? ['plate c-orange'] : []);
  });
  it('dans la playlist : nom et couleur ensemble, puis enlevée', async () => {
    const repo = await seededRepo();
    const id = (await repo.listPlaylists()).find((p) => p.name === 'PEKDO')!.id;
    const color = async () => (await repo.listPlaylists()).find((p) => p.id === id)!.color;
    mount(repo, `#/playlists/${id}`);
    await user.click(await screen.findByRole('button', { name: 'Color' }));
    await user.click(screen.getByRole('button', { name: 'Green' }));
    expect(screen.getByRole('button', { name: 'Green' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await color()).toBe('green'));
    await user.click(screen.getByRole('button', { name: 'Name and color' }));
    await user.click(screen.getByRole('button', { name: 'No color' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await color()).toBeUndefined());
  });
  it('gardée par la sauvegarde ; une couleur inconnue est refusée, un ancien fichier reste lisible', async () => {
    const repo = await seededRepo();
    const [first] = await repo.listPlaylists();
    await repo.savePlaylist({ ...first!, color: 'pink' });
    const file = JSON.parse(await repo.exportBackup());
    const other = freshRepo();
    expect((await other.importBackup(JSON.stringify(file), 'replace')).ok).toBe(true);
    expect((await other.listPlaylists()).find((p) => p.id === first!.id)!.color).toBe('pink');
    const at = file.playlists.findIndex((p: { id: string }) => p.id === first!.id);
    file.playlists[at].color = 'url(x)';
    expect((await other.importBackup(JSON.stringify(file), 'replace')).ok).toBe(false);
    delete file.playlists[at].color;
    expect((await other.importBackup(JSON.stringify({ ...file, version: 10 }), 'replace')).ok).toBe(true);
    expect((await other.listPlaylists()).find((p) => p.id === first!.id)!.color).toBeUndefined();
  });
});
