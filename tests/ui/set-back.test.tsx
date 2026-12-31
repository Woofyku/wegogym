// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { addSlot, newPlaylist } from '../../src/domain/playlist-editor';
import type { Session } from '../../src/domain/types';
import { mkSession, mkSet } from '../helpers/factories';
import { freshRepo, mount, setChips, typeSet } from '../helpers/ui';

vi.setConfig({ testTimeout: 15000 });
const PULL = 'lib-lat-pulldown';
const PRESS = 'lib-chest-press-machine';
const AT = '2026-01-01T00:00:00.000Z';
const BACK = 'Go back without saving';

/** Une séance en cours tirée d'une playlist : poulie (deux séries la dernière fois), puis machine. */
async function setup() {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const ex = await repo.listExercises();
  let p = newPlaylist('pl', 'Pull', AT);
  for (const id of [PULL, PRESS]) { const r = addSlot(p, ex, id, {}, AT); if (!r.ok) throw new Error(r.error); p = r.playlist; }
  await repo.savePlaylist(p);
  const old = mkSession('old', '2026-03-01', [PULL], { startedAt: '2026-03-01T10:00:00.000Z', endedAt: '2026-03-01T11:00:00.000Z' });
  await repo.saveSession({ ...old, exercises: old.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 10, weight: 50 }), mkSet({ reps: 8, weight: 50 })] })) });
  const live: Session = { ...mkSession('s', '2026-03-05', [PULL, PRESS], { playlistId: 'pl', startedAt: '2026-03-05T10:00:00.000Z', endedAt: null }) };
  await repo.saveSession({ ...live, exercises: live.exercises.map((e, i) => ({ ...e, sets: [], slotId: p.slots[i]!.id })) });
  const user = userEvent.setup();
  mount(repo, '#/workout/s');
  await screen.findByRole('heading', { name: 'Lat pulldown' });
  const get = async () => (await repo.getSession('s'))!;
  const click = async (name: string | RegExp) => user.click(await screen.findByRole('button', { name }));
  return { repo, user, get, click };
}
const chips = () => setChips().filter((c) => c.startsWith('Set'));

describe('revenir en arrière sans valider', () => {
  it('le clavier ouvert se referme et rend les chiffres d’avant', async () => {
    const { user, get, click } = await setup();
    expect(screen.queryByRole('button', { name: BACK })).toBeNull(); // rien à quitter
    await typeSet(user, '3', '20');
    await screen.findByRole('button', { name: 'Log 3 × 20' });
    await click(BACK);
    expect(await screen.findByRole('button', { name: 'Log 10 × 50' })).toBeInTheDocument();
    expect((await get()).exercises[0]!.sets).toEqual([]);
  });
  it('une série ajoutée s’en va ; une série ajoutée puis supprimée ne revient pas, vide', async () => {
    const { get, click } = await setup();
    await click('Log 10 × 50');
    await click('Log 8 × 50');
    await click('Set');
    expect(chips()).toHaveLength(3);
    await click(BACK);
    await screen.findByRole('button', { name: 'Next exercise' });
    expect(chips()).toHaveLength(2);
    await click('Set');
    await click(/^Log /);
    await waitFor(async () => expect((await get()).exercises[0]!.sets).toHaveLength(3));
    await click(/^Set 3: /);
    await click('Delete Set 3');
    await screen.findByRole('button', { name: 'Next exercise' });
    expect(chips()).toHaveLength(2);
  });
  it('une série rouverte se referme sans rien changer ; un warm-up ouvert par erreur disparaît', async () => {
    const { get, click } = await setup();
    await click('Warm-up');
    await waitFor(async () => expect((await get()).exercises[0]!.sets).toHaveLength(1));
    await click(BACK);
    await waitFor(async () => expect((await get()).exercises[0]!.sets).toHaveLength(0));
    await click('Log 10 × 50');
    await click('Set 1: 10 × 50');
    await screen.findByRole('button', { name: 'Save 10 × 50' });
    await click(BACK);
    expect(await screen.findByRole('button', { name: 'Log 8 × 50' })).toBeInTheDocument();
    expect((await get()).exercises[0]!.sets).toHaveLength(1);
  });
});

