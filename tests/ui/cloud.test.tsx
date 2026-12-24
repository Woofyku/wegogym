// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { setLang } from '../../src/i18n';
import type { Repo } from '../../src/data/repo';
import { DRIVE_SCOPE } from '../../src/domain/cloud';
import { clientId, dropToken, page, takeArrival, welcomeBack } from '../../src/ui/lib/google';
import { todayISO } from '../../src/ui/lib/time';
import { answerDrive, fakeDrive, type FakeDrive } from '../helpers/drive';
import { stuckBackup } from '../helpers/stuck';
import { freshRepo, mount } from '../helpers/ui';

const today = todayISO();
let drive: FakeDrive;
let left: string[];

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  takeArrival();
  setLang('en');
  drive = fakeDrive();
  left = [];
  vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '123456-abc123.apps.googleusercontent.com');
  vi.spyOn(page, 'leave').mockImplementation((u) => void left.push(u));
  vi.stubGlobal('fetch', async (url: string, init: RequestInit = {}) => {
    const r = answerDrive(drive, { method: init.method ?? 'GET', url, auth: (init.headers as Record<string, string>).Authorization ?? null, body: (init.body as string) ?? null });
    return new Response(r.status === 204 ? null : (r.text ?? JSON.stringify(r.json ?? {})), { status: r.status, headers: r.headers });
  });
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

async function athlete(): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  expect(await repo.importBackup(stuckBackup(today), 'replace')).toMatchObject({ ok: true });
  return repo;
}
async function empty(): Promise<Repo> {
  const repo = freshRepo();
  await repo.ensureLibrary();
  return repo;
}
/** Google dit oui et renvoie dans l'appli, qui redémarre. */
function comeBack(repo: Repo, extra: Record<string, string> = {}) {
  const state = new URL(left.at(-1)!).searchParams.get('state')!;
  cleanup();
  window.location.hash = `#${new URLSearchParams({ state, access_token: 'ya29.abcdefghijkl', expires_in: '3599', scope: DRIVE_SCOPE, ...extra })}`;
  welcomeBack();
  const back = window.location.hash;
  mount(repo, back);
  return back;
}
async function connect(repo: Repo) {
  const user = userEvent.setup();
  mount(repo, '#/settings');
  await user.click(await screen.findByRole('button', { name: 'Connect Google Drive' }));
  expect(left).toHaveLength(1);
  expect(comeBack(repo)).toBe('#/settings');
  return user;
}

