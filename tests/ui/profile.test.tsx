// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createEvent, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import type { Repo } from '../../src/data/repo';
import { setLang } from '../../src/i18n';
import { isBusy } from '../../src/update';
import { cropPhoto, shrinkPhoto } from '../../src/ui/lib/photo';
import { mkSession, mkSet } from '../helpers/factories';
import { JPEG, PNG } from '../helpers/images';
import { freshRepo, mount } from '../helpers/ui';

// jsdom ne sait pas décoder une image : le vrai découpage est vérifié dans les tests e2e
vi.mock('../../src/ui/lib/photo', async (real) => ({ ...(await real<object>()), shrinkPhoto: vi.fn(), cropPhoto: vi.fn() }));

const TODAY = '2026-06-10';
const user = userEvent.setup();
const photo = () => new File([JPEG.slice()], 'p.jpg', { type: 'image/jpeg' });

async function setup(): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  const s = mkSession('a', '2026-06-02', ['lib-bench-press'], { title: 'Push', startedAt: '2026-06-02T10:00:00.000Z', endedAt: '2026-06-02T11:00:00.000Z' });
  await repo.saveSession({ ...s, exercises: s.exercises.map((e) => ({ ...e, sets: [mkSet({ reps: 10, weight: 80 }), mkSet({ reps: 10, weight: 70 })] })) });
  return repo;
}
/** Une photo est choisie et affichée dans le cadre : 800 × 600. */
async function pick(input = 'Gallery') {
  await user.upload(screen.getByLabelText(input), photo());
  const frame = await screen.findByRole('group', { name: 'Move the photo' });
  const img = frame.querySelector('img')!;
  Object.defineProperties(img, { naturalWidth: { value: 800 }, naturalHeight: { value: 600 } });
  fireEvent.load(img);
  return frame;
}
/** jsdom ne connaît pas les coordonnées d'un PointerEvent. */
const touch = (el: Element, type: 'pointerDown' | 'pointerMove' | 'pointerUp', pointerId: number, x: number, y: number) => {
  const e = createEvent[type](el);
  Object.defineProperties(e, { pointerId: { value: pointerId }, clientX: { value: x }, clientY: { value: y } });
  fireEvent(el, e);
};

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: new Date(`${TODAY}T18:00:00`) });
  URL.createObjectURL = vi.fn(() => 'blob:x');
  URL.revokeObjectURL = vi.fn();
  vi.mocked(shrinkPhoto).mockResolvedValue(JPEG);
  vi.mocked(cropPhoto).mockReset().mockResolvedValue(PNG);
});
afterEach(() => {
  vi.useRealTimers();
  setLang('en');
});

