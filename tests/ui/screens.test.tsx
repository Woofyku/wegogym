// @vitest-environment jsdom
import { describe, it, expect } from 'vitest';
import { screen, waitFor, within, fireEvent } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, mount, seededRepo } from '../helpers/ui';
import { readFixture } from '../helpers/fixtures';

describe('accueil', () => {
  it('base vide : propose d’importer les carnets, sans rien d’inventé', async () => {
    mount(freshRepo());
    expect(await screen.findByRole('link', { name: /import my notebooks/i })).toBeInTheDocument();
    expect(screen.queryByText(/increase/i)).not.toBeInTheDocument();
  });

  it('après import : la dernière séance et les muscles de la semaine apparaissent', async () => {
    mount(await seededRepo());
    expect(await screen.findByText(/last workout/i)).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Running' })).toBeInTheDocument();
  });

  it('jours d’entraînement : choisir deux jours par semaine met à jour le quota', async () => {
    const repo = await seededRepo();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /choose days/i }));
    await user.click(screen.getByRole('button', { name: 'Tuesday' }));
    await user.click(screen.getByRole('button', { name: 'Thursday' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'This week' })).toHaveTextContent('0/2'));
    expect((await repo.getPlan()).defaultDays).toEqual([1, 3]);
  });
});

describe('exercices', () => {
  it('la recherche ignore les « 3x12 », les accents et la casse', async () => {
    const user = userEvent.setup();
    mount(await seededRepo(), '#/exercises');
    await user.click(await screen.findByRole('button', { name: 'Search exercises' }));
    const box = await screen.findByRole('searchbox', { name: 'Search' });
    await user.type(box, 'ARNOLD  press 3x12');
    const list = await screen.findAllByRole('link', { name: /arnold press/i });
    expect(list.length).toBeGreaterThan(0);
    await user.clear(box);
    await user.type(box, 'zzzzqq');
    expect(await screen.findByText(/no exercise/i)).toBeInTheDocument();
  });

  it('le filtre ne propose que des muscles (pas de matériel)', async () => {
    mount(await seededRepo(), '#/exercises');
    const group = await screen.findByRole('group', { name: /filter by muscle/i });
    const labels = within(group).getAllByRole('button').map((b) => b.getAttribute('aria-label'));
    expect(labels).toContain('Chest');
    expect(labels).not.toContain('Dumbbell');
    expect(labels).not.toContain('Cable');
  });

  it('crée un exercice personnalisé puis le retrouve dans la liste', async () => {
    const user = userEvent.setup();
    const repo = freshRepo();
    mount(repo, '#/exercises');
    await user.click(await screen.findByRole('button', { name: /new/i }));
    await user.type(await screen.findByRole('textbox', { name: /name/i }), 'Tire planche');
    await user.selectOptions(screen.getByRole('combobox', { name: /main muscle/i }), 'Upper back');
    await user.click(screen.getByRole('button', { name: /^save$/i }));
    // la fiche du nouvel exercice s'ouvre
    expect(await screen.findByRole('heading', { name: 'Tire planche' })).toBeInTheDocument();
    expect((await repo.listExercises()).find((e) => e.name === 'Tire planche')).toMatchObject({ muscle: 'upper_back', custom: true });
  });
});

