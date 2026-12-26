// @vitest-environment jsdom
import 'fake-indexeddb/auto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { encodeCard, decodeCard, findPayload } from '../../src/data/friend-link';
import type { Repo } from '../../src/data/repo';
import type { Card } from '../../src/domain/friends';
import { setLang } from '../../src/i18n';
import { App } from '../../src/ui/App';
import { StoreProvider } from '../../src/ui/store';
import { allFixtures } from '../helpers/fixtures';
import { mkSession, mkSet } from '../helpers/factories';
import { freshRepo, mount } from '../helpers/ui';

const BENCH = 'lib-bench-press';
const TODAY = '2026-06-10';
const user = userEvent.setup();
const leo = (o: Partial<Card> = {}): Card => ({
  id: 'leo-12345678', name: 'Léo', at: '2026-06-10T09:00:00.000Z', score: 3.334, steps: [10, 9, 8, null, 7, 6], week: { start: '2026-06-08', sessions: 3, volume: 12_000 },
  session: { title: 'Push day', date: '2026-06-09', minutes: 55, sets: 14, volume: 4000, with: ['Wolf'], lifts: [{ name: 'Bench press', reps: 5, weight: 90 }] }, ...o,
});

async function setup(o: { weight?: number; scale?: 'men' | 'women'; name?: string } = {}): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const add = async (id: string, date: string, weight: number) => {
    const s = mkSession(id, date, [BENCH], { title: 'Push', startedAt: `${date}T10:00:00.000Z`, endedAt: `${date}T11:00:00.000Z` });
    await repo.saveSession({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 5, weight }), mkSet({ reps: 5, weight })] })) });
  };
  await add('old', '2026-06-02', 50);
  await add('new', '2026-06-09', 90);
  if (o.weight) await repo.saveBody({ id: 'body-2026-06-01', date: '2026-06-01', weightKg: o.weight, parts: {} });
  if (o.scale || o.name) await repo.saveProfile({ id: 'moi-12345678', name: o.name ?? '', scale: o.scale ?? null });
  return repo;
}
const region = (name: string) => screen.findByRole('region', { name });

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T18:00:00`) });
});
afterEach(() => {
  vi.useRealTimers();
  setLang('en');
  Reflect.deleteProperty(navigator, 'share');
});

describe('mon grade', () => {
  it('demande le barème et le poids, puis montre le grade ; le poids est noté dans les mesures', async () => {
    const repo = await setup();
    mount(repo, '#/rank');
    await user.click(await screen.findByRole('button', { name: 'See my grade' }));
    expect(await screen.findByText('Choose a scale.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Women' }));
    await user.type(screen.getByLabelText('Body weight in kilograms'), '5');
    await user.click(screen.getByRole('button', { name: 'See my grade' }));
    expect(await screen.findByText('Weight must be between 20 and 400 kg.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Body weight in kilograms'), '8,5');
    await user.click(screen.getByRole('button', { name: 'See my grade' }));
    expect(within(await region('My grade')).getByText(/^(Bronze|Silver|Gold|Platinum|Diamond) I+$/, { selector: 'b' })).toBeInTheDocument();
    expect((await repo.listBody())[0]).toMatchObject({ date: TODAY, weightKg: 58.5 });
    expect((await repo.getProfile())!.scale).toBe('women');
    // le groupe travaillé porte l'exo qui le note, les autres disent quoi faire
    expect(screen.getByRole('link', { name: /Chest.*Bench press/ })).toHaveAttribute('href', `#/exercises/${BENCH}`);
    expect(screen.getByText(/^Squat, /)).toBeInTheDocument();
    const before = (await region('My grade')).textContent;
    await user.click(screen.getByRole('button', { name: 'Men' }));
    await waitFor(async () => expect((await region('My grade')).textContent).not.toBe(before));
  });
  it('se retrouve sur l’accueil, la fiche de l’exo et la fin de séance', async () => {
    const repo = await setup({ weight: 80, scale: 'men' });
    const v = mount(repo);
    expect(await screen.findByRole('link', { name: /Bronze|Silver/ })).toHaveAttribute('href', '#/rank');
    v.unmount();
    const w = mount(repo, `#/exercises/${BENCH}`);
    expect(await screen.findByRole('link', { name: 'Grade' })).toHaveTextContent(/^Platinum III\d+(\.5)? kg to Platinum II$/);
    w.unmount();
    const x = mount(repo, '#/history/new');
    expect(await region('New grades')).toHaveTextContent(/Bench pressPlatinum III \(was Silver I+\)/);
    x.unmount();
    setLang('fr');
    await repo.setSetting('language', 'fr');
    mount(repo, '#/rank');
    expect(await screen.findByText('Pectoraux')).toBeInTheDocument();
  });
  it('sans barème choisi, l’accueil propose de le découvrir et rien d’autre ne change', async () => {
    const repo = await setup({ weight: 80 });
    const v = mount(repo);
    expect(await screen.findByRole('link', { name: 'Find out my grade' })).toBeInTheDocument();
    v.unmount();
    mount(repo, '#/history/new');
    await screen.findByRole('button', { name: 'With someone' });
    expect(screen.queryByRole('region', { name: 'New grades' })).toBeNull();
  });
});

