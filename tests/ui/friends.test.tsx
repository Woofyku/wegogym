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
import { gradeName } from '../../src/ui/Rank';
import { spawn } from 'node:child_process';
import { join } from 'node:path';
import { keyOf, newSecret, syncFriends } from '../../src/data/friends-server';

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
    await user.click(await screen.findByRole('button', { name: 'See my grades' }));
    expect(await screen.findByText('Choose a scale.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Women' }));
    await user.type(screen.getByLabelText('Body weight in kilograms'), '5');
    await user.click(screen.getByRole('button', { name: 'See my grades' }));
    expect(await screen.findByText('Weight must be between 20 and 400 kg.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Body weight in kilograms'), '8,5');
    await user.click(screen.getByRole('button', { name: 'See my grades' }));
    expect(within(await region('Chest')).getByText(/^((Bronze|Silver|Gold|Platinum|Diamond) I+|Unicorn)$/, { selector: 'b' })).toBeInTheDocument();
    expect((await repo.listBody())[0]).toMatchObject({ date: TODAY, weightKg: 58.5 });
    expect((await repo.getProfile())!.scale).toBe('women');
    // le muscle travaillé s'ouvre tout seul, avec l'exo qui le note
    expect(screen.getByRole('button', { name: 'Chest' })).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByRole('link', { name: /^Bench press/ })).toHaveAttribute('href', `#/exercises/${BENCH}`);
    // l'image suit le grade ; un muscle sans grade n'en a pas
    const shown = gradeName(Number(/badges\/chest-(\d+)-/.exec((await region('Chest')).querySelector('img')!.src)![1]));
    expect((await region('Chest')).querySelector('b')).toHaveTextContent(shown);
    expect(document.querySelectorAll('.my-badges .rank-badge.none')).toHaveLength(4);
    const before = (await region('Chest')).textContent;
    await user.click(screen.getByRole('button', { name: 'Men' }));
    await waitFor(async () => expect((await region('Chest')).textContent).not.toBe(before));
    // un muscle jamais noté dit quoi faire
    await user.click(screen.getByRole('button', { name: 'Legs' }));
    expect(await region('Legs')).toHaveTextContent('No grade yet');
    expect(screen.getByRole('link', { name: 'Squat' })).toBeInTheDocument();
  });
  it('un palier touché montre ses trois badges, du III au I ; sans 3D, l’image fixe reste', async () => {
    mount(await setup({ weight: 80, scale: 'men' }), '#/rank');
    await user.click(await screen.findByRole('button', { name: 'Gold' }));
    const sheet = await screen.findByRole('dialog', { name: 'Gold' });
    const shown = () => Number(/badges\/chest-(\d+)-/.exec(sheet.querySelector<HTMLImageElement>('.spin-badge img')!.src)![1]);
    expect(shown()).toBe(6);
    expect(within(sheet).queryByRole('slider')).toBeNull();
    for (const [name, step] of [['Gold II', 7], ['Gold I', 8], ['Gold III', 6]] as const) {
      await user.click(within(sheet).getByRole('button', { name }));
      expect(shown()).toBe(step);
      expect(within(sheet).getByRole('button', { name })).toHaveAttribute('aria-pressed', 'true');
    }
    await user.keyboard('{Escape}');
    // le palier où j'en suis s'ouvre sur ma division, la licorne n'en a pas
    const mine = (await region('Chest')).querySelector('b')!.textContent!;
    await user.click(screen.getByRole('button', { name: mine.split(' ')[0] }));
    expect(within(await screen.findByRole('dialog')).getByRole('button', { name: mine })).toHaveAttribute('aria-pressed', 'true');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Unicorn' }));
    expect((await screen.findByRole('dialog', { name: 'Unicorn' })).querySelector('.badge-steps')).toBeNull();
  });
  it('un palier plus haut dit combien soulever, et le barème change les poids', async () => {
    mount(await setup({ weight: 80, scale: 'men' }), '#/rank');
    const open = async (tier: string, step: string) => {
      await user.click(await screen.findByRole('button', { name: tier }));
      const sheet = await screen.findByRole('dialog', { name: tier });
      await user.click(within(sheet).getByRole('button', { name: step }));
      return within(sheet).getByRole('region', { name: `To lift for ${step}` });
    };
    const bench = (r: HTMLElement) => within(r).getByRole('link', { name: /^Bench press/ });
    const up = await open('Diamond', 'Diamond I');
    expect(up).toHaveTextContent('Men · 80 kg');
    // une série de 8, ou une seule rep plus lourde ; les autres exos du muscle suivent
    const [, set, one] = /8×(\d+(?:\.5)?).*or 1×(\d+(?:\.5)?)/.exec(bench(up).textContent!)!.map(Number) as [number, number, number];
    expect(one).toBeGreaterThan(set);
    expect(within(up).getAllByRole('link').length).toBeGreaterThan(2);
    // au poids du corps, c'est du lest
    expect(within(up).getByRole('link', { name: /^Dips/ })).toHaveTextContent(/8×\+\d/);
    await user.keyboard('{Escape}');
    // un palier déjà passé est coché
    expect(within(bench(await open('Bronze', 'Bronze I'))).getByRole('img', { name: 'Reached' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Bronze III' }));
    expect(screen.getByText('One logged set is enough.')).toBeInTheDocument();
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Women' }));
    await user.click(await screen.findByRole('button', { name: 'Unicorn' }));
    const women = await screen.findByRole('region', { name: 'To lift for Unicorn' });
    expect(women).toHaveTextContent('Women · 80 kg');
  });
  it('se retrouve sur l’accueil, la fiche de l’exo et la fin de séance', async () => {
    const repo = await setup({ weight: 80, scale: 'men' });
    const v = mount(repo);
    const mine = await region('My grades');
    expect(within(mine).getAllByRole('link').slice(1).map((a) => [a.getAttribute('href'), a.textContent])).toEqual([
      ['#/rank/chest', 'ChestPlatinum III'], ['#/rank/back', 'Back–'], ['#/rank/shoulders', 'Shoulders–'], ['#/rank/arms', 'Arms–'], ['#/rank/legs', 'Legs–'],
    ]);
    v.unmount();
    const w = mount(repo, `#/exercises/${BENCH}`);
    expect(await screen.findByRole('link', { name: 'Grade' })).toHaveTextContent(/^Platinum III\d+(\.5)? kg to Platinum II$/);
    w.unmount();
    const x = mount(repo, '#/history/new');
    expect(await region('New grades')).toHaveTextContent(/ChestPlatinum III \(was Silver I+\)Bench pressPlatinum III \(was Silver I+\)/);
    x.unmount();
    setLang('fr');
    await repo.setSetting('language', 'fr');
    mount(repo, '#/rank');
    expect(await region('Pecs')).toHaveTextContent(/^Platine III/);
  });
  it('sans barème choisi, l’accueil propose de le découvrir et rien d’autre ne change', async () => {
    const repo = await setup({ weight: 80 });
    const v = mount(repo);
    expect(await screen.findByRole('link', { name: 'Find out my grades' })).toBeInTheDocument();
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
    expect(within(sheet).queryByLabelText('Total lifted by Léo, in kilograms')).toBeNull();
    expect(within(sheet).getByText('4.0 t')).toBeInTheDocument();
    await user.type(within(sheet).getByLabelText('First name'), 'Sam');
    await user.click(within(sheet).getByRole('button', { name: 'Save' }));
    const card = await region('Together');
    expect(within(card).getByRole('row', { name: /Duration/ })).toHaveTextContent('Duration60 min55 min–');
    expect(within(card).getByRole('row', { name: /Volume/ })).toHaveTextContent('Volume0.9 t4.0 tAdd');
    expect(within(card).getByRole('row', { name: /Bench press/ })).toHaveTextContent('Bench press5×905×90–');
    expect(card).not.toHaveTextContent('Total lifted');

    await user.click(within(card).getByRole('button', { name: 'Add the weight of Sam' }));
    await user.type(screen.getByLabelText('Total lifted by Sam, in kilograms'), 'abc');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Check the weight: numbers only.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Total lifted by Sam, in kilograms'));
    await user.type(screen.getByLabelText('Total lifted by Sam, in kilograms'), '3 100');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect(await region('Together')).toHaveTextContent('Total lifted8.0 t'));
    expect((await repo.getSession('new'))!.partners).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: 4000, workout: leo().session }, { name: 'Sam', volume: 3100 }]);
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
  it('demande le pseudo une fois, montre un QR code et envoie un lien lisible par l’ami', async () => {
    const share = vi.fn<(d: ShareData) => Promise<void>>().mockResolvedValue(undefined);
    Object.assign(navigator, { share });
    const repo = await setup({ weight: 80, scale: 'men' });
    mount(repo, '#/history/old');
    await user.click(await screen.findByRole('button', { name: 'Share' }));
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByText('Enter your nickname.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('How your friends see you'), '  Wolf ');
    await user.click(screen.getByRole('button', { name: 'Next' }));
    expect(await screen.findByRole('img', { name: 'QR code of your link' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    await waitFor(() => expect(share).toHaveBeenCalledOnce());
    const { text, url } = share.mock.calls[0]![0];
    expect(text).toMatch(/^Push · 60 min · 2 sets · 0\.5 t\nMy grades: Chest Platinum III/);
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
    // l'initiale tient lieu de photo tant qu'il n'y en a pas
    expect(within(board).getAllByRole('listitem').map((l) => l.textContent)).toEqual([expect.stringMatching(/^1LLéoPlatinum/), expect.stringMatching(/^2WYou/)]);
    expect((await repo.getSession('new'))!.partners).toEqual([{ name: 'Léo', friendId: 'leo-12345678', volume: 4000, workout: leo().session }]);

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

describe('serveur d’amis', () => {
  it('sans adresse de serveur : aucun appel, aucun secret, et le lien ne porte pas de clé', async () => {
    const net = vi.spyOn(globalThis, 'fetch');
    const copied: string[] = [];
    Object.defineProperty(navigator, 'share', { configurable: true, value: async (x: ShareData) => void copied.push(x.url!) });
    const repo = await setup({ name: 'Wolf' });
    await repo.saveProfile({ id: 'moi-12345678', name: 'Wolf', scale: null, secret: newSecret() });
    mount(repo, '#/friends');
    await user.click(await screen.findByRole('button', { name: 'Invite a friend' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Send the link' })).toBeEnabled());
    await user.click(screen.getByRole('button', { name: 'Send the link' }));
    expect((await decodeCard(findPayload(copied[0]!)!))!.key).toBeUndefined();
    expect(screen.queryByRole('button', { name: 'Stop sharing' })).toBeNull();
    await new Promise((r) => setTimeout(r, 1000));
    expect(net).not.toHaveBeenCalled();
    net.mockRestore();
  });
  it('un ami arrive tout seul avec sa séance ; retiré, il ne revient pas', async () => {
    // le vrai programme, comme sur le VPS (SQLite ne se charge pas dans la page simulée)
    const server = spawn(process.execPath, [join(__dirname, '..', '..', 'server', 'main.ts')], { env: { ...process.env, DATA: ':memory:', HOST: '127.0.0.1', PORT: '0' }, stdio: ['ignore', 'pipe', 'ignore'] });
    const port = await new Promise<string>((ok) => server.stdout.on('data', (x: Buffer) => { const p = /:(\d+) for/.exec(String(x)); if (p) ok(p[1]!); }));
    vi.stubEnv('VITE_FRIENDS_URL', `http://127.0.0.1:${port}`);
    try {
      const [mine, his] = [newSecret(), newSecret()];
      const myKey = await keyOf(mine);
      const { at: _, ...card } = leo();
      const { with: w, ...session } = card.session!;
      // Léo a ouvert mon lien et m'a mis dans sa séance du 9
      await syncFriends(his, { card, log: [{ ...session, date: session.date!, with: w, startedAt: null, endedAt: null, tags: ['moi-12345678'] }], friends: { [myKey]: 0 }, drop: [] });
      const repo = await setup({ name: 'Wolf' });
      await repo.saveProfile({ id: 'moi-12345678', name: 'Wolf', scale: null, secret: mine });
      mount(repo, '#/history/new');
      expect(await screen.findByText('Léo is in your friends', {}, { timeout: 4000 })).toBeInTheDocument();
      expect(await screen.findByText('Léo trained with you')).toBeInTheDocument();
      expect(within(await region('Together')).getByRole('row', { name: /Bench press/ })).toHaveTextContent('5×905×90');
      expect(await repo.listFriends()).toMatchObject([{ id: 'leo-12345678', key: await keyOf(his) }]);

      window.location.hash = '#/friends';
      await user.click(within(await screen.findByRole('list', { name: 'Ranking' })).getByRole('button', { name: /Léo/ }));
      await user.click(screen.getByRole('button', { name: 'Remove this friend' }));
      await user.click(screen.getByRole('button', { name: 'Remove this friend' }));
      await waitFor(async () => expect(await repo.getSetting('friendsDropped', null)).toEqual([]), { timeout: 4000 });
      expect(await repo.listFriends()).toEqual([]);
      expect((await syncFriends(his, { card, log: [], friends: { [myKey]: 0 }, drop: [] }))!.keys).toEqual([]);

      // je garde nos séances, et j'efface mes traces du serveur
      expect((await repo.getSession('new'))!.partners).toHaveLength(1);
      await user.click(await screen.findByRole('button', { name: 'Stop sharing' }));
      await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Stop sharing' }));
      await waitFor(async () => expect((await repo.getProfile())!.secret).toBeUndefined());
    } finally {
      vi.unstubAllEnvs();
      server.kill();
    }
  });
});