describe('import des carnets', () => {
  it('lit des fichiers texte, affiche le résumé puis importe sans doublon', async () => {
    const repo = freshRepo();
    await repo.ensureLibrary();
    const user = userEvent.setup();
    mount(repo, '#/import');
    const input = await screen.findByLabelText('Notebook files');
    const file = new File([readFixture('we-go-gym')], 'we-go-gym.txt', { type: 'text/plain' });
    await user.upload(input, file);
    const summary = await screen.findByLabelText('Import summary');
    expect(within(summary).getByText('notebooks')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: /^import \d+ workouts$/i }));
    await waitFor(async () => expect((await repo.listSessions()).length).toBeGreaterThan(0));
    const n = (await repo.listSessions()).length;

    // deuxième passage : aucune séance en double
    mount(repo, '#/import');
    await user.upload((await screen.findAllByLabelText('Notebook files')).at(-1)!, new File([readFixture('we-go-gym')], 'we-go-gym.txt', { type: 'text/plain' }));
    await user.click(await screen.findByRole('button', { name: /^import \d+ workouts$/i }));
    await waitFor(async () => expect((await repo.listSessions()).length).toBe(n));
  });

  it('un .docx illisible donne une erreur claire, pas un plantage', async () => {
    const user = userEvent.setup();
    mount(freshRepo(), '#/import');
    const input = await screen.findByLabelText('Notebook files');
    fireEvent.change(input, { target: { files: [new File([new Uint8Array([1, 2, 3])], 'cassé.docx')] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(/doesn.t look like a word document/i);
    expect(user).toBeDefined();
  });
});

describe('réglages', () => {
  it('« Delete all my data » demande une confirmation puis vide la base', async () => {
    const repo = await seededRepo();
    const user = userEvent.setup();
    mount(repo, '#/settings');
    await user.click(await screen.findByRole('button', { name: /delete all my data/i }));
    // la feuille de confirmation propose Cancel : rien n'est encore supprimé
    expect((await repo.listSessions()).length).toBeGreaterThan(0);
    const sheet = await screen.findByRole('dialog');
    await user.click(within(sheet).getByRole('button', { name: /^delete all my data$/i }));
    await waitFor(async () => expect(await repo.listSessions()).toHaveLength(0));
    // la suppression se termine par un retour à l'accueil : on l'attend avant de rendre la main
    expect(await screen.findByText('All data deleted')).toBeInTheDocument();
  });

  it('une sauvegarde invalide est refusée avec un message', async () => {
    const user = userEvent.setup();
    mount(freshRepo(), '#/settings');
    const input = await screen.findByLabelText('Backup file');
    await user.upload(input, new File(['{"hello":1}'], 'bad.json', { type: 'application/json' }));
    await user.click(await screen.findByRole('button', { name: /merge with my data/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/.+/);
  });
});

describe('historique', () => {
  it('liste les séances importées, filtre par playlist et ouvre le détail', async () => {
    const repo = await seededRepo();
    const user = userEvent.setup();
    mount(repo, '#/history');
    const group = await screen.findByRole('group', { name: /filter by playlist/i });
    const chips = within(group).getAllByRole('button');
    expect(chips[0]).toHaveTextContent('All');
    await user.click(chips[1]!);
    expect(chips[1]).toHaveAttribute('aria-pressed', 'true');
    await user.click(chips[0]!);
    const links = document.querySelectorAll('.lines a.line');
    expect(links.length).toBeGreaterThan(0);
    await user.click(links[0] as HTMLElement);
    expect(await screen.findByLabelText('Recap')).toBeInTheDocument();
  });
});

describe('premier lancement', () => {
  it('importe les carnets embarqués une seule fois, même après rechargement', async () => {
    const { importDocuments } = await import('../../src/domain/import/importer');
    const { allFixtures } = await import('../helpers/fixtures');
    const { render } = await import('@testing-library/react');
    const { StoreProvider } = await import('../../src/ui/store');
    const { App } = await import('../../src/ui/App');
    const repo = freshRepo();
    const seed = allFixtures();
    window.location.hash = '';
    const first = render(<StoreProvider repo={repo} seed={seed}><App /></StoreProvider>);
    expect(await screen.findByText(/last workout/i)).toBeInTheDocument();
    const n = (await repo.listSessions()).length;
    expect(n).toBe(importDocuments(seed).stats.sessions);
    first.unmount();
    render(<StoreProvider repo={repo} seed={seed}><App /></StoreProvider>);
    await screen.findByText(/last workout/i);
    expect((await repo.listSessions()).length).toBe(n);
  });
});
