import { describe, expect, it } from 'vitest';
import { DRIVE_SCOPE, driveDue, foreignCopy, isClientId, loginUrl, readCopies, readDrive, readLogin } from '../../src/domain/cloud';

const ID = '123456-abc123.apps.googleusercontent.com';
const answer = (o: Record<string, string> = {}) => `#${new URLSearchParams({ state: 'S', access_token: 'ya29.abcdefghijk', token_type: 'Bearer', expires_in: '3599', scope: DRIVE_SCOPE, ...o })}`;

describe('connexion Google', () => {
  it('demande le seul dossier de l’appli, et rappelle le compte déjà choisi', () => {
    const u = new URL(loginUrl({ clientId: ID, redirect: 'https://x.fr/app/', state: 'S', email: 'a@b.fr' }));
    expect(u.origin + u.pathname).toBe('https://accounts.google.com/o/oauth2/v2/auth');
    expect(Object.fromEntries(u.searchParams)).toEqual({ client_id: ID, redirect_uri: 'https://x.fr/app/', response_type: 'token', scope: DRIVE_SCOPE, state: 'S', login_hint: 'a@b.fr' });
    expect(loginUrl({ clientId: ID, redirect: 'https://x.fr/', state: 'S', email: null })).not.toContain('login_hint');
  });
  it('lit la réponse', () => {
    expect(readLogin(answer(), 'S')).toEqual({ ok: true, token: 'ya29.abcdefghijk', seconds: 3599 });
    expect(readLogin('#error=access_denied&state=S', 'S')).toEqual({ ok: false, why: 'cancelled' });
    expect(readLogin('#state=S&error=server_error', 'S')).toEqual({ ok: false, why: 'failed' });
  });
  it('Google peut ajouter son adresse ou d’autres champs, dans n’importe quel ordre', () => {
    const token = 'access_token=ya29.abcdefghijk&token_type=Bearer&expires_in=3599';
    const ok = { ok: true, token: 'ya29.abcdefghijk', seconds: 3599 };
    expect(readLogin(`#state=S&iss=https://accounts.google.com&${token}&scope=${DRIVE_SCOPE}`, 'S')).toEqual(ok);
    expect(readLogin(`#scope=email ${DRIVE_SCOPE}&state=S&${token}&authuser=0&prompt=consent`, 'S')).toEqual(ok);
    expect(readLogin(`#state=S&iss=https://evil.example&${token}&scope=${DRIVE_SCOPE}`, 'S')).toEqual({ ok: false, why: 'failed' });
    expect(readLogin('#state=S&error_subtype=access_denied&error=interaction_required', 'S')).toEqual({ ok: false, why: 'failed' });
  });
  it('une adresse de l’appli n’est pas une réponse', () => {
    for (const h of ['', '#', '#/', '#/runs', '#runs', '#/exercises/access_token=1', '#/history/a&error=1']) expect(readLogin(h, 'S'), h).toBeNull();
  });
  it('refuse une réponse non demandée, tordue, ou sans l’accès coché', () => {
    expect(readLogin(answer(), null)).toEqual({ ok: false, why: 'failed' });
    expect(readLogin(answer({ state: 'autre' }), 'S')).toEqual({ ok: false, why: 'failed' });
    expect(readLogin(answer({ access_token: '<script>alert(1)</script>' }), 'S')).toEqual({ ok: false, why: 'failed' });
    expect(readLogin(answer({ expires_in: 'x' }), 'S')).toEqual({ ok: false, why: 'failed' });
    expect(readLogin(answer({ scope: 'openid' }), 'S')).toEqual({ ok: false, why: 'cancelled' });
  });
  it('identifiant public', () => {
    expect(isClientId(ID)).toBe(true);
    for (const x of ['', 'GOCSPX-secret', `${ID}.evil.fr`, `x${ID}`]) expect(isClientId(x), x).toBe(false);
  });
});

describe('versions dans le Drive', () => {
  const f = (id: string, createdTime: string, device = 'moi', workouts = '3') => ({ id, createdTime, appProperties: { device, workouts } });
  it('de la plus récente à la plus ancienne, sans les réponses tordues', () => {
    expect(readCopies({ files: [f('a', '2026-12-01T10:00:00Z'), f('b', '2026-12-03T10:00:00Z', 'autre', 'x'), { id: '../x', createdTime: '2026-12-04T10:00:00Z' }, { id: 'c' }, null] })).toEqual([
      { id: 'b', at: '2026-12-03T10:00:00Z', workouts: null, device: 'autre' },
      { id: 'a', at: '2026-12-01T10:00:00Z', workouts: 3, device: 'moi' },
    ]);
    for (const x of [null, {}, { files: 'x' }, []]) expect(readCopies(x)).toEqual([]);
  });
  it('un téléphone neuf ne passe jamais par-dessus sans demander', () => {
    const list = readCopies({ files: [f('a', '2026-12-01T10:00:00Z', 'ancien')] });
    expect(foreignCopy(list, { device: 'neuf', seenId: null })?.id).toBe('a');
    expect(foreignCopy(list, { device: 'neuf', seenId: 'a' })).toBeNull();
    expect(foreignCopy(list, { device: 'ancien', seenId: null })).toBeNull();
    expect(foreignCopy([], { device: 'neuf', seenId: null })).toBeNull();
  });
});

it('réglage relu : une valeur abîmée débranche au lieu de planter', () => {
  expect(readDrive({ device: 'd', email: 'a@b.fr', lastAt: '2026-12-01T10:00:00Z', seenId: 'a' })).toEqual({ device: 'd', email: 'a@b.fr', lastAt: '2026-12-01T10:00:00Z', seenId: 'a' });
  expect(readDrive({ device: 'd', lastAt: 'hier', email: 4 })).toEqual({ device: 'd', email: null, lastAt: null, seenId: null });
  for (const x of [null, 'x', {}, { device: 3 }]) expect(readDrive(x)).toBeNull();
});

it('à envoyer : dès une séance finie ; quelques repas attendent', () => {
  const s = (endedAt: string | null, source = 'app') => ({ source, endedAt }) as never;
  const m = (date: string) => ({ date, time: '12:00' }) as never;
  expect(driveDue([s('2026-12-02T10:00:00Z'), s(null), s(null, 'import')], [], '2026-12-01T10:00:00Z')).toEqual({ workouts: 1, meals: 0 });
  expect(driveDue([s('2026-12-02T10:00:00Z')], [m('2026-12-05')], '2026-12-03T10:00:00Z')).toBeNull();
  expect(driveDue([], Array.from({ length: 10 }, () => m('2026-12-05')), '2026-12-03T10:00:00Z')).toEqual({ workouts: 0, meals: 10 });
});