describe('séance à plusieurs', () => {
  it('note qui était là et le poids de chacun ; le total n’apparaît que complet', async () => {
    const repo = await setup();
    await repo.saveFriend(leo());
    mount(repo, '#/history/new');
    await user.click(await screen.findByRole('button', { name: 'With someone' }));
    const sheet = screen.getByRole('dialog', { name: 'Who was there?' });
    // l'ami a partagé la séance du même jour : son total est déjà là
    await user.click(within(sheet).getByRole('button', { name: 'Léo' }));
    expect(within(sheet).getByLabelText('Total lifted by Léo, in kilograms')).toHaveValue('4000');
    await user.type(within(sheet).getByLabelText('First name'), 'Sam');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    const card = await region('Together');
    expect(card).toHaveTextContent('You0.9 tLéo4.0 tSamAdd their weight');
    expect(card).not.toHaveTextContent('Total lifted');

    await user.click(within(card).getByRole('button', { name: 'Add their weight' }));
    await user.type(screen.getByLabelText('Total lifted by Sam, in kilograms'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Check the weight: numbers only.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Total lifted by Sam, in kilograms'));
    await user.type(screen.getByLabelText('Total lifted by Sam, in kilograms'), '3 100');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await region('Together')).toHaveTextContent('Total lifted8.0 t'));
    expect((await repo.getSession('new'))!.partners).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: 4000 }, { name: 'Sam', volume: 3100 }]);
  });
  it('l’historique dit avec qui ; tout retirer rend la séance en solo', async () => {
    const repo = await setup();
    await repo.saveSession({ ...(await repo.getSession('new'))!, partners: [{ name: 'Léo', volume: null }, { name: 'Sam', volume: null }] });
    const v = mount(repo, '#/history');
    expect(await screen.findByText('with Léo and Sam')).toBeInTheDocument();
    v.unmount();
    mount(repo, '#/history/new');
    await user.click(await screen.findByRole('button', { name: 'Edit who was there' }));
    await user.click(screen.getByRole('button', { name: 'Remove Léo' }));
    await user.click(screen.getByRole('button', { name: 'Remove Sam' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByRole('button', { name: 'With someone' })).toBeInTheDocument();
    expect(await repo.getSession('new')).not.toHaveProperty('partners');
  });
});

