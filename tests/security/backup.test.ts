/**
 * Sécurité : un fichier de sauvegarde est une entrée non fiable.
 * Il ne doit jamais pouvoir polluer, saturer ou injecter du contenu.
 */
import { describe, it, expect } from 'vitest';
import { createBackup, parseBackup, BACKUP_MAX_BYTES } from '../../src/data/backup';
import { JPEG, PNG, b64 } from '../helpers/images';
import { mkExercise, mkSession, mkPlaylist } from '../helpers/factories';

const valid = () =>
  createBackup({
    exercises: [mkExercise('e1', 'Leg extension')],
    playlists: [mkPlaylist('p1', [['e1']])],
    sessions: [mkSession('s1', '2026-03-16', ['e1'])],
  });
const text = (o: unknown) => JSON.stringify(o);
const mutate = (fn: (b: any) => void): string => {
  const b = JSON.parse(JSON.stringify(valid()));
  fn(b);
  return text(b);
};
const rejects = (t: string) => {
  const r = parseBackup(t);
  expect(r.ok).toBe(false);
  return r;
};

describe('parseBackup — accepte une sauvegarde valide', () => {
  it('roundtrip exact', () => {
    const r = parseBackup(text(valid()));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.sessions[0]?.id).toBe('s1');
  });
});

describe('parseBackup — échelons de poids (weightSteps)', () => {
  const steps = (v: unknown) => mutate((b) => (b.exercises[0].weightSteps = v));
  it('accepte null (poids libre) et une échelle croissante', () => {
    expect(parseBackup(steps(null)).ok).toBe(true);
    expect(parseBackup(steps([4.5, 9, 14, 18, 23])).ok).toBe(true);
    expect(parseBackup(steps([5])).ok).toBe(true);
  });
  it('rejette une échelle absente, vide, non croissante, avec doublon ou hors bornes', () => {
    rejects(mutate((b) => delete b.exercises[0].weightSteps));
    rejects(steps([]));
    rejects(steps([9, 4.5]));
    rejects(steps([4.5, 4.5]));
    rejects(steps([0, 5]));
    rejects(steps([-5, 5]));
    rejects(steps([5, 1001]));
    rejects(steps([5, 1e9]));
  });
  it('rejette les valeurs non numériques ou un mauvais type', () => {
    rejects(steps(['5', '10']));
    rejects(steps([5, null]));
    rejects(steps('4.5,9'));
    rejects(steps({ 0: 5 }));
    rejects(steps([5, 'Infinity']));
  });
  it('rejette une échelle de plus de 60 échelons', () => {
    rejects(steps(Array.from({ length: 61 }, (_, i) => i + 1)));
    expect(parseBackup(steps(Array.from({ length: 60 }, (_, i) => i + 1))).ok).toBe(true);
  });
});

