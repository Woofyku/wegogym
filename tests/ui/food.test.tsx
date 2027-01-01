// @vitest-environment jsdom
import { expect, it, describe } from 'vitest';
import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { todayISO } from '../../src/ui/lib/time';
import { mkSession } from '../helpers/factories';
import { freshRepo, mount } from '../helpers/ui';

const user = userEvent.setup();
const setup = async () => { const repo = freshRepo(); await repo.ensureLibrary(); return repo; };
const dialog = (name: string | RegExp) => screen.findByRole('dialog', { name });

describe('calories', () => {
  it('chercher, doser, ajouter ; l’anneau suit ; corriger puis retirer', async () => {
    const repo = await setup();
    await repo.saveTarget({ kcal: 2000, protein: 150, carbs: 200, fat: 60 });
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Add to breakfast' }));
    await user.type(within(await dialog('Add a food')).getByRole('searchbox'), 'banane');
    await user.click(screen.getByRole('button', { name: /^Banana.*89 kcal for 100 g/ }));
    const sheet = within(await dialog('Banana'));
    await user.clear(sheet.getByLabelText('Grams'));
    await user.click(sheet.getByRole('button', { name: 'Add to breakfast' }));
    expect(await screen.findByText('Enter a real number of grams.')).toBeInTheDocument();
    await user.type(sheet.getByLabelText('Grams'), '200');
    await user.click(sheet.getByRole('button', { name: 'Favourite: Banana' }));
    await user.click(sheet.getByRole('button', { name: 'Add to breakfast' }));
    expect(await screen.findByRole('img', { name: '1822 kcal left of 2000' })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Breakfast' })).toHaveTextContent('178 kcal');
    expect(await repo.listFoods()).toMatchObject([{ name: 'Banana', favorite: true, grams: 200 }]);

    // même aliment, autre moment : il change de place
    await user.click(screen.getByRole('button', { name: 'Edit Banana, 200 g, 178 kcal' }));
    await user.click(within(await dialog('Banana')).getByRole('button', { name: 'Dinner' }));
    await user.click(within(await dialog('Banana')).getByRole('button', { name: 'Save' }));
    await waitFor(() => expect(screen.getByRole('region', { name: 'Dinner' })).toHaveTextContent('178 kcal'));
    expect(screen.getByRole('region', { name: 'Breakfast' })).not.toHaveTextContent('kcal');
    await user.click(screen.getByRole('button', { name: /^Edit Banana/ }));
    await user.click(within(await dialog('Banana')).getByRole('button', { name: 'Remove this food' }));
    await waitFor(async () => expect(await repo.listMeals()).toEqual([])); // plus rien dedans : le repas s'efface
    // en favori : proposé sans rien taper
    await user.click(await screen.findByRole('button', { name: 'What did you eat?' }));
    expect(within(await screen.findByRole('region', { name: 'Favourites' })).getAllByRole('listitem')).toHaveLength(1);
  });
  it('créer un aliment qui n’existe pas', async () => {
    const repo = await setup();
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Add to lunch' }));
    await user.type(within(await dialog('Add a food')).getByRole('searchbox'), 'Zorglub');
    expect(screen.getByText('No food found. Scan its barcode or create it.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Create a food' }));
    const form = within(await dialog('Create a food'));
    expect(form.getByLabelText('Name')).toHaveValue('Zorglub');
    await user.click(form.getByRole('button', { name: 'Continue' }));
    expect(await screen.findByText('Check the four values for 100 g.')).toBeInTheDocument();
    for (const [k, v] of [['Calories (kcal)', '200'], ['Protein (g)', '10'], ['Carbs (g)', '20'], ['Fat (g)', '8,5']]) await user.type(form.getByLabelText(k!), v!);
    await user.click(form.getByRole('button', { name: 'Continue' }));
    await user.click(within(await dialog('Zorglub')).getByRole('button', { name: 'Add to lunch' }));
    await waitFor(async () => expect(await repo.listMeals()).toMatchObject([{ portions: [{ name: 'Zorglub', grams: 100 }] }]));
    expect(await repo.listFoods()).toMatchObject([{ name: 'Zorglub', per100: { kcal: 200, fat: 8.5 } }]);
  });
  it('objectif : calculé d’après le profil, modifiable, retirable ; ce qui manque est dit', async () => {
    const repo = await setup();
    const view = mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Set a goal' }));
    expect(within(await dialog('Daily goal')).getByRole('link', { name: 'Body weight' })).toHaveAttribute('href', '#/body');
    view.unmount();
    await repo.saveBody({ id: `body-${todayISO()}`, date: todayISO(), weightKg: 78, parts: {} });
    await repo.saveProfile({ id: 'abcdefghijkl', name: 'Max', scale: 'men', heightCm: 180, birthDate: '1995-01-01' }, undefined);
    mount(repo, '#/meals');
    await user.click(await screen.findByRole('button', { name: 'Set a goal' }));
    const sheet = within(await dialog('Daily goal'));
    await user.click(sheet.getByRole('button', { name: /From my profile/ }));
    await user.clear(sheet.getByLabelText('Calories (kcal)'));
    await user.type(sheet.getByLabelText('Calories (kcal)'), '2500');
    await user.click(sheet.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('img', { name: '2500 kcal left of 2500' })).toBeInTheDocument();
    expect(await repo.getTarget()).toMatchObject({ kcal: 2500, protein: 156 });
    await user.click(screen.getByRole('button', { name: 'Edit the daily goal' }));
    await user.click(await screen.findByRole('button', { name: 'Remove the goal' }));
    await waitFor(async () => expect(await repo.getTarget()).toBeNull());
  });
});

describe('exos favoris', () => {
  it('l’étoile sur la fiche ; le filtre dans la liste', async () => {
    const repo = await setup();
    mount(repo, '#/exercises/lib-bench-press');
    await user.click(await screen.findByRole('button', { name: 'Favourite: Bench press' }));
    await waitFor(async () => expect((await repo.listExercises()).filter((e) => e.favorite).map((e) => e.id)).toEqual(['lib-bench-press']));
    window.location.hash = '#/exercises';
    await user.click(await screen.findByRole('button', { name: 'Favourites · 1' }));
    expect(screen.getAllByRole('link', { name: /Barbell · Chest/ })).toHaveLength(1);
    await user.click(screen.getByRole('button', { name: 'Favourite: Bench press' }));
    await waitFor(() => expect(screen.getAllByRole('listitem').length).toBeGreaterThan(50));
  });
});

describe('accueil', () => {
  it('séance du jour terminée : on le dit, et on peut recommencer ; la semaine et la régularité suivent', async () => {
    const repo = await setup();
    const today = todayISO();
    await repo.saveSession(mkSession('s', today, ['lib-bench-press'], { title: 'Push', startedAt: `${today}T10:00:00.000Z`, endedAt: `${today}T11:00:00.000Z` }));
    mount(repo);
    const hero = within(await screen.findByRole('region', { name: 'Next workout' }));
    expect(hero.getByText('Done for today')).toBeInTheDocument();
    expect(hero.getByRole('heading', { name: 'Push' })).toBeInTheDocument();
    expect(hero.getByRole('img', { name: /^Chest/ })).toBeInTheDocument();
    await user.click(hero.getByRole('button', { name: 'Train again' }));
    expect(await dialog('Start a workout')).toBeInTheDocument();
    expect(within(screen.getByRole('region', { name: 'This week' })).getByRole('img', { name: /done, Push$/ })).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Consistency' })).toHaveTextContent('1 week in a row');
    expect(screen.getByRole('img', { name: '1 active days in 12 weeks' })).toBeInTheDocument();
  });
});