describe('partager', () => {
  it('demande le prénom une fois, montre un QR code et envoie un lien lisible par l’ami', async () => {
    const share = vi.fn<(d: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    Object.assign(navigator, { share });
    const repo = await setup({ weight: 80, scale: 'men' });
    mount(repo, '#/history/old');
    await user.click(await screen.findByRole('button', { name: 'Share' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter your name.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('How your friends see you'), '  Wolf ');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('img', { name: 'QR code of your link' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    const { text, url } = share.mock.calls[0]![0];
    expect(text).toMatch(/^Push · 60 min · 2 sets · 0\.5 t\nMy grade: /);
    const card = (await decodeCard(findPayload(url!)!))!;
    expect(card).toMatchObject({ name: 'Wolf', session: { title: 'Push', date: '2026-06-02' }, week: { start: '2026-06-08', sessions: 1 } });
    expect(card.id).toBe((await repo.getProfile())!.id);
    // la fois d'après, plus de question
    await user.click(await screen.findByRole('button', { name: 'Share' }));
    expect(await screen.findByRole('dialog', { name: 'Share this workout' })).toHaveTextContent('Wolf');
  });
  it('sans menu de partage, copie le lien ; partage refermé : rien ne se passe', async () => {
    const repo = await setup({ name: 'Wolf' });
    const v = mount(repo, '#/friends');
    await user.click(await screen.findByRole('button', { name: 'Invite a friend' }));
    await screen.findByRole('img', { name: 'QR code of your link' });
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(await screen.findByText('Link copied')).toBeInTheDocument();
    expect(await decodeCard(findPayload(await navigator.clipboard.readText())!)).toMatchObject({ name: 'Wolf', score: null });
    v.unmount();
    Object.assign(navigator, { share: vi.fn().mockRejectedValue(new DOMException('x', 'AbortError')) });
    mount(repo, '#/friends');
    await user.click(await screen.findByRole('button', { name: 'Invite a friend' }));
    await screen.findByRole('img', { name: 'QR code of your link' });
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    expect(screen.queryByText('Link copied')).toBeNull();
    expect(screen.getByRole('dialog', { name: 'Invite a friend' })).toBeInTheDocument();
  });
});

describe('recevoir un lien', () => {
  it('montre la carte, n’ajoute rien sans accord, puis classe l’ami et relie la séance', async () => {
    const repo = await setup({ weight: 80, scale: 'men', name: 'Wolf' });
    mount(repo, `#/friend/${await encodeCard(leo())}`);
    expect(await screen.findByRole('heading', { name: 'Léo' })).toBeInTheDocument();
    expect(await region('Workout')).toHaveTextContent(/Push day.*with Wolf.*55min.*14sets.*4\.0 t/);
    expect(await repo.listFriends()).toEqual([]);
    // Léo dit « avec Wolf » : la case est déjà cochée
    expect(screen.getByRole('checkbox', { name: /We trained together/ })).toBeChecked();
    await user.click(screen.getByRole('button', { name: 'Add to my friends' }));
    const board = await screen.findByRole('list', { name: 'Ranking' });
    expect(within(board).getAllByRole('listitem').map((l) => l.textContent)).toEqual([expect.stringMatching(/^1LéoPlatinum/), expect.stringMatching(/^2You/)]);
    expect((await repo.getSession('new'))!.partners).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: 4000 }]);

    await user.click(screen.getByRole('tab', { name: 'This week' }));
    expect(within(board).getAllByRole('listitem')[0]).toHaveTextContent('3 workouts12.0 t');
    await user.click(screen.getByRole('button', { name: /Léo/ }));
    const sheet = await screen.findByRole('dialog', { name: 'Léo' });
    expect(sheet).toHaveTextContent('1 workout together · 4.9 t');
    await user.click(within(sheet).getByRole('button', { name: 'Remove this friend' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Remove Léo?' })).getByRole('button', { name: 'Remove this friend' }));
    await waitFor(async () => expect(await repo.listFriends()).toEqual([]));
    expect((await repo.getSession('new'))!.partners).toHaveLength(1);
  });
  it('un ami connu est mis à jour ; case décochée, la séance ne change pas', async () => {
    const repo = await setup({ name: 'Wolf' });
    await repo.saveFriend(leo({ at: '2026-06-01T00:00:00.000Z', score: 1 }));
    mount(repo, `#/friend/${await encodeCard(leo())}`);
    await user.click(await screen.findByRole('checkbox', { name: /We trained together/ }));
    await user.click(screen.getByRole('button', { name: 'Update Léo' }));
    await screen.findByRole('list', { name: 'Ranking' });
    expect((await repo.listFriends()).map((f) => f.score)).toEqual([3.334]);
    expect(await repo.getSession('new')).not.toHaveProperty('partners');
  });
  it('lien abîmé ou lien à soi : un message clair', async () => {
    const repo = await setup({ name: 'Wolf' });
    const v = mount(repo, '#/friend/%E0%A4%A');
    expect(await screen.findByRole('heading', { name: 'This link cannot be read' })).toBeInTheDocument();
    v.unmount();
    mount(repo, `#/friend/${await encodeCard(leo({ id: 'moi-12345678' }))}`);
    expect(await screen.findByRole('heading', { name: 'This is your own link' })).toBeInTheDocument();
  });
  it('se colle aussi à la main', async () => {
    mount(await setup(), '#/friends');
    const code = await encodeCard(leo());
    await user.click(await screen.findByRole('button', { name: 'Paste a link I received' }));
    await user.type(screen.getByLabelText('Link'), 'bonjour');
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByText('There is no friend link in this text.')).toBeInTheDocument();
    await user.click(screen.getByLabelText('Link'));
    await user.paste(` https://example.org/wegogym/#/friend/${code}`);
    await user.click(screen.getByRole('button', { name: 'Open' }));
    expect(await screen.findByRole('heading', { name: 'Léo' })).toBeInTheDocument();
  });
  it('sur le téléphone neuf d’un ami, l’appli démarre vide : les carnets ne sont pas les siens', async () => {
    const start = async (hash: string) => {
      const repo = freshRepo();
      window.location.hash = hash;
      const v = render(<StoreProvider repo={repo} seed={allFixtures()}><App /></StoreProvider>);
      await waitFor(async () => expect(await repo.getSetting('seeded', false)).toBe(true));
      const n = (await repo.listSessions()).length;
      v.unmount();
      return n;
    };
    expect(await start(`#/friend/${await encodeCard(leo())}`)).toBe(0);
    expect(await start('')).toBeGreaterThan(10);
  });
});