describe('reps : exactes, environ, fourchette', () => {
  const spin = (name: string) => screen.getByRole('spinbutton', { name });
  it('« ~ » puis « – » : ce qui est montré est ce qui est noté', async () => {
    const { user, get, click } = await setup();
    expect(screen.getByRole('button', { name: 'Exact reps' })).toHaveAttribute('aria-pressed', 'true');
    await click('About this many reps');
    await click('Log ~10 × 50');
    await waitFor(async () => expect((await get()).exercises[0]!.sets[0]).toMatchObject({ reps: 10, repsMax: null, approx: true }));
    await screen.findByRole('button', { name: 'Log 8 × 50' });
    await click('Range of reps');
    spin('Reps, to').focus();
    await user.keyboard('{ArrowUp}');
    spin('Reps, from').focus();
    await user.keyboard('{ArrowDown}');
    await click('Log 7-11 × 50');
    await waitFor(async () => expect((await get()).exercises[0]!.sets[1]).toMatchObject({ reps: 7, repsMax: 11, approx: false }));
    expect(chips()).toEqual(['Set 1: ~10 × 50', 'Set 2: 7-11 × 50']);
  });
  it('toucher l’autre bout le prend ; toucher le bout souligné ouvre le clavier, qui garde le « ~ »', async () => {
    const { user, click } = await setup();
    await click('Range of reps');
    await user.click(spin('Reps, from'));
    expect(spin('Reps, from')).toHaveClass('cur');
    expect(screen.queryByRole('textbox', { name: 'Reps' })).toBeNull();
    await user.click(spin('Reps, from'));
    expect(await screen.findByRole('textbox', { name: 'Reps' })).toHaveValue('10-12');
    await click(BACK);
    await click('About this many reps');
    await user.click(spin('Reps'));
    await click('9');
    expect(await screen.findByRole('button', { name: 'Log ~9 × 50' })).toBeInTheDocument();
  });
});

describe('un bras à la fois', () => {
  it('l’exo d’un seul bras de la bibliothèque prend la place, et on revient aux deux', async () => {
    const { get, click } = await setup();
    await click('Replace');
    expect(within(await screen.findByRole('dialog')).getByText('One arm')).toBeInTheDocument();
    await click('Use Single arm lat pulldown');
    await screen.findByRole('heading', { name: 'Single arm lat pulldown' });
    await click('Replace');
    await screen.findByText('Both arms');
    expect(screen.getAllByRole('button', { name: 'Use Lat pulldown' })).toHaveLength(1); // pas deux fois dans la liste
    await click('Use Lat pulldown');
    await screen.findByRole('heading', { name: 'Lat pulldown' });
    expect((await get()).exercises).toHaveLength(2);
  });
  it('sans modèle à un bras : une variante est créée, retenue par la playlist, avec son historique', async () => {
    const { repo, user, get, click } = await setup();
    await user.click(screen.getByRole('tab', { name: /Chest press machine/ }));
    await screen.findByRole('heading', { name: 'Chest press machine' });
    await click('Replace');
    await user.click(await screen.findByRole('checkbox', { name: 'Make it the default' }));
    await click('Use Single arm chest press machine');
    await screen.findByRole('heading', { name: 'Single arm chest press machine' });
    const id = 'one-lib-chest-press-machine';
    expect((await get()).exercises[1]!.exerciseId).toBe(id);
    expect((await repo.listExercises()).find((e) => e.id === id)).toMatchObject({ libraryId: PRESS, muscle: 'chest' });
    await waitFor(async () => expect((await repo.listPlaylists())[0]!.slots[1]!.exerciseIds).toEqual([id, PRESS]));
    expect(await repo.ensureLibrary()).toBe(0); // la mise à jour de la bibliothèque la laisse en place
    expect((await repo.listExercises()).some((e) => e.id === id)).toBe(true);
  });
  it('depuis la fiche d’un exo', async () => {
    const repo = freshRepo();
    await repo.ensureLibrary();
    const user = userEvent.setup();
    mount(repo, `#/exercises/${PRESS}`);
    await user.click(await screen.findByRole('button', { name: 'One arm' }));
    await screen.findByRole('heading', { name: 'Single arm chest press machine' });
    await user.click(screen.getByRole('button', { name: 'Both arms' }));
    await screen.findByRole('heading', { name: 'Chest press machine' });
  });
});

describe('filtres en silhouettes', () => {
  it('dans l’onglet Exercices : des images, dites par leur nom ; dans la recherche d’une séance : les noms', async () => {
    const { repo, user, click } = await setup();
    await click('Add an exercise');
    expect(within(screen.getByRole('dialog')).getByRole('button', { name: 'Legs' })).toHaveTextContent('Legs');
    cleanup();
    mount(repo, '#/exercises');
    await screen.findByRole('heading', { name: 'Exercises' });
    const legs = await screen.findByRole('button', { name: 'Legs' });
    expect(legs.textContent).toBe('');
    await user.click(legs);
    expect(legs).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Calves' }));
    expect(screen.getByRole('link', { name: /Seated calf raise/ })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Leg extension/ })).toBeNull();
  });
});