describe('parseBackup — entrées hostiles', () => {
  it('rejette un JSON invalide ou vide', () => {
    rejects('');
    rejects('{not json');
    rejects('null');
    rejects('[]');
    rejects('"string"');
  });

  it('rejette un fichier trop gros avant même de le parser', () => {
    const big = '{"app":"wegogym","pad":"' + 'x'.repeat(BACKUP_MAX_BYTES + 10) + '"}';
    const r = rejects(big);
    if (!r.ok) expect(r.error).toMatch(/too large|MB/i);
  });

  it('rejette une autre appli ou une version inconnue', () => {
    rejects(mutate((b) => (b.app = 'autre')));
    rejects(mutate((b) => (b.version = 999)));
    rejects(mutate((b) => delete b.version));
  });

  it('rejette les clés inconnues (strict) à tous les niveaux', () => {
    rejects(mutate((b) => (b.extra = 1)));
    rejects(mutate((b) => (b.exercises[0].admin = true)));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].evil = 'x')));
  });

  it('ne pollue jamais Object.prototype (__proto__, constructor, prototype)', () => {
    const payloads = [
      '{"__proto__":{"polluted":true},"app":"wegogym","version":1,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[]}',
      '{"app":"wegogym","version":1,"exportedAt":"x","exercises":[{"__proto__":{"polluted":true}}],"playlists":[],"sessions":[]}',
      '{"constructor":{"prototype":{"polluted":true}}}',
    ];
    for (const p of payloads) parseBackup(p);
    expect(({} as any).polluted).toBeUndefined();
    expect((Object.prototype as any).polluted).toBeUndefined();
  });

  it('rejette des chaînes démesurées', () => {
    rejects(mutate((b) => (b.exercises[0].name = 'x'.repeat(5000))));
    rejects(mutate((b) => (b.sessions[0].notes = ['x'.repeat(5000)])));
  });

  it('rejette trop d’éléments dans un tableau', () => {
    rejects(
      mutate((b) => {
        b.exercises[0].aliases = Array.from({ length: 500 }, (_, i) => `a${i}`);
      }),
    );
    rejects(
      mutate((b) => {
        b.sessions[0].exercises[0].sets = Array.from({ length: 5000 }, () => b.sessions[0].exercises[0].sets[0]);
      }),
    );
  });

  it('rejette caractères de contrôle et caractères bidi (usurpation d’affichage)', () => {
    rejects(mutate((b) => (b.exercises[0].name = 'Leg\u0000extension')));
    rejects(mutate((b) => (b.exercises[0].name = 'Leg\u202Eextension')));
    rejects(mutate((b) => (b.sessions[0].title = 'ok\u2066x')));
  });

  it('rejette des nombres absurdes (négatifs, NaN, infinis, énormes)', () => {
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].weight = -5)));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].weight = 1e9)));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].reps = 1.5)));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].plus = 1))); // le « + » poulie n'existe plus
    rejects(mutate((b) => (b.exercises[0].plusKg = 2.3)));
    rejects(mutate((b) => (b.exercises[0].goalKg = 0)));
    rejects(mutate((b) => (b.exercises[0].goalKg = -20)));
    rejects(mutate((b) => (b.exercises[0].goalKg = 1e6)));
    rejects(mutate((b) => (b.exercises[0].goalKg = '60')));
    rejects(mutate((b) => delete b.exercises[0].goalKg));
    rejects('{"app":"wegogym","version":1,"exportedAt":"x","exercises":[],"playlists":[],"sessions":[{"id":"s","title":"t","date":null,"playlistId":null,"source":"app","importIndex":null,"exercises":[{"exerciseId":"e","setup":null,"sets":[{"kind":"work","weight":NaN}],"notes":[],"supersetWithPrevious":false,"alternativeOfPrevious":false}],"notes":[]}]}');
  });

  it('rejette des dates mal formées ou impossibles', () => {
    rejects(mutate((b) => (b.sessions[0].date = '16/03/2026')));
    rejects(mutate((b) => (b.sessions[0].date = '2026-13-45')));
    rejects(mutate((b) => (b.sessions[0].date = '<script>')));
  });

  it('rejette des identifiants contenant autre chose que [A-Za-z0-9_-]', () => {
    for (const id of ['../../etc/passwd', '<script>alert(1)</script>', 'a b', 'é', '', 'x'.repeat(200)]) {
      rejects(mutate((b) => (b.exercises[0].id = id)));
    }
  });

  it('rejette les références cassées (séance → exo inexistant, playlist → exo inexistant)', () => {
    const r1 = rejects(mutate((b) => (b.sessions[0].exercises[0].exerciseId = 'fantome')));
    if (!r1.ok) expect(r1.error).toMatch(/fantome/);
    rejects(mutate((b) => (b.playlists[0].slots[0].exerciseIds = ['fantome'])));
  });

  it('rejette les doublons d’identifiants', () => {
    rejects(mutate((b) => b.exercises.push({ ...b.exercises[0] })));
    rejects(mutate((b) => b.sessions.push({ ...b.sessions[0] })));
  });

  it('rejette des types incorrects', () => {
    rejects(mutate((b) => (b.exercises = 'oops')));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].tags = 'slow')));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].tags = ['inconnu'])));
    rejects(mutate((b) => (b.sessions[0].exercises[0].sets[0].kind = 'cardio')));
  });
});

describe('contenu actif : stocké tel quel, jamais interprété', () => {
  it('un nom contenant du HTML/JS reste une simple chaîne (l’UI l’échappe)', () => {
    const xss = '<img src=x onerror=alert(1)>';
    const b = createBackup({ exercises: [mkExercise('e1', xss)], playlists: [], sessions: [] });
    const r = parseBackup(JSON.stringify(b));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.exercises[0]?.name).toBe(xss);
  });
});

describe('mensurations hostiles', () => {
  const base = () => JSON.parse(JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [] })));
  const ok = { id: 'body-2026-03-01', date: '2026-03-01', weightKg: 80, parts: {} };
  it.each([
    ['id sans rapport avec la date', [{ ...ok, id: 'body-x' }]],
    ['deux mesures le même jour', [ok, ok]],
    ['partie du corps inconnue', [{ ...ok, parts: { nose: 12 } }]],
    ['valeur hors bornes', [{ ...ok, weightKg: 1e9 }]],
    ['texte à la place d’un nombre', [{ ...ok, weightKg: '80' }]],
    ['champ en trop', [{ ...ok, evil: 1 }]],
  ])('refuse : %s', (_, body) => {
    expect(parseBackup(JSON.stringify({ ...base(), body })).ok).toBe(false);
  });
  it('accepte une mesure normale', () => {
    expect(parseBackup(JSON.stringify({ ...base(), body: [ok] })).ok).toBe(true);
  });
});

