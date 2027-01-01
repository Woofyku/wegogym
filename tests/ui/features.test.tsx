// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addSlot, newPlaylist } from '../../src/domain/playlist-editor';
import { addDays, setTemplateDay } from '../../src/domain/planning';
import { weekStartOf } from '../../src/domain/stats';
import type { Repo } from '../../src/data/repo';
import { lookOf } from '../../src/domain/palette';
import { setLang } from '../../src/i18n';
import { applyLastLook, applyLook } from '../../src/ui/lib/settings';
import { analyzeMeal, checkKey } from '../../src/data/claude';
import { findProduct } from '../../src/data/openfoodfacts';
import { shrinkPhoto } from '../../src/ui/lib/photo';
import { toISODate, todayISO } from '../../src/ui/lib/time';
import { mkSession, mkSet } from '../helpers/factories';
import { JPEG } from '../helpers/images';
import { freshRepo, logSet, mount, setChips } from '../helpers/ui';

// jsdom ne sait pas décoder une image : la vraie réduction est vérifiée dans les tests e2e
vi.mock('../../src/ui/lib/photo', async (real) => ({ ...(await real<object>()), shrinkPhoto: vi.fn() }));
vi.mock('../../src/data/claude', async (real) => ({ ...(await real<object>()), analyzeMeal: vi.fn(), checkKey: vi.fn() }));
vi.mock('../../src/data/openfoodfacts', () => ({ findProduct: vi.fn(), productPhoto: vi.fn(async () => null) }));

const AT = '2026-01-01T00:00:00.000Z';
const BENCH = 'lib-bench-press';
const ROW = 'lib-seated-row';

/** Un programme prévu tous les jours (développé couché à la barre, tirage) et `past` séances déjà faites. */
async function setup(past = 1): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const ex = await repo.listExercises();
  let p = newPlaylist('pl-1', 'Push', AT);
  for (const id of [BENCH, ROW]) {
    const r = addSlot(p, ex, id, {}, AT);
    if (!r.ok) throw new Error(r.error);
    p = r.playlist;
  }
  await repo.savePlaylist(p);
  let plan = await repo.getPlan();
  for (let d = 0; d < 7; d++) plan = setTemplateDay(plan, d, ['pl-1']);
  await repo.savePlan(plan);
  for (let i = 0; i < past; i++) {
    const s = mkSession(`ses-${i}`, `2026-03-0${i + 1}`, [BENCH], { playlistId: 'pl-1', title: 'Push', startedAt: `2026-03-0${i + 1}T10:00:00.000Z`, endedAt: `2026-03-0${i + 1}T11:00:00.000Z` });
    await repo.saveSession({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 8, weight: 60 }), mkSet({ reps: 6, weight: 70 })] })) });
  }
  return repo;
}
const user = userEvent.setup();
/** Valide la série telle qu'elle est proposée. */
const log = async (what: string) => user.click(await screen.findByRole('button', { name: `Log ${what}` }));
const goTo = async (name: string) => {
  await user.click(screen.getByRole('tab', { name: new RegExp(name) }));
  await screen.findByRole('heading', { name });
};
async function openWorkout(repo: Repo) {
  mount(repo);
  await user.click(await screen.findByRole('button', { name: /start workout/i }));
  await screen.findByRole('heading', { name: 'Bench press' });
}

afterEach(() => vi.restoreAllMocks());

describe('la dernière fois, déjà réglée', () => {
  it('chaque série part de la même série de la dernière fois : un toucher la valide', async () => {
    const repo = await setup();
    await openWorkout(repo);
    expect(setChips().filter((c) => c.startsWith('Set'))).toEqual(['Set 1', 'Set 2']); // autant que la dernière fois
    await log('8 × 60');
    await log('6 × 70');
    await waitFor(async () => {
      const s = (await repo.listSessions()).find((x) => x.endedAt === null)!;
      expect(s.exercises[0]!.sets.map((x) => [x.reps, x.weight])).toEqual([[8, 60], [6, 70]]);
    });
    expect(screen.queryByText(/new best/i)).toBeNull(); // refaire pareil n'est pas un record
  });
  it('trois séries prévues au plus, dégressives non comptées ; la suivante s’ajoute d’un toucher', async () => {
    const repo = await setup(0);
    const s = mkSession('ses-long', '2026-03-01', [BENCH, ROW], { playlistId: 'pl-1', endedAt: '2026-03-01T11:00:00.000Z' });
    const work = (n: number, drop = false) => Array.from({ length: n }, () => mkSet({ reps: 17, weight: 14, drop }));
    await repo.saveSession({ ...s, exercises: s.exercises.map((e, i) => ({ ...e, sets: i === 0 ? work(6) : [...work(2), ...work(2, true)] })) });
    await openWorkout(repo);
    expect(setChips()).toEqual(['Set 1', 'Set 2', 'Set 3']);
    for (let i = 0; i < 3; i++) await logSet(user, '17', '14');
    expect(await screen.findByRole('button', { name: 'Next exercise' })).toBeInTheDocument();
    expect(setChips()).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Set' }));
    expect(setChips()).toHaveLength(4);
    await goTo('Seated row');
    expect(setChips()).toEqual(['Set 1', 'Set 2']);
  });
  it('warm-up : ni le poids de la dernière fois, ni un cran choisi d’avance', async () => {
    await openWorkout(await setup());
    await goTo('Seated row');
    await user.click(screen.getByRole('button', { name: 'Warm-up' }));
    await screen.findByRole('group', { name: 'Warm-up' });
    const kg = screen.getByRole('spinbutton', { name: 'Weight in kilograms' });
    expect(kg).toHaveAttribute('aria-valuetext', '–');
    expect(screen.getByRole('button', { name: 'Log 10 reps' })).toBeInTheDocument();
    kg.focus();
    await user.keyboard('{ArrowUp}');
    expect(screen.getByRole('button', { name: /^Log 10 × \d/ })).toBeInTheDocument();
  });
  it('poids changé aujourd’hui : la série suivante part de celui-ci', async () => {
    await openWorkout(await setup());
    await logSet(user, '10', '50');
    expect(await screen.findByRole('button', { name: 'Log 10 × 50' })).toBeInTheDocument();
  });
});

