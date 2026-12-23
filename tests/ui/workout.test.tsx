// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, mount, seededRepo } from '../helpers/ui';
import { newPlaylist, addSlot } from '../../src/domain/playlist-editor';
import { setTemplateDay } from '../../src/domain/planning';
import type { Repo } from '../../src/data/repo';

/** Un petit programme : 2 exos laddered (poulie) + 1 poids libre, planifié tous les jours pour que « Start workout » existe. */
async function programmed(): Promise<{ repo: Repo; ids: string[] }> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const ex = await repo.listExercises();
  const pick = (id: string) => ex.find((e) => e.id === id)!;
  const ids = ['lib-seated-row', 'lib-lat-pulldown', 'lib-barbell-curl'];
  let p = newPlaylist('pl-1', 'Back · Biceps', '2026-03-01T00:00:00.000Z');
  for (const id of ids) {
    const r = addSlot(p, ex, pick(id).id, {}, '2026-03-01T00:00:00.000Z');
    if (!r.ok) throw new Error(r.error);
    p = r.playlist;
  }
  await repo.savePlaylist(p);
  let plan = await repo.getPlan();
  for (let d = 0; d < 7; d++) plan = setTemplateDay(plan, d, ['pl-1']);
  await repo.savePlan(plan);
  return { repo, ids };
}