describe('mon profil', () => {
  it('ma photo est partout où je suis : accueil, réglages, classement et face-à-face', async () => {
    const repo = await setup();
    await repo.saveProfile({ id: 'me-12345678', name: 'Woofy', scale: null }, PNG);
    await repo.saveFriend({ id: 'leo-12345678', name: 'Léo', at: `${TODAY}T10:00:00.000Z`, score: 3.3, steps: [9, 9, 9, null, 7, 6], week: { start: '2026-06-08', sessions: 2, volume: 8000 }, session: null });
    mount(repo, '#/friends');
    const board = await screen.findByRole('list', { name: 'Ranking' });
    const row = (name: RegExp) => within(board).getAllByRole('listitem').find((l) => name.test(l.textContent!))!;
    await waitFor(() => expect(row(/You/).querySelector('.avatar img')).toHaveAttribute('src', 'blob:x'));
    // l'ami n'envoie pas sa photo : son initiale
    expect(row(/Léo/).querySelector('.avatar')).toHaveTextContent(/^L$/);
    // sans grade, plus de rond vide à côté de la photo
    expect(row(/You/).querySelector('.rank-badge')).toBeNull();
    await user.click(within(board).getByRole('button', { name: /Léo/ }));
    const duel = await screen.findByRole('dialog', { name: 'Léo' });
    await waitFor(() => expect(duel.querySelectorAll('.avatar img')).toHaveLength(1));
  });
  it('vide depuis l’accueil, puis rempli : tout s’affiche, le poids devient une pesée du jour', async () => {
    const repo = await setup();
    await repo.saveBody({ id: `body-${TODAY}`, date: TODAY, weightKg: null, parts: { waist: 80 } });
    mount(repo);
    await user.click(await screen.findByRole('link', { name: 'My profile' }));
    const me = await screen.findByRole('region', { name: 'My profile' });
    expect(within(me).getByRole('heading', { name: 'My profile' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull();
    expect(screen.getByRole('region', { name: 'Totals' })).toHaveTextContent('1workouts1.5 tlifted0 kmrun');

    await user.click(screen.getByRole('link', { name: 'Fill in my profile' }));
    await user.type(await screen.findByLabelText('Nickname'), '  Woofy ');
    await user.type(screen.getByLabelText('Description'), 'Push, pull{enter}et course');
    fireEvent.change(screen.getByLabelText('Date of birth'), { target: { value: '1998-06-11' } });
    await user.type(screen.getByLabelText('Training since (year)'), '2021');
    await user.type(screen.getByLabelText('Height (cm)'), '1,78');
    await user.type(screen.getByLabelText('Weight (kg)'), '78,5');
    await user.click(screen.getByRole('button', { name: 'Get stronger' }));
    await user.click(screen.getByRole('button', { name: 'Build muscle' }));
    expect(screen.getByRole('button', { name: 'Get stronger' })).toHaveAttribute('aria-pressed', 'false');
    await user.type(screen.getByLabelText('Gym'), 'Basic-Fit');
    await user.click(screen.getByRole('button', { name: 'Men' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));

    expect(await screen.findByRole('heading', { name: 'Woofy' })).toBeInTheDocument();
    const facts = [...document.querySelectorAll('.facts > div')].map((d) => d.textContent);
    expect(facts).toEqual(['Age27 years', 'Height178 cm', 'Weight78.5 kg', 'GoalBuild muscle', 'GymBasic-Fit', 'Training since2021']);
    expect(screen.getByText(/Push, pull/).textContent).toBe('Push, pull\net course');
    expect(await screen.findByRole('link', { name: /^Chest(Bronze|Silver|Gold|Platinum|Diamond)/ })).toHaveAttribute('href', '#/rank/chest'); // barème et poids connus : les grades sont là
    expect(await repo.getProfile()).toEqual({ id: expect.any(String), name: 'Woofy', scale: 'men', bio: 'Push, pull\net course', birthDate: '1998-06-11', heightCm: 178, aim: 'muscle', gym: 'Basic-Fit', since: 2021 });
    expect(await repo.listBody()).toEqual([{ id: `body-${TODAY}`, date: TODAY, weightKg: 78.5, parts: { waist: 80 } }]);
  });

  it('un champ vidé s’efface ; le poids non touché n’ajoute pas de pesée', async () => {
    const repo = await setup();
    await repo.saveProfile({ id: 'moi', name: 'Woofy', scale: 'men', secret: 's'.repeat(43), bio: 'x', heightCm: 178, aim: 'fit', gym: 'G' });
    await repo.saveBody({ id: 'body-2026-05-01', date: '2026-05-01', weightKg: 80.5, parts: {} });
    mount(repo, '#/profile/edit');
    await user.clear(await screen.findByLabelText('Description'));
    await user.clear(screen.getByLabelText('Height (cm)'));
    await user.clear(screen.getByLabelText('Gym'));
    await user.click(screen.getByRole('button', { name: 'Stay fit' }));
    expect(screen.getByLabelText('Weight (kg)')).toHaveValue('80.5');
    await user.click(screen.getByRole('button', { name: 'Save' }));
    expect(await screen.findByText('Profile saved')).toBeInTheDocument();
    expect(JSON.parse(JSON.stringify(await repo.getProfile()))).toEqual({ id: 'moi', name: 'Woofy', scale: 'men', secret: 's'.repeat(43) });
    expect(await repo.listBody()).toHaveLength(1);
  });

  it('une erreur ne perd rien et n’enregistre rien', async () => {
    const repo = await setup();
    await repo.saveProfile({ id: 'moi', name: 'Woofy', scale: null });
    mount(repo, '#/profile/edit');
    const save = () => user.click(screen.getByRole('button', { name: 'Save' }));
    await user.type(await screen.findByLabelText('Weight (kg)'), '7');
    await save();
    expect(await screen.findByText('Weight must be between 20 and 400 kg.')).toBeInTheDocument();
    await user.type(screen.getByLabelText('Height (cm)'), '17');
    await save();
    expect(await screen.findByText('Height must be between 100 and 250 cm.')).toBeInTheDocument();
    await user.clear(screen.getByLabelText('Nickname'));
    await save();
    expect(await screen.findByText('Enter your nickname.')).toBeInTheDocument();
    expect(screen.getByLabelText('Height (cm)')).toHaveValue('17');
    expect([await repo.getProfile(), await repo.listBody()]).toEqual([{ id: 'moi', name: 'Woofy', scale: null }, []]);
  });

  it('pendant la saisie, une mise à jour de l’appli attend', () => {
    window.location.hash = '#/profile/edit';
    expect(isBusy()).toBe(true);
    window.location.hash = '#/profile';
    expect(isBusy()).toBe(false);
  });

  it('dans le classement, ma ligne ouvre mon profil', async () => {
    mount(await setup(), '#/friends');
    expect(await screen.findByRole('link', { name: /You/ })).toHaveAttribute('href', '#/profile');
  });

  it('en français', async () => {
    const repo = await setup();
    await repo.setSetting('language', 'fr');
    await repo.saveProfile({ id: 'moi', name: 'Woofy', scale: null, birthDate: '1998-01-01', aim: 'lose', since: 2021 });
    mount(repo, '#/profile');
    await screen.findByRole('heading', { name: 'Woofy' });
    expect([...document.querySelectorAll('.facts > div')].map((d) => d.textContent)).toEqual(['Âge28 ans', 'ObjectifPerdre du poids', 'À la salle depuis2021']);
  });
});

describe('photo de profil', () => {
  it('choisie, cadrée au doigt, enregistrée avec « Enregistrer » seulement ; puis retirée', async () => {
    const repo = await setup();
    mount(repo, '#/profile/edit');
    await user.click(await screen.findByRole('button', { name: 'Profile picture' }));
    expect(screen.queryByRole('button', { name: 'Remove the photo' })).toBeNull();
    const frame = await pick();
    frame.setPointerCapture = vi.fn(); // jsdom ne connaît que de vrais doigts
    const img = frame.querySelector('img')!;
    expect(img.style.width).toBe('352px'); // 600 px de haut dans 264 : × 0,44
    fireEvent.change(screen.getByRole('slider', { name: 'Zoom' }), { target: { value: '2' } });
    expect(img.style.width).toBe('704px');
    const at = () => img.style.transform.match(/-?[\d.]+/g)!.map(Number);
    const before = at();
    touch(frame, 'pointerDown', 1, 100, 100);
    touch(frame, 'pointerMove', 1, 130, 80);
    expect(at()[0]! - before[0]!).toBeCloseTo(30);
    expect(at()[1]! - before[1]!).toBeCloseTo(-20);
    // un deuxième doigt : l'écart double, la photo aussi
    touch(frame, 'pointerDown', 2, 130, 180);
    touch(frame, 'pointerMove', 2, 130, 280);
    expect(parseFloat(img.style.width)).toBeCloseTo(1408);
    touch(frame, 'pointerUp', 1, 0, 0);
    touch(frame, 'pointerUp', 2, 0, 0);
    const still = at();
    touch(frame, 'pointerMove', 1, 0, 0);
    expect(at()).toEqual(still);
    fireEvent.keyDown(frame, { key: 'ArrowRight' });
    expect(at()[0]! - still[0]!).toBeCloseTo(-12);

    await user.click(screen.getByRole('button', { name: 'Use this photo' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(vi.mocked(cropPhoto).mock.calls[0]![1].zoom).toBeCloseTo(4);
    expect(await repo.getProfile()).toBeNull();
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.getProfile())?.photoId).toBeTruthy());
    expect([...(await repo.getImage((await repo.getProfile())!.photoId!))!.data]).toEqual([...PNG]);

    window.location.hash = '#/profile/edit';
    await user.click(await screen.findByRole('button', { name: 'Profile picture' }));
    await user.click(screen.getByRole('button', { name: 'Remove the photo' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await waitFor(async () => expect((await repo.getProfile())!.photoId).toBeUndefined());
  });

  it('illisible : un message, et la photo d’avant reste', async () => {
    const repo = await setup();
    const p = await repo.saveProfile({ id: 'moi', name: 'Woofy', scale: null }, JPEG);
    mount(repo, '#/profile/edit');
    await user.click(await screen.findByRole('button', { name: 'Profile picture' }));
    vi.mocked(shrinkPhoto).mockRejectedValueOnce(new Error('x'));
    await user.upload(screen.getByLabelText('Camera'), photo());
    expect(await screen.findByText('This photo could not be read.')).toBeInTheDocument();
    vi.mocked(cropPhoto).mockRejectedValueOnce(new Error('x'));
    await pick('Camera');
    await user.click(screen.getByRole('button', { name: 'Use this photo' }));
    await waitFor(() => expect(screen.getAllByText('This photo could not be read.')).toHaveLength(2));
    await user.click(screen.getByRole('button', { name: 'Another photo' }));
    expect(screen.getByRole('button', { name: 'Remove the photo' })).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Close' }));
    await user.click(screen.getByRole('button', { name: 'Save' }));
    await screen.findByText('Profile saved');
    expect((await repo.getProfile())!.photoId).toBe(p.photoId);
  });
});
