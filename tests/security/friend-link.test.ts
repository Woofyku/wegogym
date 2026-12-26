/**
 * Sécurité : un lien d'ami est écrit par n'importe qui. Il ne doit ni bloquer l'appli, ni la saturer,
 * ni faire entrer une valeur que la sauvegarde refuserait ensuite.
 */
import { deflateRawSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { createBackup, parseBackup } from '../../src/data/backup';
import { decodeCard, encodeCard } from '../../src/data/friend-link';
import type { Card } from '../../src/domain/friends';

const good = (): any[] => [1, 'leo-12345678', 'Léo', 1_798_000_000, 2.5, [7, 6, null, 5, 4, 3], ['2026-12-21', 2, 9000], ['Push', '2026-12-24', 60, 12, 4200, ['Wolf'], [['Bench press', 8, 80]]]];
const pack = (x: unknown): string => deflateRawSync(typeof x === 'string' ? x : JSON.stringify(x)).toString('base64url');
const decode = (fn: (c: any[]) => void) => {
  const c = good();
  fn(c);
  return decodeCard(pack(c));
};

describe('lien d’ami hostile', () => {
  it('le lien de référence, lui, est lu', async () => {
    expect(await decodeCard(pack(good()))).toMatchObject({ id: 'leo-12345678', name: 'Léo', score: 2.5, session: { volume: 4200 } });
  });
  it.each<[string, (c: any[]) => void]>([
    ['autre version', (c) => (c[0] = 2)],
    ['identifiant avec chemin', (c) => (c[1] = '../../x')],
    ['identifiant de prototype', (c) => (c[1] = { toString: 'x' })],
    ['nom vide', (c) => (c[2] = '   ')],
    ['nom trop long', (c) => (c[2] = 'x'.repeat(31))],
    ['nom qui retourne le texte', (c) => (c[2] = 'Léo\u202Egro.elgoog')],
    ['nom sur plusieurs lignes', (c) => (c[2] = 'Léo\nWolf')],
    ['date absurde', (c) => (c[3] = 1e15)],
    ['date négative', (c) => (c[3] = -5)],
    ['date en texte', (c) => (c[3] = 'demain')],
    ['score hors échelle', (c) => (c[4] = 7)],
    ['grade hors échelle', (c) => (c[5][0] = 16)],
    ['grade à virgule', (c) => (c[5][0] = 2.5)],
    ['cinq groupes', (c) => c[5].pop()],
    ['semaine impossible', (c) => (c[6][0] = '2026-02-31')],
    ['volume négatif', (c) => (c[6][2] = -1)],
    ['séance démesurée', (c) => (c[7][4] = 1e12)],
    ['titre piégé', (c) => (c[7][0] = 'a\u0000b')],
    ['trop de monde', (c) => (c[7][5] = Array.from({ length: 10 }, (_, i) => `P${i}`))],
    ['trop d’exos', (c) => (c[7][6] = Array.from({ length: 7 }, () => ['x', 1, 1]))],
    ['charge infinie', (c) => (c[7][6][0][2] = 1e9)],
    ['objet à la place de la séance', (c) => (c[7] = { __proto__: { a: 1 } })],
  ])('refuse : %s', async (_n, fn) => expect(await decode(fn)).toBeNull());

  it.each([['vide', ''], ['caractères interdits', '<script>alert(1)</script>'], ['encodage cassé', '%E0%A4%A'], ['pas compressé', 'AAAA'], ['un seul caractère', 'A'], ['JSON coupé', pack('[1,"leo"')], ['JSON qui n’est pas une liste', pack('{"id":"x"}')], ['null', pack('null')]])('refuse sans planter : %s', async (_n, x) => expect(await decodeCard(x)).toBeNull());

  it('une bombe de compression s’arrête tout de suite', async () => {
    const bomb = pack(' '.repeat(4_000_000));
    expect(bomb.length).toBeLessThan(6000);
    const t = performance.now();
    expect(await decodeCard(bomb)).toBeNull();
    expect(performance.now() - t).toBeLessThan(500);
    expect(await decodeCard('A'.repeat(1_000_000))).toBeNull();
  });

  it('du code dans un nom reste du texte, et ce qui est accepté passe la sauvegarde', async () => {
    const card = (await decode((c) => (c[2] = '<img src=x onerror=1>'))) as Card;
    expect(card.name).toBe('<img src=x onerror=1>');
    const file = JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [], friends: [card] }));
    expect(parseBackup(file).ok).toBe(true);
    expect(await decodeCard(await encodeCard(card))).toEqual(card);
  });
});

describe('sauvegarde hostile : amis', () => {
  const base = async () => JSON.parse(JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [], friends: [(await decodeCard(pack(good())))!], profile: { id: 'moi', name: 'Wolf', scale: null } })));
  it.each<[string, (b: any) => void]>([
    ['ami en double', (b) => b.friends.push(b.friends[0])],
    ['champ inconnu', (b) => (b.friends[0].evil = 1)],
    ['nom non nettoyé', (b) => (b.friends[0].name = ' Léo ')],
    ['201 amis', (b) => (b.friends = Array.from({ length: 201 }, (_, i) => ({ ...b.friends[0], id: `a${i}` })))],
    ['barème inconnu', (b) => (b.profile.scale = 'x')],
    ['profil sans identifiant', (b) => (b.profile.id = '')],
  ])('refuse : %s', async (_n, fn) => {
    const b = await base();
    expect(parseBackup(JSON.stringify(b)).ok).toBe(true);
    fn(b);
    expect(parseBackup(JSON.stringify(b)).ok).toBe(false);
  });
});
