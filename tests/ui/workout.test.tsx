// @vitest-environment jsdom
import { describe, it, expect, beforeEach, vi } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, logSet, mount, seededRepo, setChips, typeSet } from '../helpers/ui';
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

describe('séance : reps et poids', () => {
  beforeEach(() => {
    vi.useRealTimers();
  });
  const begin = async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    const add = async (label: RegExp) => {
      await user.click(screen.getByRole('button', { name: 'Add set' }));
      await user.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: label }));
    };
    return { repo, user, add };
  };

  it('trois séries prévues la première fois ; notées aux roulettes, elles entrent dans la séance une par une', async () => {
    const { repo, user } = await begin();
    expect(setChips()).toEqual(['Set 1', 'Set 2', 'Set 3']);
    expect(document.body.textContent).not.toContain('*');
    expect((await repo.listSessions())[0]!.exercises[0]!.sets).toEqual([]);
    const reps = screen.getByRole('spinbutton', { name: 'Reps' });
    const kg = screen.getByRole('spinbutton', { name: 'Weight in kilograms' });
    expect(reps).toHaveAttribute('aria-valuenow', '10');
    reps.focus();
    await user.keyboard('{ArrowUp}{ArrowUp}');
    kg.focus();
    const from = Number(kg.getAttribute('aria-valuenow'));
    await user.keyboard('{ArrowUp}');
    const to = Number(screen.getByRole('spinbutton', { name: 'Weight in kilograms' }).getAttribute('aria-valuenow'));
    expect(to).toBeGreaterThan(from);
    await user.click(screen.getByRole('button', { name: `Log 12 × ${to}` }));
    await waitFor(() => expect(setChips()).toEqual([`Set 1: 12 × ${to}`, 'Set 2', 'Set 3']));
    expect((await repo.listSessions())[0]!.exercises[0]!.sets).toMatchObject([{ kind: 'work', reps: 12, weight: to, drop: false }]);
  });

  it('au clavier : « 8-10 » reps et un poids entre deux plaques', async () => {
    const { repo, user } = await begin();
    await logSet(user, '8-10', '47,5');
    await waitFor(async () => expect((await repo.listSessions())[0]!.exercises[0]!.sets).toMatchObject([{ reps: 8, repsMax: 10, weight: 47.5 }]));
    expect(setChips()[0]).toBe('Set 1: 8-10 × 47.5');
  });

  it('repères : W pour le warm-up, D pour la dégressive, un numéro pour les séries de travail', async () => {
    const { user, add } = await begin();
    await add(/warm-up/i);
    await logSet(user, '15', '18');
    await logSet(user, '12', '45');
    await logSet(user, '11', '45');
    await add(/drop set/i);
    await user.click(await screen.findByRole('button', { name: 'Drop set' }));
    await logSet(user, '8', '36');
    await waitFor(() => expect(setChips().slice(0, 4)).toEqual(['Warm-up: 15 × 18', 'Set 1: 12 × 45', 'Set 2: 11 × 45', 'Drop set: 8 × 36']));
  });

  it('toucher une série notée la rouvre : on la corrige ou on la supprime', async () => {
    const { repo, user } = await begin();
    await logSet(user, '10', '41');
    await user.click(await screen.findByRole('button', { name: 'Set 1: 10 × 41' }));
    await logSet(user, '12');
    await user.click(await screen.findByRole('button', { name: 'Set 1: 12 × 41' }));
    await user.click(screen.getByRole('button', { name: 'Delete Set 1' }));
    await waitFor(() => expect(setChips()).toEqual(['Set 1', 'Set 2', 'Set 3']));
    expect((await repo.listSessions())[0]!.exercises[0]!.sets).toEqual([]);
  });

  it('refuse des reps ou un poids invalides avec un message clair, et ne note rien', async () => {
    const { repo, user } = await begin();
    await logSet(user, 'abc');
    expect(await screen.findByRole('alert')).toHaveTextContent(/reps/i);
    await logSet(user, '10', 'x');
    await waitFor(() => expect(screen.getByRole('alert')).toHaveTextContent(/weight/i));
    expect((await repo.listSessions())[0]!.exercises[0]!.sets).toEqual([]);
  });

  it('les séries faites, on ajoute une série ou on passe à l’exo suivant', async () => {
    const { user } = await begin();
    for (const reps of ['12', '11', '10']) await logSet(user, reps, '45');
    expect(await screen.findByRole('button', { name: 'Next exercise' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Set' }));
    expect(setChips()).toHaveLength(4);
    expect(screen.getByRole('spinbutton', { name: 'Reps' })).toHaveAttribute('aria-valuenow', '10');
  });

  it('changer de salle change la façon de noter : la pile à Basic-Fit, un champ libre à On Air', async () => {
    const { repo, user } = await begin();
    expect(screen.getByRole('spinbutton', { name: 'Weight in kilograms' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Gym: Basic-Fit. Change' }));
    await user.click(await screen.findByRole('menuitemradio', { name: /On Air/ }));
    await user.click(await screen.findByRole('button', { name: 'Type the weight' }));
    await logSet(user, '10', '55');
    await waitFor(async () => expect((await repo.listSessions())[0]).toMatchObject({ gym: 'on-air', exercises: [{ sets: [{ reps: 10, weight: 55 }] }, {}, {}] }));
    // le poids noté devient un raccourci pour la suite
    expect(await screen.findByRole('button', { name: '55 kilograms' })).toBeInTheDocument();
  });

  it('ajouter une salle avec ses propres poids : la pile montre ces poids-là', async () => {
    const { repo, user } = await begin();
    await user.click(screen.getByRole('button', { name: 'Gym: Basic-Fit. Change' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Add a gym' }));
    await user.type(await screen.findByRole('textbox', { name: 'Name' }), 'Fitness Park');
    await user.click(screen.getByRole('radio', { name: /own list/i }));
    await user.type(screen.getByRole('textbox', { name: /weights on the plates/i }), '10 20 30 40 50');
    await user.click(screen.getByRole('button', { name: 'Add' }));
    expect(await screen.findByRole('button', { name: 'Gym: Fitness Park. Change' })).toBeInTheDocument();
    const kg = screen.getByRole('spinbutton', { name: 'Weight in kilograms' });
    expect([kg.getAttribute('aria-valuemin'), kg.getAttribute('aria-valuemax')]).toEqual(['10', '50']);
    await waitFor(async () => expect((await repo.getSetting<{ list: { name: string }[] }>('gyms', { list: [] })).list.map((g) => g.name)).toEqual(['Basic-Fit', 'On Air', 'Fitness Park']));
  });

  it('le réglage de la machine est vide par défaut (un bouton « Setup »), puis éditable et mémorisé', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await screen.findByRole('heading', { name: 'Seated row' });
    await user.click(screen.getByRole('button', { name: 'Setup' }));
    await user.type(await screen.findByRole('textbox', { name: /machine setup/i }), 'Seat 4 · Back 3');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: /machine setup: seat 4 · back 3/i })).toBeInTheDocument();
    // l'écriture en base se termine juste après l'affichage
    await waitFor(async () => expect((await repo.listExercises()).find((e) => e.id === 'lib-seated-row')!.defaultSetup).toBe('Seat 4 · Back 3'));
  });

  it('terminer la séance : les séries prévues non faites ne comptent pas, et le récap s’ouvre', async () => {
    const { repo, user, add } = await begin();
    await logSet(user, '12', '45');
    await add(/warm-up/i); // une série ajoutée puis laissée vide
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

describe('séance : le clavier', () => {
  it('toucher le nombre ouvre le champ, déjà sélectionné ; il garde le focus même si l’écriture en base est lente', async () => {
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
    await logSet(user, '9', '41');
    // l'enregistrement est encore en route : la série suivante s'ouvre dès qu'il est fini
    await screen.findByRole('button', { name: 'Set 1: 9 × 41' });
    await user.click(await screen.findByRole('spinbutton', { name: 'Reps' }));
    const reps = await screen.findByRole('textbox', { name: 'Reps' });
    expect(reps).toHaveFocus();
    await new Promise((r) => setTimeout(r, 350));
    expect(reps).toHaveFocus();
    await user.keyboard('12');
    expect(reps).toHaveValue('12');
  });
  it('les touches de l’écran : la première remplace, puis on complète et on efface', async () => {
    const { repo } = await programmed();
    const user = userEvent.setup();
    mount(repo);
    await user.click(await screen.findByRole('button', { name: /start workout/i }));
    await user.click(await screen.findByRole('spinbutton', { name: 'Reps' }));
    const keys = async (...names: string[]) => { for (const n of names) await user.click(screen.getByRole('button', { name: n })); };
    await keys('1', '4', 'Erase', '2');
    expect(screen.getByRole('textbox', { name: 'Reps' })).toHaveValue('12');
    await user.click(screen.getByRole('textbox', { name: 'Weight in kilograms' }));
    await keys('4', '7', '.', '5');
    await user.click(screen.getByRole('button', { name: 'Log 12 × 47.5' }));
    await waitFor(async () => expect((await repo.listSessions())[0]!.exercises[0]!.sets).toMatchObject([{ reps: 12, weight: 47.5 }]));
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
      await user.click(await within(await screen.findByRole('dialog')).findByRole('button', { name: label }));
    };
    return { repo, user, add, view };
  };

  it('une série en trop se supprime avant d’être faite', async () => {
    const { repo, user } = await start();
    expect(setChips()).toHaveLength(3);
    await user.click(screen.getByRole('button', { name: 'Add set' }));
    await user.click(await screen.findByRole('button', { name: 'Delete Set 1' }));
    await waitFor(() => expect(setChips()).toEqual(['Set 1', 'Set 2']));
    expect((await repo.listSessions())[0]!.exercises[0]!.sets).toEqual([]);
  });

  it('ce qui est tapé reste en place quand on ajoute une série', async () => {
    const { user, add } = await start();
    await typeSet(user, '9', '50');
    await add(/work set/i);
    expect(setChips()).toHaveLength(4);
    expect(screen.getByRole('textbox', { name: 'Reps' })).toHaveValue('9');
  });

  it('« Eccentric focus » : repère à part, sans décaler les numéros ; elle remplace une des séries prévues', async () => {
    const { repo, user, add } = await start();
    await add(/eccentric focus/i);
    await logSet(user, '6', '50');
    await waitFor(() => expect(setChips()).toEqual(['Eccentric set: 6 × 50', 'Set 1', 'Set 2']));
    expect((await repo.listSessions())[0]!.exercises[0]!.sets[0]).toMatchObject({ tags: ['eccentric'], reps: 6, weight: 50 });
  });

  it('« Resume workout » revient à l’exo où on en était, même après fermeture', async () => {
    const { repo, user, view } = await start();
    await user.click(screen.getByRole('tab', { name: 'Exercise 2: Lat pulldown' }));
    await screen.findByRole('heading', { name: 'Lat pulldown' });
    await waitFor(async () => expect((await repo.listSessions())[0]!.position).toBe(1));
    view.unmount();
    mount(repo, '');
    await user.click(await screen.findByRole('button', { name: /resume workout/i }));
    expect(await screen.findByRole('heading', { name: 'Lat pulldown' })).toBeInTheDocument();
  });
});