describe('séance : le tableau REPS / WEIGHT', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });

  it('démarre une séance, ajoute une série de travail, la remplit puis la retrouve en lecture', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    expect(await screen.findByRole('heading', { name: 'Seated row' })).toBeInTheDocument();
    expect(screen.getByText('Reps')).toBeInTheDocument();
    expect(screen.getByText('Weight kg')).toBeInTheDocument();
    expect(document.body.textContent).not.toContain('*');

    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    await user.type(await screen.findByRole('textbox', { name: /set 1 reps/i }), '12');
    await user.type(screen.getByRole('combobox', { name: /set 1 weight/i }), '45');
    await user.click(screen.getByRole('button', { name: /save set 1/i }));

    const table = screen.getByLabelText('Sets');
    await waitFor(() => expect(within(table).getByText('12')).toHaveClass('reps'));
    expect(within(table).getByText('45')).toHaveClass('wt');
    expect(screen.getByRole('button', { name: /edit set 1/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /delete set 1/i })).toBeInTheDocument();

    // la série est bien enregistrée en base
    const [s] = await repo.listSessions();
    expect(s!.exercises[0]!.sets[0]).toMatchObject({ kind: 'work', reps: 12, weight: 45, drop: false });
  });

  it('repères à gauche : W pour le warm-up, D pour la dégressive, un numéro pour les séries de travail', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    const add = async (label: RegExp) => {
      await user.click(screen.getByRole('button', { name: /add set/i }));
      await user.click(await screen.findByRole('button', { name: label }));
    };
    const fill = async (name: RegExp, reps: string, kg: string) => {
      await user.type(await screen.findByRole('textbox', { name: new RegExp(`${name.source} reps`, 'i') }), reps);
      await user.type(screen.getByRole('combobox', { name: new RegExp(`${name.source} weight`, 'i') }), kg);
      await user.click(screen.getByRole('button', { name: new RegExp(`save ${name.source}`, 'i') }));
    };
    await add(/warm-up/i);
    await fill(/warm-up/, '15', '18');
    await add(/work set/i);
    await fill(/set 1/, '12', '45');
    await add(/work set/i);
    await fill(/set 2/, '11', '45');
    await add(/drop set/i);
    await fill(/drop set/, '8', '36');

    const marks = [...screen.getByLabelText('Sets').querySelectorAll('.set-row .mark')].map((m) => m.textContent);
    expect(marks).toEqual(['W', '1', '2', 'D']);
  });

  it('modifier et supprimer une série par les deux icônes à droite (pas de glisser)', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    await user.type(await screen.findByRole('textbox', { name: /set 1 reps/i }), '10');
    await user.type(screen.getByRole('combobox', { name: /set 1 weight/i }), '41');
    await user.click(screen.getByRole('button', { name: /save set 1/i }));

    await user.click(screen.getByRole('button', { name: /edit set 1/i }));
    const reps = screen.getByRole('textbox', { name: /set 1 reps/i });
    await user.clear(reps);
    await user.type(reps, '12');
    await user.click(screen.getByRole('button', { name: /save set 1/i }));
    await waitFor(() => expect(within(screen.getByLabelText('Sets')).getByText('12')).toHaveClass('reps'));

    await user.click(screen.getByRole('button', { name: /delete set 1/i }));
    await waitFor(() => expect(screen.getByText(/no sets yet/i)).toBeInTheDocument());
  });

  it('refuse des reps ou un poids invalides avec un message clair', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    await user.type(await screen.findByRole('textbox', { name: /set 1 reps/i }), 'abc');
    await user.click(screen.getByRole('button', { name: /save set 1/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/reps/i);
  });

  it('le réglage de la machine est vide par défaut (petit « + Setup »), puis éditable et mémorisé', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    const add = screen.getByRole('button', { name: /setup/i });
    expect(add).toHaveTextContent('Setup');
    await user.click(add);
    await user.type(await screen.findByRole('textbox', { name: /machine setup/i }), 'Seat 4 · Back 3');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: /machine setup: seat 4 · back 3/i })).toBeInTheDocument();
    // l'écriture en base se termine juste après l'affichage
    await waitFor(async () => expect((await repo.listExercises()).find((e) => e.id === 'lib-seated-row')!.defaultSetup).toBe('Seat 4 · Back 3'));
  });

  it('terminer la séance : les séries vides sont retirées et le récap s’ouvre', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    await user.type(await screen.findByRole('textbox', { name: /set 1 reps/i }), '12');
    await user.type(screen.getByRole('combobox', { name: /set 1 weight/i }), '45');
    await user.click(screen.getByRole('button', { name: /save set 1/i }));
    // une deuxième série laissée vide
    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    await user.click(screen.getByRole('button', { name: /^finish$/i }));
    await user.click(await screen.findByRole('button', { name: /finish workout/i }));
    expect(await screen.findByRole('region', { name: /recap/i })).toBeInTheDocument();
    const [s] = await repo.listSessions();
    expect(s!.endedAt).not.toBeNull();
    expect(s!.exercises).toHaveLength(1);
    expect(s!.exercises[0]!.sets).toHaveLength(1);
  });

  it('terminer sans aucune série : message d’erreur, la séance continue', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    await user.click(screen.getByRole('button', { name: /^finish$/i }));
    await user.click(await screen.findByRole('button', { name: /finish workout/i }));
    expect(await screen.findByRole('alert')).toHaveTextContent(/add at least one set/i);
    expect((await repo.listSessions())[0]!.endedAt).toBeNull();
  });

  it('reprend la séance en cours après un rechargement de l’appli', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    const first = mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    first.unmount();
    mount(repo, '');
    expect(await screen.findByRole('button', { name: /resume workout/i })).toBeInTheDocument();
  });
});

describe('séance : le focus après « Add set »', () => {
  it('le champ reps de la nouvelle série garde le focus même si l’écriture en base est lente', async () => {
    const { repo } = await programmed();
    const realSave = repo.saveSession.bind(repo);
    let slow = false;
    repo.saveSession = async (s) => {
      if (slow) await new Promise((r) => setTimeout(r, 300));
      return realSave(s);
    };
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    slow = true;
    await user.click(screen.getByRole('button', { name: /add set/i }));
    await user.click(await screen.findByRole('button', { name: /work set/i }));
    const reps = await screen.findByRole('textbox', { name: /set 1 reps/i });
    // la feuille se ferme tout de suite et le champ reps est sélectionné
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await waitFor(() => expect(reps).toHaveFocus());
    // l'écriture lente se termine : le focus ne revient pas sur le bouton « Add set »
    await new Promise((r) => setTimeout(r, 450));
    expect(reps).toHaveFocus();
    await user.keyboard('12');
    expect(reps).toHaveValue('12');
  });
});