describe('sauvegarde Google Drive', () => {
  it('l’appli en ligne a son vrai identifiant ; un identifiant abîmé ne propose rien', async () => {
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', '');
    expect(clientId()).toMatch(/^855210100975-/);
    vi.stubEnv('VITE_GOOGLE_CLIENT_ID', 'abc');
    mount(await empty(), '#/settings');
    await screen.findByText('Export a backup');
    expect(screen.queryByRole('button', { name: 'Connect Google Drive' })).toBeNull();
  });

  it('se connecte, envoie tout, et le jeton ne traîne ni dans l’adresse ni dans la base', async () => {
    const repo = await athlete();
    await connect(repo);
    expect(await screen.findByText('Saved to Google Drive')).toBeInTheDocument();
    expect(drive.files).toHaveLength(1);
    expect(JSON.parse(drive.files[0]!.body).sessions).toHaveLength((await repo.listSessions()).length);
    expect(drive.files[0]!.body).not.toContain('ya29');
    expect(window.location.hash).not.toContain('ya29');
    const kept = await repo.getSetting<Record<string, unknown>>('drive', {});
    expect(kept.email).toBe('athlete@example.com');
    expect(JSON.stringify(kept)).not.toContain('ya29');
    expect(await screen.findByText(/athlete@example\.com/)).toBeInTheDocument();
  });

  it('Android : l’appli est restée ouverte derrière Google, seul l’adresse change', async () => {
    const repo = await athlete();
    const user = userEvent.setup();
    mount(repo, '#/settings');
    await user.click(await screen.findByRole('button', { name: 'Connect Google Drive' }));
    const state = new URL(left[0]!).searchParams.get('state')!;
    window.location.hash = `#state=${state}&iss=https://accounts.google.com&access_token=ya29.abcdefghijkl&token_type=Bearer&expires_in=3599&scope=${DRIVE_SCOPE}`;
    expect(await screen.findByText(/athlete.*Last one/)).toBeInTheDocument();
    expect(window.location.hash).toBe('#/settings');
    expect(drive.files).toHaveLength(1);
  });

  it('Android : connecté dans une autre fenêtre, l’écran resté derrière se met à jour au retour', async () => {
    const repo = await athlete();
    mount(repo, '#/settings');
    await screen.findByRole('button', { name: 'Connect Google Drive' });
    await repo.setSetting('drive', { device: 'd', email: 'athlete@example.com', lastAt: new Date().toISOString(), seenId: null });
    document.dispatchEvent(new Event('visibilitychange'));
    expect(await screen.findByText(/athlete.*Last one/)).toBeInTheDocument();
  });

  it('refus chez Google : un message, rien n’est branché', async () => {
    const repo = await athlete();
    const user = userEvent.setup();
    mount(repo, '#/settings');
    await user.click(await screen.findByRole('button', { name: 'Connect Google Drive' }));
    cleanup();
    window.location.hash = `#error=access_denied&state=${new URL(left[0]!).searchParams.get('state')}`;
    welcomeBack();
    mount(repo, window.location.hash);
    expect((await screen.findAllByText(/Google Drive was not connected\./)).length).toBeGreaterThan(0);
    expect(screen.getAllByRole('alert').some((x) => x.closest('section')?.getAttribute('aria-label') === 'Google Drive')).toBe(true);
    expect(await repo.getSetting('drive', null)).toBeNull();
    expect(drive.calls).toEqual([]);
  });

  it('téléphone neuf : la sauvegarde déjà présente n’est pas écrasée ; on la restaure', async () => {
    const old = { id: 'old1', createdTime: '2026-12-01T10:00:00.000Z', appProperties: { workouts: '24', device: 'ancien' }, body: stuckBackup(today) };
    drive = fakeDrive([old]);
    const repo = await empty();
    const user = await connect(repo);
    const sheet = await screen.findByRole('dialog', { name: 'A backup is already in your Drive' });
    expect(sheet).toHaveTextContent('24 workouts');
    expect(drive.files).toEqual([old]);
    await user.click(within(sheet).getByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByText(/Restored \d+ workouts/)).toBeInTheDocument();
    expect((await repo.listSessions()).length).toBe(JSON.parse(old.body).sessions.length);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    // la suite s'écrit normalement
    await user.click(screen.getByRole('button', { name: 'Save now' }));
    await waitFor(() => expect(drive.files).toHaveLength(2));
  });

  it('refermer la question n’envoie rien et ne la repose pas toute seule', async () => {
    drive = fakeDrive([{ id: 'old1', createdTime: '2026-12-01T10:00:00.000Z', appProperties: { workouts: '99', device: 'ancien' }, body: '{}' }]);
    const user = await connect(await athlete());
    await screen.findByRole('dialog', { name: 'A backup is already in your Drive' });
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    await new Promise((r) => setTimeout(r, 150));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(drive.files).toHaveLength(1);
  });

  it('une séance finie part seule tant que l’accès est valable, sinon en un appui', async () => {
    const repo = await athlete();
    await connect(repo);
    await waitFor(() => expect(drive.files).toHaveLength(1));
    await screen.findByText(/athlete.*Last one/);
    const last = (await repo.listSessions()).find((s) => s.source === 'app')!;
    const add = (id: string) => repo.saveSession({ ...last, id, date: today, startedAt: new Date().toISOString(), endedAt: new Date().toISOString() });
    await new Promise((r) => setTimeout(r, 20));
    await add('neuve-1');
    cleanup();
    mount(repo, '#/');
    await waitFor(() => expect(drive.files).toHaveLength(2));
    expect(drive.files[1]!.body).toContain('neuve-1');

    // l'accès a expiré : un rappel, un appui, et on revient au même endroit
    dropToken();
    await repo.setSetting('drive', { ...(await repo.getSetting<object>('drive', {})), lastAt: '2020-01-01T00:00:00.000Z' });
    cleanup();
    mount(repo, '#/');
    const card = await screen.findByRole('region', { name: 'Backup reminder' });
    expect(drive.files).toHaveLength(2);
    await userEvent.setup().click(within(card).getByRole('button', { name: 'Save to Google Drive' }));
    expect(new URL(left.at(-1)!).searchParams.get('login_hint')).toBe('athlete@example.com');
    comeBack(repo);
    await waitFor(() => expect(drive.files).toHaveLength(3));
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Backup reminder' })).toBeNull());
  });

  it('garde les 5 dernières versions, et en restaure une choisie', async () => {
    const repo = await athlete();
    const user = await connect(repo);
    for (let n = 1; n <= 6; n++) {
      await waitFor(() => expect(drive.calls.filter((c) => c.startsWith('PUT'))).toHaveLength(n));
      const b = await screen.findByRole('button', { name: 'Save now' });
      await waitFor(() => expect(b).toBeEnabled());
      if (n < 6) await user.click(b);
    }
    expect(drive.files).toHaveLength(5);
    await user.click(screen.getByRole('button', { name: 'Restore' }));
    const list = await screen.findByRole('dialog', { name: 'Restore from Google Drive' });
    const rows = within(list).getAllByRole('button', { name: /workouts/ });
    expect(rows).toHaveLength(5);
    await user.click(rows[4]!);
    await user.click(await screen.findByRole('button', { name: 'Merge with my data' }));
    expect(await screen.findByText(/Restored \d+ workouts/)).toBeInTheDocument();
  });

  it.each([
    [401, '{}', 'Google asks you to sign in again.'],
    [403, '{"error":{"errors":[{"reason":"storageQuotaExceeded"}]}}', 'Your Google Drive is full.'],
    [403, '{"error":{"errors":[{"reason":"accessNotConfigured"}]}}', 'Google Drive is not turned on for this app yet.'],
    [500, '', 'Google Drive did not accept this. Try again later.'],
  ])('erreur %i : message clair, rien n’est marqué sauvegardé', async (status, body, message) => {
    drive.fail = { status, body };
    const repo = await athlete();
    await connect(repo);
    expect((await screen.findAllByText(message)).length).toBeGreaterThan(0);
    expect(await repo.getSetting<{ lastAt: string | null }>('drive', { lastAt: 'x' })).toMatchObject({ lastAt: null });
  });

  it('une sauvegarde piégée dans le Drive est refusée sans toucher aux données', async () => {
    drive = fakeDrive([{ id: 'bad', createdTime: '2026-12-01T10:00:00.000Z', appProperties: { device: 'x' }, body: '{"app":"wegogym","version":10,"sessions":"x"}' }]);
    const repo = await athlete();
    const before = (await repo.listSessions()).length;
    const user = await connect(repo);
    await user.click(await screen.findByRole('button', { name: 'Replace my data' }));
    expect(await screen.findByText(/Invalid backup/)).toBeInTheDocument();
    expect((await repo.listSessions()).length).toBe(before);
  });

  it('déconnecter : plus d’envoi, les versions restent dans le Drive', async () => {
    const repo = await athlete();
    const user = await connect(repo);
    await screen.findByText(/athlete.*Last one/);
    await user.click(screen.getByRole('button', { name: 'Disconnect' }));
    await user.click(within(screen.getByRole('dialog')).getByRole('button', { name: 'Disconnect' }));
    expect(await screen.findByRole('button', { name: 'Connect Google Drive' })).toBeInTheDocument();
    expect(drive.files).toHaveLength(1);
    expect(sessionStorage.length).toBe(0);
  });
});