describe('disques', () => {
  it('on charge la barre disque par disque ; un disque touché s’enlève ; la barre choisie est retenue', async () => {
    const repo = await setup();
    await openWorkout(repo);
    expect(await screen.findByRole('group', { name: 'Each side: 20 kilograms' })).toBeInTheDocument(); // 60 kg la dernière fois
    await user.click(screen.getByRole('button', { name: 'Add 10 kg on each side' }));
    expect(screen.getByRole('group', { name: 'Each side: 20 + 10 kilograms' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Total: 80 kilograms. Type another' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove 20 kg on each side' }));
    expect(screen.getByRole('button', { name: 'Log 8 × 40' })).toBeInTheDocument();
    // une autre barre : les disques restent, le total suit
    await user.click(screen.getByRole('button', { name: 'Bar: 20 kilograms. Change' }));
    await user.click(await screen.findByRole('button', { name: '15 kg' }));
    expect(await screen.findByRole('group', { name: 'Each side: 10 kilograms' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Log 8 × 35' })).toBeInTheDocument();
    await waitFor(async () => expect(await repo.getSetting('bars', {})).toEqual({ barbell: 15 }));
  });
  it('pas de disques sur une poulie : sa pile de plaques', async () => {
    await openWorkout(await setup());
    await goTo('Seated row');
    expect(screen.queryByRole('group', { name: 'Add on each side' })).toBeNull();
    expect(screen.getByRole('spinbutton', { name: 'Weight in kilograms' })).toBeInTheDocument();
  });
});

describe('records et 1RM', () => {
  it('une série plus lourde que jamais est fêtée, puis visible sur la fiche de l’exo', async () => {
    const repo = await setup();
    await openWorkout(repo);
    await logSet(user, '5', '75');
    const banner = await screen.findByText(/new best weight/i);
    expect(banner.closest('button')).toHaveTextContent('75 kgBefore: 70 kg · Estimated 1RM 87.5 kg');
    await user.click(banner);
    expect(screen.queryByText(/new best weight/i)).toBeNull();
    await act(async () => { window.location.hash = `#/exercises/${BENCH}`; });
    const best = (await screen.findByText('Best set')).parentElement!.parentElement!;
    expect(best).toHaveTextContent('Best set6×70'); // la séance en cours compte une fois terminée
    expect(best).toHaveTextContent('Estimated 1RM84 kg');
  });
});

describe('chronomètre', () => {
  it('lancé pour une série, il la mesure, puis compte le repos ; il tient d’un exo à l’autre et après fermeture', async () => {
    const repo = await setup();
    await openWorkout(repo);
    expect(screen.queryByRole('timer')).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Start the set' }));
    const watch = await screen.findByRole('timer');
    expect(watch).toHaveTextContent('Set 0:00Exercise 0:00');
    // 42 secondes plus tard, l'appli a été fermée entre-temps
    await waitFor(async () => expect((await repo.listSessions()).some((x) => x.timer?.phase === 'set')).toBe(true));
    const active = (await repo.listSessions()).find((x) => x.timer)!;
    cleanup();
    await repo.saveSession({ ...active, timer: { ...active.timer!, since: new Date(Date.parse(active.timer!.since) - 42_000).toISOString() } });
    mount(repo, `#/workout/${active.id}`);
    expect(await screen.findByRole('timer')).toHaveTextContent(/Set 0:4[2-9]/);
    await log('8 × 60');
    await waitFor(() => expect(screen.getByRole('timer')).toHaveTextContent(/Set 0:4\dRest 0:0\dExercise 0:[45]\d/));
    expect((await repo.listSessions()).find((x) => x.id === active.id)!.exercises[0]!.sets[0]!.seconds).toBeGreaterThanOrEqual(42);
    await goTo('Seated row');
    expect(screen.getByRole('timer')).toHaveTextContent('Rest');
  });
  it('coupé dans les réglages : ni bouton ni chrono, rien de mesuré', async () => {
    const repo = await setup();
    mount(repo, '#/settings');
    const group = await screen.findByRole('group', { name: 'Stopwatch' });
    await user.click(within(group).getByRole('button', { name: 'Off' }));
    await waitFor(async () => expect(await repo.getSetting('stopwatch', true)).toBe(false));
    cleanup();
    await openWorkout(repo);
    expect(screen.queryByRole('button', { name: 'Start the set' })).toBeNull();
    await log('8 × 60');
    await screen.findByRole('button', { name: 'Set 1: 8 × 60' });
    expect(screen.queryByRole('timer')).toBeNull();
    expect((await repo.listSessions()).some((x) => x.timer)).toBe(false);
  });
});

describe('sauvegarde', () => {
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => undefined);
  });
  it('3 séances non sauvegardées : rappel, qui disparaît une fois le fichier téléchargé', async () => {
    const repo = await setup(3);
    mount(repo);
    const card = await screen.findByRole('region', { name: 'Backup reminder' });
    expect(card).toHaveTextContent('3 workouts not backed up yet');
    await user.click(within(card).getByRole('button', { name: /save a backup/i }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Backup reminder' })).toBeNull());
    expect(URL.createObjectURL).toHaveBeenCalledOnce();
    expect((await repo.getSetting<{ lastAt: string | null }>('backup', { lastAt: null })).lastAt).not.toBeNull();
  });
  it('« Later » le range ; pas de rappel sous 3 séances', async () => {
    const view = mount(await setup(3));
    await user.click(await screen.findByRole('button', { name: 'Later' }));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Backup reminder' })).toBeNull());
    view.unmount();
    mount(await setup(2));
    await screen.findByRole('button', { name: /start workout/i });
    expect(screen.queryByRole('region', { name: 'Backup reminder' })).toBeNull();
  });
  it('demande au téléphone de protéger les données dès qu’une séance existe', async () => {
    const persist = vi.fn(async () => true);
    Object.defineProperty(navigator, 'storage', { configurable: true, value: { persisted: async () => false, persist } });
    mount(await setup(1));
    await waitFor(() => expect(persist).toHaveBeenCalled());
    Reflect.deleteProperty(navigator, 'storage');
  });
});

describe('poids du corps', () => {
  it('ajoute une mesure, la retrouve à l’accueil, la complète le même jour, la supprime', async () => {
    const repo = await setup();
    mount(repo);
    await user.click(await screen.findByRole('link', { name: /^body weight/i }));
    await user.click(await screen.findByRole('button', { name: /add my weight/i }));
    await user.type(await screen.findByLabelText('Body weight in kilograms'), '78,5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.listBody()).toMatchObject([{ date: todayISO(), weightKg: 78.5 }]));
    await user.click(screen.getByRole('button', { name: 'Add' }));
    await user.type(await screen.findByRole('textbox', { name: 'Waist' }), '82');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.listBody()).toMatchObject([{ weightKg: 78.5, parts: { waist: 82 } }]));
    await act(async () => { window.location.hash = '#/'; });
    expect(await screen.findByRole('link', { name: /^Body weight\s*78\.5\s*kg/ })).toHaveAttribute('href', '#/body');
    await act(async () => { window.location.hash = '#/body'; });
    await user.click(await screen.findByRole('button', { name: /^delete /i }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect(await repo.listBody()).toEqual([]));
  });
  it('refuse une valeur absurde', async () => {
    mount(await setup(), '#/body');
    await user.click(await screen.findByRole('button', { name: /add my weight/i }));
    await user.type(await screen.findByLabelText('Body weight in kilograms'), '7850');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/between 20 and 400/);
  });
});

describe('bilan du mois', () => {
  it('totaux, muscles, muscles oubliés et navigation', async () => {
    const repo = await setup(3);
    await repo.saveSession({ ...mkSession('ses-feb', '2026-02-10', [BENCH], { playlistId: 'pl-1', startedAt: '2026-02-10T10:00:00.000Z', endedAt: '2026-02-10T11:00:00.000Z' }) });
    mount(repo, '#/month/2026-03');
    expect(await screen.findByRole('heading', { name: 'March 2026' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Totals' })).toHaveTextContent('3workouts (+2)6sets2.7 tvolume (+176%)');
    expect(screen.getByRole('region', { name: 'Not trained this month' })).toHaveTextContent(/upper back|lats/i);
    // les mois où il s'est passé quelque chose, et eux seuls
    const months = screen.getByRole('navigation', { name: 'Months' });
    expect(within(months).getAllByRole('link').map((a) => a.textContent)).toEqual(['Feb', 'Mar']);
    expect(within(months).getByRole('link', { name: 'March 2026' })).toHaveAttribute('aria-current', 'page');
    expect(screen.getByRole('img', { name: /Chest, 6 sets/ })).toBeInTheDocument();
    await user.click(within(months).getByRole('link', { name: 'February 2026' }));
    expect(await screen.findByRole('heading', { name: 'February 2026' })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Totals' })).toHaveTextContent('1workout2sets');
  });
  it('mois sans rien : pas d’histoire à regarder ni d’image à partager', async () => {
    mount(await setup(1), '#/month/2026-04');
    expect(await screen.findByText(/no workout this month/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Play this month' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Share this month' })).toBeNull();
  });
  it('adresse bricolée : retombe sur le dernier mois actif', async () => {
    mount(await setup(1), '#/month/%3Cscript%3E');
    expect(await screen.findByRole('heading', { name: 'March 2026' })).toBeInTheDocument();
  });
});

describe('mois en story', () => {
  it('avance, revient, se ferme sur le mois', async () => {
    mount(await setup(3), '#/month/2026-03');
    await user.click(await screen.findByRole('link', { name: 'Play this month' }));
    const story = await screen.findByRole('region', { name: 'March 2026 in review' });
    expect(story).toHaveTextContent(/workouts in March/);
    expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(story).toHaveTextContent(/setsMostly chest/);
    await user.keyboard('{ArrowLeft}');
    expect(story).toHaveTextContent(/workouts in March/);
    for (let i = 0; i < 12 && screen.queryByRole('button', { name: 'Next page' }); i++) await user.click(screen.getByRole('button', { name: 'Next page' }));
    expect(story).toHaveTextContent('3 workouts6 sets2.7 tonnes');
    expect(within(story).getByRole('button', { name: 'Share this month' })).toBeEnabled();
    await user.click(screen.getByRole('button', { name: 'Play again' }));
    expect(story).toHaveTextContent(/workouts in March/);
    await user.keyboard('{Escape}');
    expect(await screen.findByRole('heading', { name: 'March 2026' })).toBeInTheDocument();
  });
  it.each(['#/month/2026-07/story', '#/month/%3Cscript%3E/story'])('%s : rien à raconter, retour à la page du mois', async (hash) => {
    mount(await setup(1), hash);
    await waitFor(() => expect(window.location.hash).not.toMatch(/story/));
    expect(await screen.findByRole('heading', { level: 1 })).toHaveTextContent(/2026/);
  });
});

describe('choisir ses muscles', () => {
  const zone = (name: string) => screen.findByRole('button', { name });
  it('deux muscles : les exos connus, une séance sans playlist', async () => {
    const repo = await setup(2);
    mount(repo, '#/muscles');
    expect(screen.queryByRole('button', { name: /^Start/ })).toBeNull();
    await user.click(await zone('Chest'));
    await user.click(await zone('Back'));
    expect(await screen.findByRole('heading', { name: 'Back / Chest' })).toBeInTheDocument();
    expect(await zone('Chest')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: 'Bench press' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Seated row' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Remove Seated row' }));
    expect(screen.queryByRole('link', { name: 'Seated row' })).toBeNull();
    const before = screen.getAllByRole('link').map((a) => a.getAttribute('aria-label'));
    await user.click(screen.getByRole('button', { name: 'Another exercise instead of Bench press' }));
    const after = screen.getAllByRole('link').map((a) => a.getAttribute('aria-label'));
    expect(after).toHaveLength(before.length);
    expect(after).not.toContain('Bench press');
    await user.click(screen.getByRole('button', { name: /^Start/ }));
    await waitFor(async () => {
      const s = (await repo.listSessions()).find((x) => x.startedAt && !x.endedAt);
      expect(s).toMatchObject({ playlistId: null, title: 'Back / Chest' });
      expect(s!.exercises).toHaveLength(after.filter(Boolean).length - 1); // sans le bouton de retour
    });
    expect((await repo.listPlaylists()).map((p) => p.id)).toEqual(['pl-1']);
  });
  it('gardée en playlist, puis plus aucun muscle : la liste se vide', async () => {
    const repo = await setup(1);
    mount(repo, '#/muscles');
    await user.click(await zone('Triceps'));
    await user.click(screen.getByRole('button', { name: 'Save as playlist' }));
    await waitFor(async () => expect((await repo.listPlaylists()).map((p) => p.name).sort()).toEqual(['Push', 'Triceps']));
    cleanup();
    mount(repo, '#/muscles');
    await user.click(await zone('Triceps'));
    await user.click(await zone('Triceps'));
    expect(screen.queryByRole('button', { name: /^Start/ })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Pick my muscles' })).toBeInTheDocument();
  });
  it('accessible depuis « Choose another workout », même avec une seule playlist', async () => {
    mount(await setup(1));
    await user.click(await screen.findByRole('button', { name: 'Choose another workout' }));
    await user.click(await screen.findByRole('link', { name: 'Pick my muscles' }));
    expect(await screen.findByRole('heading', { name: 'Pick my muscles' })).toBeInTheDocument();
  });
});

describe('raccourci « Start workout »', () => {
  it('lance la séance prévue, puis reprend celle en cours au lieu d’en créer une autre', async () => {
    const repo = await setup();
    const view = mount(repo, '#/start');
    await screen.findByRole('heading', { name: 'Bench press' });
    view.unmount();
    await waitFor(async () => expect(await repo.listSessions()).toHaveLength(2));
    mount(repo, '#/start');
    await screen.findByRole('heading', { name: 'Bench press' });
    expect((await repo.listSessions()).filter((s) => s.date === toISODate(new Date()))).toHaveLength(1);
  });
  it('rien de prévu : ouvre les playlists', async () => {
    const repo = freshRepo();
    await repo.ensureLibrary();
    mount(repo, '#/start');
    expect(await screen.findByRole('heading', { name: 'Playlists' })).toBeInTheDocument();
  });
});

describe('langue et apparence', () => {
  afterEach(() => {
    localStorage.clear();
    setLang('en');
  });
  it('le français se choisit dans les réglages, change tout de suite et reste au retour', async () => {
    const user = userEvent.setup();
    const repo = await setup();
    const view = mount(repo, '#/settings');
    await user.click(await screen.findByRole('button', { name: 'Français' }));
    expect(await screen.findByRole('heading', { name: 'Réglages' })).toBeInTheDocument();
    expect(document.documentElement.lang).toBe('fr');
    act(() => { window.location.hash = '#/'; });
    expect(await screen.findByRole('button', { name: /démarrer la séance/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Historique' })).toBeInTheDocument();
    view.unmount();
    setLang('en');
    mount(repo, '#/exercises/lib-bench-press');
    expect(await screen.findByText('Meilleure série')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Bench press' })).toBeInTheDocument(); // le nom des exos ne change pas
    // retour à l'anglais
    act(() => { window.location.hash = '#/settings'; });
    await user.click(await screen.findByRole('button', { name: 'English' }));
    expect(await screen.findByRole('heading', { name: 'Settings' })).toBeInTheDocument();
  });
  it('une erreur de la logique s’affiche en français', async () => {
    const user = userEvent.setup();
    const repo = await setup();
    await repo.setSetting('language', 'fr');
    mount(repo, '#/body');
    await user.click(await screen.findByRole('button', { name: /ajouter mon poids/i }));
    await user.type(screen.getByLabelText('Poids du corps en kilos'), '5');
    await user.click(screen.getByRole('button', { name: 'Enregistrer' }));
    expect(await screen.findByText('Le poids doit être entre 20 et 400 kg.')).toBeInTheDocument();
  });
  it('apparence claire par défaut ; le choix est gardé et relu avant le premier affichage', async () => {
    const user = userEvent.setup();
    const repo = await setup();
    mount(repo, '#/settings');
    expect(await screen.findByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.documentElement.dataset.theme).toBe('light');
    await user.click(screen.getByRole('button', { name: 'Night' }));
    expect(document.documentElement.dataset.theme).toBe('dark');
    await waitFor(async () => expect(await repo.getSetting('theme', null)).toBe('dark'));
    document.documentElement.dataset.theme = 'light';
    applyLastLook();
    expect(document.documentElement.dataset.theme).toBe('dark');
    localStorage.setItem('wegogym-look', '<img> nope');
    applyLastLook();
    expect([document.documentElement.lang, document.documentElement.dataset.theme]).toEqual(['en', 'light']);
  });
  it('couleur d’accent : un toucher change toute la page, il est gardé et relu avant le premier affichage', async () => {
    const user = userEvent.setup();
    const repo = await setup();
    const { style, dataset } = document.documentElement;
    mount(repo, '#/settings');
    const looks = await screen.findByRole('group', { name: 'Colors' });
    const pick = (name: string) => within(looks).getByRole('button', { name });
    expect(pick('Orange')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.queryByRole('slider', { name: 'My color' })).toBeNull();

    await user.click(pick('Green'));
    await waitFor(() => expect(pick('Green')).toHaveAttribute('aria-pressed', 'true'));
    expect([style.getPropertyValue('--l-now'), style.getPropertyValue('--d-play')]).toEqual([lookOf('green').light.now, lookOf('green').play]);
    expect(await repo.getSetting('accent', null)).toBe('green');

    // sa propre couleur part de celle qui est en place, puis se règle à la glissière
    await user.click(pick('My color'));
    const slider = await screen.findByRole('slider', { name: 'My color' });
    expect(Number((slider as HTMLInputElement).value)).toBeGreaterThan(135);
    expect(Number((slider as HTMLInputElement).value)).toBeLessThan(155);
    fireEvent.change(slider, { target: { value: '330' } });
    expect(slider).toHaveValue('330'); // sans attendre l'enregistrement
    await waitFor(() => expect(style.getPropertyValue('--l-now')).toBe(lookOf('hue-330').light.now));
    // une autre couleur pour voir, et on retrouve sa couleur
    await user.click(pick('Blue'));
    await waitFor(() => expect(dataset.palette).toBe('blue'));
    await user.click(pick('My color'));
    await waitFor(async () => expect(await repo.getSetting('accent', null)).toBe('hue-330'));

    // au lancement suivant : avant même d'ouvrir la base
    await waitFor(() => expect(localStorage.getItem('wegogym-look')).toBe('en light hue-330'));
    applyLook({ language: 'en', theme: 'light', palette: 'orange' });
    expect(style.getPropertyValue('--l-now')).toBe('');
    localStorage.setItem('wegogym-look', 'en light hue-330');
    applyLastLook();
    expect(style.getPropertyValue('--l-now')).toBe(lookOf('hue-330').light.now);
    localStorage.setItem('wegogym-look', 'en light'); // écrit par une version d'avant les thèmes
    applyLastLook();
    expect(dataset.palette).toBe('orange');
  });
  it('un thème choisi avant le crème ne suit pas : tout le monde commence en orange', async () => {
    const repo = await setup();
    await repo.setSetting('palette', 'ocean');
    localStorage.setItem('wegogym-look', 'en light ocean');
    applyLastLook();
    expect(document.documentElement.dataset.palette).toBe('orange');
    mount(repo, '#/settings');
    expect(await screen.findByRole('button', { name: 'Orange' })).toHaveAttribute('aria-pressed', 'true');
  });
  it('des réglages abîmés dans la base reviennent aux valeurs par défaut', async () => {
    const repo = await setup();
    await repo.setSetting('accent', 'red;}');
    await repo.setSetting('language', 'xx');
    await repo.setSetting('theme', 42);
    mount(repo, '#/settings');
    expect(await screen.findByRole('button', { name: 'English' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Light' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('button', { name: 'Orange' })).toHaveAttribute('aria-pressed', 'true');
  });
});

describe('journal des repas', () => {
  const photo = () => new File([JPEG.slice()], 'p.jpg', { type: 'image/jpeg' });
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.mocked(shrinkPhoto).mockResolvedValue(JPEG);
  });

  it('depuis l’accueil : une photo, deux cases, enregistré ; le bilan suit', async () => {
    const repo = await setup();
    mount(repo);
    const card = await screen.findByRole('region', { name: 'Meals' });
    expect(within(card).queryByRole('button', { name: /edit the/i })).toBeNull();
    expect(within(card).getByRole('button', { name: 'Photograph a meal' })).toBeEnabled();
    await user.upload(screen.getByLabelText('Camera'), photo());
    const sheet = await screen.findByRole('dialog', { name: 'New meal' });
    expect(within(sheet).getByAltText('Photo of the meal')).toBeInTheDocument();
    expect(within(sheet).queryByRole('textbox', { name: /name/i })).not.toHaveFocus(); // pas de clavier devant la photo
    await user.click(within(sheet).getByRole('button', { name: 'Protein' }));
    await user.click(within(sheet).getByRole('button', { name: 'Vegetables' }));
    await user.click(within(sheet).getByRole('button', { name: 'Vegetables' })); // changé d'avis
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    // la ligne compte le repas et montre sa photo
    expect(await within(card).findByRole('link', { name: /^Meals\s*1 meal$/ })).toHaveAttribute('href', '#/meals');
    await waitFor(() => expect(card.querySelectorAll('.line-shots img')).toHaveLength(1));
    const [m] = await repo.listMeals();
    expect(m).toMatchObject({ date: todayISO(), tags: ['protein'], name: null });
    expect([...(await repo.getImage(m!.imageId!))!.data]).toEqual([...JPEG]);
  });

  it('un repas nommé se rajoute d’un geste ; modifier, puis supprimer', async () => {
    const repo = await setup();
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: /without a photo/i }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Add a photo or tick at least one box.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Protein' }));
    await user.type(screen.getByLabelText(/usual meal name/i), 'Skyr');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: 'Add Skyr now' }));
    await waitFor(async () => expect((await repo.listMeals()).map((m) => [m.name, m.tags])).toEqual([['Skyr', ['protein']], ['Skyr', ['protein']]]));
    await waitFor(() => expect(screen.getAllByRole('button', { name: /edit the .* meal, Skyr, Protein/i })).toHaveLength(2));
    await user.click(screen.getAllByRole('button', { name: /edit the .* meal/i })[0]!);
    await user.click(await screen.findByRole('button', { name: 'Carbs' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await user.click(await screen.findByRole('button', { name: /edit the .* meal, Skyr, Protein · Carbs/i }));
    await user.click(await screen.findByRole('button', { name: 'Delete this meal' }));
    await user.click(await screen.findByRole('button', { name: 'Delete' }));
    await waitFor(async () => expect((await repo.listMeals()).map((m) => m.tags)).toEqual([['protein']]));
  });

  it('semaines passées : les repas à côté de la séance et du poids du jour', async () => {
    const repo = await setup();
    const day = addDays(weekStartOf(todayISO()), -7);
    await repo.saveMeal({ id: 'm', date: day, time: '12:00', tags: ['veg'], name: null, imageId: null, detail: null, product: null });
    await repo.saveSession(mkSession('ses-x', day, [BENCH], { title: 'Push day', startedAt: `${day}T10:00:00.000Z`, endedAt: `${day}T11:00:00.000Z` }));
    await repo.saveBody({ id: `body-${day}`, date: day, weightKg: 78.5, parts: {} });
    mount(repo, '#/meals');
    expect(await screen.findByRole('button', { name: 'Next week' })).toBeDisabled();
    await user.click(screen.getByRole('button', { name: 'Previous week' }));
    await user.click(within(screen.getByRole('group', { name: 'Day' })).getAllByRole('button')[1]!); // lundi
    expect(await screen.findByRole('button', { name: /edit the 12:00 meal, Vegetables/i })).toBeInTheDocument();
    expect(screen.getByText('Push day')).toBeInTheDocument();
    expect(screen.getByText('78.5 kg')).toBeInTheDocument();
  });

  it('photo illisible ou téléphone plein : un message, rien de perdu à l’écran', async () => {
    const repo = await setup();
    mount(repo, '#/meals');
    vi.mocked(shrinkPhoto).mockRejectedValueOnce(new Error('nope'));
    await user.upload(await screen.findByLabelText('Gallery'), photo());
    expect(await screen.findByText('This photo could not be read.')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    await user.upload(screen.getByLabelText('Gallery'), photo());
    const sheet = await screen.findByRole('dialog', { name: 'New meal' });
    vi.spyOn(repo, 'saveMeal').mockRejectedValueOnce(new DOMException('full', 'QuotaExceededError'));
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    expect(await screen.findByText(/out of space/i)).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: 'New meal' })).toBeInTheDocument();
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.listMeals()).toHaveLength(1));
  });

  it('une photo de la galerie prise hier garde son jour et son heure', async () => {
    const repo = await setup();
    mount(repo, '#/meals');
    const at = new Date(Date.now() - 86_400_000);
    at.setHours(12, 34, 0, 0);
    await user.upload(await screen.findByLabelText('Gallery'), new File([JPEG.slice()], 'p.jpg', { type: 'image/jpeg', lastModified: at.getTime() }));
    await user.click(within(await screen.findByRole('dialog')).getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.listMeals()).toMatchObject([{ date: toISODate(at), time: '12:34' }]));
  });
});

describe('analyse des photos par Claude', () => {
  const KEY = `sk-ant-${'k'.repeat(30)}`;
  const GUESS = {
    name: 'Poulet riz', tags: ['protein' as const, 'carbs' as const],
    detail: { foods: [{ name: 'poulet', produce: false }, { name: 'riz', produce: false }], sources: ['meat' as const], cooking: ['grilled' as const], size: 'normal' as const, origin: 'home' as const },
    portions: [{ ref: null, name: 'poulet', grams: 150, per100: { kcal: 165, protein: 31, carbs: 0, fat: 4 } }],
    question: { text: 'Il y a une sauce ?', answers: [{ label: 'Crème', adds: { name: 'sauce', produce: false, portion: { ref: null, name: 'sauce', grams: 30, per100: { kcal: 200, protein: 2, carbs: 4, fat: 20 } } } }, { label: 'Non', adds: null }] },
  };
  const photo = () => new File([JPEG.slice()], 'p.jpg', { type: 'image/jpeg' });
  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:x');
    URL.revokeObjectURL = vi.fn();
    vi.mocked(shrinkPhoto).mockResolvedValue(JPEG);
    vi.mocked(analyzeMeal).mockReset();
  });
  const withKey = async () => {
    const repo = await setup();
    await repo.setSetting('ai', { key: KEY, on: true, model: 'claude-sonnet-5-6' });
    return repo;
  };

  it('réglages : la clé est vérifiée, masquée, puis retirable', async () => {
    const repo = await setup();
    mount(repo, '#/settings');
    const box = await screen.findByLabelText('Claude key');
    expect(box).toHaveAttribute('type', 'password');
    const part = within(screen.getByRole('region', { name: 'Meal photo analysis' }));
    await user.type(box, 'bonjour');
    await user.click(part.getByRole('button', { name: 'Turn on' }));
    expect(await screen.findByText(/does not look like a Claude key/)).toBeInTheDocument();
    expect(checkKey).not.toHaveBeenCalled();
    await user.clear(box);
    await user.type(box, KEY);
    vi.mocked(checkKey).mockResolvedValueOnce({ ok: false, why: 'key' }).mockResolvedValueOnce({ ok: true, value: true });
    await user.click(part.getByRole('button', { name: 'Turn on' }));
    expect(await screen.findByText(/refused this key/)).toBeInTheDocument();
    expect(await repo.getSetting('ai', null)).toBeNull();
    await user.click(part.getByRole('button', { name: 'Turn on' }));
    expect(await part.findByRole('button', { name: 'Sonnet' })).toHaveAttribute('aria-pressed', 'true');
    expect(document.body.textContent).not.toContain(KEY);
    await user.click(part.getByRole('button', { name: 'Haiku' }));
    await waitFor(async () => expect(await repo.getSetting('ai', null)).toEqual({ key: KEY, on: true, model: 'claude-haiku-5-5' }));
    await user.click(part.getByRole('button', { name: 'Remove the key' }));
    await waitFor(async () => expect(await repo.getSetting('ai', null)).toMatchObject({ key: null, on: false }));
  });

  it('la photo remplit les cases et les aliments ; la réponse à la question ajoute la sauce', async () => {
    const repo = await withKey();
    vi.mocked(analyzeMeal).mockResolvedValue({ ok: true, value: GUESS });
    mount(repo);
    await user.upload(await screen.findByLabelText('Camera'), photo());
    const sheet = within(await screen.findByRole('dialog', { name: 'New meal' }));
    await waitFor(() => expect(sheet.getByRole('button', { name: 'Protein' })).toHaveAttribute('aria-pressed', 'true'));
    expect(vi.mocked(analyzeMeal).mock.calls[0]![0]).toMatchObject({ key: KEY, model: 'claude-sonnet-5-6', photo: JPEG });
    await user.click(sheet.getByRole('button', { name: 'Crème' }));
    await user.click(sheet.getByRole('button', { name: 'Remove riz' }));
    await user.click(sheet.getByRole('button', { name: 'Use the name Poulet riz' }));
    await user.click(sheet.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await repo.listMeals()).toMatchObject([{ name: 'Poulet riz', tags: ['protein', 'carbs'], detail: { foods: [{ name: 'poulet' }, { name: 'sauce' }], sources: ['meat'], size: 'normal' }, portions: [{ name: 'poulet', grams: 150 }, { name: 'sauce', grams: 30 }] }]));
  });

  it('ce que j’ai coché pendant l’analyse n’est pas écrasé', async () => {
    const repo = await withKey();
    let done!: (x: Awaited<ReturnType<typeof analyzeMeal>>) => void;
    vi.mocked(analyzeMeal).mockReturnValue(new Promise((r) => (done = r)));
    mount(repo);
    await user.upload(await screen.findByLabelText('Camera'), photo());
    const sheet = within(await screen.findByRole('dialog', { name: 'New meal' }));
    expect(sheet.getByText('Reading the photo…')).toBeInTheDocument();
    await user.click(sheet.getByRole('button', { name: 'Vegetables' }));
    done({ ok: true, value: GUESS });
    expect(await sheet.findByRole('button', { name: 'Remove poulet' })).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Vegetables' })).toHaveAttribute('aria-pressed', 'true');
    expect(sheet.getByRole('button', { name: 'Protein' })).toHaveAttribute('aria-pressed', 'false');
  });

  it('échec : message, on peut réessayer ou enregistrer à la main', async () => {
    const repo = await withKey();
    vi.mocked(analyzeMeal).mockResolvedValueOnce({ ok: false, why: 'offline' }).mockResolvedValueOnce({ ok: true, value: { ...GUESS, question: null } });
    mount(repo);
    await user.upload(await screen.findByLabelText('Camera'), photo());
    const sheet = within(await screen.findByRole('dialog', { name: 'New meal' }));
    expect(await sheet.findByText(/cannot be reached/)).toBeInTheDocument();
    expect(sheet.getByRole('button', { name: 'Save' })).toBeEnabled();
    await user.click(sheet.getByRole('button', { name: /try again/i }));
    expect(await sheet.findByRole('button', { name: 'Remove poulet' })).toBeInTheDocument();
  });

  it('sans clé : aucune photo n’est envoyée', async () => {
    const repo = await setup();
    mount(repo);
    await user.upload(await screen.findByLabelText('Camera'), photo());
    await screen.findByRole('dialog', { name: 'New meal' });
    expect(analyzeMeal).not.toHaveBeenCalled();
    expect(screen.queryByText('Reading the photo…')).toBeNull();
  });
});