describe('séance : rappel de la dernière fois', () => {
  it('« Last » montre les séries lourdes de la dernière séance, reps et poids stylés différemment', async () => {
    const repo = await seededRepo();
    const ex = (await repo.listExercises()).find((e) => e.libraryId === 'lib-leg-extension')!;
    const user = userEvent.setup();
    // une playlist avec cet exo, lancée aujourd'hui
    const all = await repo.listExercises();
    const added = addSlot(newPlaylist('pl-x', 'Legs', '2026-03-01T00:00:00.000Z'), all, ex.id, {}, '2026-03-01T00:00:00.000Z');
    if (!added.ok) throw new Error(added.error);
    await repo.savePlaylist(added.playlist);
    let plan = await repo.getPlan();
    for (let d = 0; d < 7; d++) plan = setTemplateDay(plan, d, ['pl-x']);
    await repo.savePlan(plan);
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    const last = await screen.findByLabelText('Last time');
    expect(last.querySelectorAll('.reps').length).toBeGreaterThan(0);
    expect(last.querySelectorAll('.wt').length).toBeGreaterThan(0);
  });
});

describe('séance : séries pas encore validées, excentrique, reprise', () => {
  const start = async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    const view = mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    const add = async (label: RegExp) => {
      await user.click(screen.getByRole('button', { name: /add set/i }));
      await user.click(await screen.findByRole('button', { name: label }));
    };
    return { repo, user, add, view };
  };

  it('une série ajoutée par erreur se supprime avant d’être validée', async () => {
    const { repo, user, add } = await start();
    await add(/work set/i);
    await user.type(await screen.findByRole('textbox', { name: /set 1 reps/i }), '12');
    await user.click(screen.getByRole('button', { name: /delete set 1/i }));
    expect(await screen.findByText(/no sets yet/i)).toBeInTheDocument();
    await waitFor(async () => expect((await repo.listSessions())[0]!.exercises[0]!.sets).toEqual([]));
  });

  it('supprimer une ligne vide ne mélange pas ce qui est tapé dans la suivante', async () => {
    const { user, add } = await start();
    await add(/work set/i);
    await add(/work set/i);
    await user.type(await screen.findByRole('textbox', { name: /set 2 reps/i }), '9');
    await user.click(screen.getByRole('button', { name: /delete set 1/i }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: /set 2 reps/i })).toBeNull());
    expect(screen.getByRole('textbox', { name: /set 1 reps/i })).toHaveValue('9');
  });

  it('« Eccentric focus » : repère E, sans décaler les numéros', async () => {
    const { repo, user, add } = await start();
    await add(/eccentric focus/i);
    await user.type(await screen.findByRole('textbox', { name: /eccentric set reps/i }), '6');
    await user.type(screen.getByRole('combobox', { name: /eccentric set weight/i }), '50');
    await user.click(screen.getByRole('button', { name: /save eccentric set/i }));
    await add(/work set/i);
    const marks = [...screen.getByLabelText('Sets').querySelectorAll('.set-row .mark')].map((m) => m.textContent);
    expect(marks).toEqual(['E', '1']);
    await waitFor(async () => expect((await repo.listSessions())[0]!.exercises[0]!.sets[0]).toMatchObject({ tags: ['eccentric'], reps: 6, weight: 50 }));
  });

  it('« Resume workout » revient à l’exo où on en était, même après fermeture', async () => {
    const { repo, user, view } = await start();
    await user.click(screen.getByRole('button', { name: /next exercise/i }));
    await screen.findByRole('heading', { name: 'Lat pulldown' });
    await waitFor(async () => expect((await repo.listSessions())[0]!.position).toBe(1));
    view.unmount();
    mount(repo, '');
    await user.click(await screen.findByRole('button', { name: /resume workout/i }));
    expect(await screen.findByRole('heading', { name: 'Lat pulldown' })).toBeInTheDocument();
  });
});
