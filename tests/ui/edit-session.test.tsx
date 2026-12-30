// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { freshRepo, mount, setChips, typeSet } from '../helpers/ui';
import type { Session, SessionExercise } from '../../src/domain/types';

const exo = (exerciseId: string, kg: number): SessionExercise => ({ exerciseId, setup: null, sets: [{ kind: 'work', weight: kg, reps: 10, repsMax: null, approx: false, drop: false, tags: [], note: null }], notes: [], supersetWithPrevious: false, alternativeOfPrevious: false, slotId: null, options: [], nextTime: null });
const past: Session = { id: 'old', title: 'Back day', date: '2026-06-05', playlistId: null, source: 'app', importIndex: null, exercises: [exo('lib-seated-row', 45), exo('lib-lat-pulldown', 50)], notes: [], nextTime: null, startedAt: '2026-06-05T17:00:00.000Z', endedAt: '2026-06-05T18:00:00.000Z' };
const setup = async (s: Session = past) => {
  const repo = freshRepo();
  await repo.ensureLibrary();
  await repo.saveSession(s);
  const user = userEvent.setup();
  return { repo, user, get: async () => (await repo.getSession('old'))! };
};
const addExo = async (user: ReturnType<typeof userEvent.setup>, name: RegExp) => {
  await user.click(screen.getByRole('button', { name: 'Add an exercise' }));
  const box = await screen.findByRole('dialog');
  await user.click(within(box).getAllByRole('button', { name }).at(0)!);
};

describe('modifier une séance déjà faite', () => {
  it('corriger une série, ajouter un exo, changer d’exo : enregistré, sans rouvrir la séance', async () => {
    const { repo, user, get } = await setup();
    mount(repo, '#/history/old');
    await user.click(await screen.findByRole('link', { name: 'Edit workout' }));
    await screen.findByRole('heading', { name: 'Seated row' });
    expect(setChips()).toEqual(['Set 1: 10 × 45']);
    await user.click(screen.getByRole('button', { name: 'Set 1: 10 × 45' }));
    await typeSet(user, '12', '50');
    await user.click(screen.getByRole('button', { name: /^Save 12/ }));
    await waitFor(async () => expect((await get()).exercises[0]!.sets[0]).toMatchObject({ reps: 12, weight: 50 }));
    expect(screen.queryByRole('timer')).toBeNull();

    await addExo(user, /^Barbell curl/);
    await screen.findByRole('heading', { name: 'Barbell curl' });
    expect((await get()).exercises).toHaveLength(2); // rien tant qu'aucune série n'est notée
    await typeSet(user, '8', '30');
    await user.click(screen.getByRole('button', { name: /^Log 8/ }));
    await waitFor(async () => expect((await get()).exercises.map((e) => e.exerciseId)).toEqual(['lib-seated-row', 'lib-barbell-curl', 'lib-lat-pulldown']));

    await user.click(screen.getByRole('button', { name: 'Replace' }));
    await user.type(within(await screen.findByRole('dialog')).getByRole('searchbox'), 'zottman');
    await user.click(within(screen.getByRole('dialog')).getAllByRole('button', { name: /^Zottman curl/ })[0]!);
    await waitFor(async () => expect((await get()).exercises[1]).toMatchObject({ exerciseId: 'lib-zottman-curl', sets: [{ reps: 8, weight: 30 }] }));
    const s = await get();
    expect(s).toMatchObject({ endedAt: past.endedAt, startedAt: past.startedAt });
    expect(s.editedAt).toBeTruthy();
    expect(s).not.toHaveProperty('position');
  });

  it('regarder sans rien changer n’enregistre rien ; la date se corrige', async () => {
    const { repo, user, get } = await setup();
    mount(repo, '#/history/old/edit');
    await user.click(await screen.findByRole('tab', { name: /Exercise 2/ }));
    await screen.findByRole('heading', { name: 'Lat pulldown' });
    expect((await get()).editedAt).toBeUndefined();
    await user.click(screen.getByRole('button', { name: /^Date:/ }));
    const field = await screen.findByLabelText('Date', { selector: 'input' });
    await user.clear(field);
    await user.type(field, '2026-06-04');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await get()).toMatchObject({ date: '2026-06-04', startedAt: '2026-06-04T17:00:00.000Z' }));
  });

  it('la salle se corrige sans changer celle d’aujourd’hui', async () => {
    const { repo, user, get } = await setup();
    mount(repo, '#/history/old/edit');
    await user.click(await screen.findByRole('button', { name: 'Gym: Basic-Fit. Change' }));
    await user.click(screen.getByRole('menuitemradio', { name: /On Air/ }));
    await waitFor(async () => expect((await get()).gym).toBe('on-air'));
    expect((await repo.getSetting<{ here: string }>('gyms', { here: 'basic-fit' })).here).toBe('basic-fit');
  });

  it('carnet sans date : la série sans chiffres reste, aucune date n’apparaît, rien à comparer à soi-même', async () => {
    const e = exo('lib-seated-row', 45);
    const drop = { ...e.sets[0]!, weight: null, reps: null, drop: true };
    const { repo, user, get } = await setup({ ...past, source: 'import', importIndex: 1, date: null, startedAt: null, endedAt: null, exercises: [{ ...e, sets: [e.sets[0]!, drop] }] });
    mount(repo, '#/history/old/edit');
    await user.click(await screen.findByRole('button', { name: 'Set 1: 10 × 45' }));
    expect(screen.queryByRole('button', { name: /^Date:/ })).toBeNull();
    expect(screen.queryByLabelText('Last time')).toBeNull();
    await typeSet(user, '11', '45');
    await user.click(screen.getByRole('button', { name: /^Save 11/ }));
    await waitFor(async () => expect((await get()).exercises[0]!.sets).toMatchObject([{ reps: 11, weight: 45 }, { reps: null, drop: true }]));
    expect(await get()).toMatchObject({ date: null, endedAt: null, source: 'import' });
  });

  it('la dernière série ne s’efface pas', async () => {
    const { repo, user, get } = await setup({ ...past, exercises: [exo('lib-seated-row', 45)] });
    mount(repo, '#/history/old/edit');
    await user.click(await screen.findByRole('button', { name: 'Set 1: 10 × 45' }));
    await user.click(screen.getByRole('button', { name: 'Delete Set 1' }));
    await screen.findByText('Keep at least one set, or delete the workout.');
    expect((await get()).exercises[0]!.sets).toHaveLength(1);
  });

  it('pendant une séance : l’exo ajouté suit celui en cours, et la suite reste', async () => {
    const { repo, user, get } = await setup({ ...past, endedAt: null, position: 0 });
    mount(repo, '#/workout/old');
    await screen.findByRole('heading', { name: 'Seated row' });
    await addExo(user, /^Barbell curl/);
    await screen.findByRole('heading', { name: 'Barbell curl' });
    await waitFor(async () => expect(await get()).toMatchObject({ position: 1, exercises: [{ exerciseId: 'lib-seated-row' }, { exerciseId: 'lib-barbell-curl' }, { exerciseId: 'lib-lat-pulldown' }] }));
  });
});