describe('scan d’un produit', () => {
  const CODE = '3017620422003';
  const product = { barcode: CODE, name: 'Skyr nature', brand: 'Siggi', nutriScore: 'a' as const, nova: 4 as const, ingredients: 'Lait' };
  it('numéro tapé, fiche, enregistré ; la deuxième fois sans réseau', async () => {
    const repo = await setup();
    vi.mocked(findProduct).mockReset().mockResolvedValue({ ok: true, found: { product, tags: ['protein'], imageUrl: null, per100: { kcal: 62, protein: 10, carbs: 4, fat: 0.2 }, serving: 150 } });
    mount(repo, '#/meals');
    const scan = async (code: string) => {
      await user.click(await screen.findByRole('button', { name: 'Scan' }));
      expect(await screen.findByText(/No access to the camera/)).toBeInTheDocument(); // pas de caméra dans jsdom
      await user.type(screen.getByLabelText('Barcode number'), code);
      await user.click(screen.getByRole('button', { name: 'Search' }));
    };
    await scan('3017620422004');
    expect(await screen.findByText(/not a valid barcode/)).toBeInTheDocument();
    expect(findProduct).not.toHaveBeenCalled();
    await user.clear(screen.getByLabelText('Barcode number'));
    await user.type(screen.getByLabelText('Barcode number'), CODE);
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Skyr nature' }));
    expect(screen.getByRole('dialog')).toHaveTextContent(/Siggi.*Nutri-Score A.*4\/4/);
    expect(sheet.getByLabelText('Grams')).toHaveValue('150');
    await user.click(sheet.getByRole('button', { name: 'Lunch' }));
    await user.click(sheet.getByRole('button', { name: 'Add to lunch' }));
    await waitFor(async () => expect(await repo.listMeals()).toMatchObject([{ tags: ['protein'], portions: [{ ref: `p-${CODE}`, name: 'Skyr nature', grams: 150, processed: true }] }]));
    expect(await repo.listFoods()).toMatchObject([{ id: `p-${CODE}`, product, grams: 150 }]);
    expect(await screen.findByText('Processed food')).toBeInTheDocument();
    await scan(CODE);
    await screen.findByRole('dialog', { name: 'Skyr nature' });
    expect(findProduct).toHaveBeenCalledTimes(1);
  });
  it('produit inconnu : on propose l’étiquette', async () => {
    const repo = await setup();
    vi.mocked(findProduct).mockReset().mockResolvedValue({ ok: false, why: 'unknown' });
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Scan' }));
    await user.type(await screen.findByLabelText('Barcode number'), CODE);
    await user.click(screen.getByRole('button', { name: 'Search' }));
    expect(await screen.findByRole('button', { name: 'Photograph the label' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Create a food' })).toBeInTheDocument();
  });
  it('produit connu sans valeurs : on les tape une fois, elles servent ensuite', async () => {
    const repo = await setup();
    vi.mocked(findProduct).mockReset().mockResolvedValue({ ok: true, found: { product, tags: [], imageUrl: null, per100: null, serving: null } });
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Scan' }));
    await user.type(await screen.findByLabelText('Barcode number'), CODE);
    await user.click(screen.getByRole('button', { name: 'Search' }));
    const sheet = within(await screen.findByRole('dialog', { name: 'Skyr nature' }));
    await user.type(sheet.getByLabelText('Calories (kcal)'), '62');
    await user.click(sheet.getByRole('button', { name: /^Add to/ }));
    expect(await screen.findByText('Check the four values for 100 g.')).toBeInTheDocument();
    for (const [k, v] of [['Protein', '10'], ['Carbs', '4'], ['Fat', '0,2']]) await user.type(sheet.getByLabelText(`${k} (g)`), v!);
    await user.click(sheet.getByRole('button', { name: /^Add to/ }));
    await waitFor(async () => expect(await repo.listFoods()).toMatchObject([{ per100: { kcal: 62, protein: 10, carbs: 4, fat: 0.2 } }]));
    expect(await repo.listMeals()).toMatchObject([{ portions: [{ grams: 100, per100: { kcal: 62 } }] }]);
  });
});

describe('créatine et whey', () => {
  it('un toucher sur l’accueil ; la semaine se corrige dans le journal', async () => {
    const repo = await setup();
    const today = todayISO();
    mount(repo);
    const box = await screen.findByRole('group', { name: 'Supplements today' });
    await user.click(within(box).getByRole('button', { name: 'Creatine' }));
    await waitFor(() => expect(within(box).getByRole('button', { name: 'Creatine' })).toHaveAttribute('aria-pressed', 'true'));
    expect(within(box).getByRole('button', { name: 'Whey shake' })).toHaveAttribute('aria-pressed', 'false');
    expect(await repo.listIntakes()).toMatchObject([{ date: today, creatine: true, whey: false }]);
    window.location.hash = '#/meals';
    const week = within(await screen.findByRole('region', { name: 'Supplements' }));
    expect(week.getByText('1/7')).toBeInTheDocument();
    const days = week.getAllByRole('button', { name: /Creatine/ });
    expect(days.filter((b) => b.getAttribute('aria-pressed') === 'true')).toHaveLength(1);
    await user.click(days.find((b) => b.getAttribute('aria-pressed') === 'true')!);
    await waitFor(async () => expect(await repo.listIntakes()).toEqual([]));
  });
});