describe('repas hostiles', () => {
  const base = () => JSON.parse(JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [] })));
  const ok = { id: 'meal-1', date: '2026-03-01', time: '12:30', tags: ['protein'], name: 'Skyr', imageId: null };
  it.each([
    ['photo absente du fichier', [{ ...ok, imageId: 'im-fantome' }]],
    ['deux fois le même id', [ok, ok]],
    ['id qui sort du dossier', [{ ...ok, id: '../x' }]],
    ['case inconnue', [{ ...ok, tags: ['poison'] }]],
    ['case en double', [{ ...ok, tags: ['veg', 'veg'] }]],
    ['heure impossible', [{ ...ok, time: '25:00' }]],
    ['nom trop long', [{ ...ok, name: 'x'.repeat(61) }]],
    ['nom avec un caractère qui retourne le texte', [{ ...ok, name: 'a\u202Eb' }]],
    ['champ en trop', [{ ...ok, url: 'http://evil' }]],
  ])('refuse : %s', (_, meals) => {
    expect(parseBackup(JSON.stringify({ ...base(), meals })).ok).toBe(false);
  });
  it('accepte un repas normal', () => {
    expect(parseBackup(JSON.stringify({ ...base(), meals: [ok] })).ok).toBe(true);
  });
});

describe('détails, produits et compléments hostiles', () => {
  const base = () => JSON.parse(JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [] })));
  const detail = { foods: [{ name: 'riz', produce: false }], sources: ['plant'], cooking: [], size: null, origin: null };
  const product = { barcode: '3017620422003', name: 'X', brand: null, nutriScore: 'a', nova: 1, ingredients: null };
  const meal = (o: object) => ({ meals: [{ id: 'meal-1', date: '2026-03-01', time: '12:30', tags: [], name: null, imageId: null, detail, product, ...o }] });
  const day = { id: 'intake-2026-03-01', date: '2026-03-01', creatine: true, whey: false };
  it.each([
    ['13 aliments', meal({ detail: { ...detail, foods: Array(13).fill(detail.foods[0]) } })],
    ['aliment au texte retourné', meal({ detail: { ...detail, foods: [{ name: 'a\u202Eb', produce: false }] } })],
    ['source inconnue', meal({ detail: { ...detail, sources: ['poison'] } })],
    ['calories glissées', meal({ detail: { ...detail, kcal: 9 } })],
    ['faux code-barres', meal({ product: { ...product, barcode: '3017620422004' } })],
    ['adresse dans le produit', meal({ product: { ...product, url: 'http://evil' } })],
    ['NOVA hors bornes', meal({ product: { ...product, nova: 5 } })],
    ['complément en double', { intakes: [day, day] }],
    ['complément au mauvais jour', { intakes: [{ ...day, id: 'intake-2026-03-02' }] }],
  ])('refuse : %s', (_, o) => expect(parseBackup(JSON.stringify({ ...base(), ...o })).ok).toBe(false));
  it('accepte des données normales', () => expect(parseBackup(JSON.stringify({ ...base(), ...meal({}), intakes: [day] })).ok).toBe(true));
});

describe('profil hostile', () => {
  const ok = { id: 'moi', name: 'Wolf', scale: 'men', bio: 'Push\npull', photoId: 'im-1', birthDate: '1998-03-14', heightCm: 178, aim: 'muscle', gym: 'Basic-Fit', since: 2021 };
  const file = (profile: object, media = [{ id: 'im-1', mime: 'image/jpeg', data: b64(JPEG) }]) => JSON.stringify({ ...JSON.parse(JSON.stringify(createBackup({ exercises: [], playlists: [], sessions: [] }))), media, profile });
  it('accepte un profil complet, et un profil d’avant la v14', () => {
    expect(parseBackup(file(ok)).ok).toBe(true);
    expect(parseBackup(file({ id: 'moi', name: '', scale: null })).ok).toBe(true);
  });
  it.each([
    ['description trop longue', { bio: 'x'.repeat(161) }],
    ['description au texte retourné', { bio: 'a\u202Eb' }],
    ['description au caractère de contrôle', { bio: 'a\u0000b' }],
    ['cent lignes vides', { bio: `a${'\n'.repeat(100)}b` }],
    ['salle au texte retourné', { gym: 'a\u2066b' }],
    ['salle sur deux lignes', { gym: 'a\nb' }],
    ['date impossible', { birthDate: '1998-02-30' }],
    ['né en 1800', { birthDate: '1800-01-01' }],
    ['taille hors bornes', { heightCm: 9e9 }],
    ['taille à virgule', { heightCm: 178.5 }],
    ['objectif inconnu', { aim: '__proto__' }],
    ['année absurde', { since: -5 }],
    ['photo inconnue', { photoId: 'im-2' }],
    ['photo par une adresse', { photoId: 'https://evil.example/x.png' }],
    ['champ en trop', { url: 'http://evil' }],
  ])('refuse : %s', (_, o) => expect(parseBackup(file({ ...ok, ...o })).ok).toBe(false));
  it('refuse une photo dont le contenu ment sur son type', () => {
    expect(parseBackup(file(ok, [{ id: 'im-1', mime: 'image/jpeg', data: b64(PNG) }])).ok).toBe(false);
    expect(parseBackup(file(ok, [{ id: 'im-1', mime: 'image/svg+xml', data: b64(new TextEncoder().encode('<svg onload="alert(1)"/>')) }])).ok).toBe(false);
  });
});
