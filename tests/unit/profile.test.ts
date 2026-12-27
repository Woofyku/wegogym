import { describe, expect, it } from 'vitest';
import { cleanName, myCard, NAME_MAX, type Profile } from '../../src/domain/friends';
import { ageOn, BIO_MAX, clampCrop, cleanBio, cleanLine, cropBox, dragCrop, GYM_MAX, mergeProfile, readDetails, readHeight, WHOLE, ZOOM_MAX, type DetailsInput } from '../../src/domain/profile';

const TODAY = '2026-12-27';
const EMPTY: DetailsInput = { bio: '', birthDate: '', height: '', aim: null, gym: '', since: '' };

describe('textes du profil', () => {
  it('la description garde ses lignes, une seule vide d’affilée, et perd ses caractères cachés', () => {
    expect(cleanBio('  Push  pull \r\n\r\n\r\n\n legs\u202E \u0007 \t! ')).toBe('Push pull\n\nlegs !');
    expect(cleanBio(' \n \u202E\n')).toBe('');
    expect([...cleanBio('💪'.repeat(500))]).toHaveLength(BIO_MAX);
  });
  it('déjà propre, un texte ne change plus (sinon il serait refusé à l’enregistrement)', () => {
    const odd = ['a \u202E b', 'a\u0007 \u0007b', ' \u2066x\u2069  y ', `${'x'.repeat(NAME_MAX - 1)} yz`, `${'x'.repeat(BIO_MAX - 1)}\n\nyz`, 'a\u2028\u2028\u2028b', 'a\u0085b', '\uFEFFa'];
    for (const s of odd) {
      expect(cleanName(cleanName(s)), JSON.stringify(s)).toBe(cleanName(s));
      expect(cleanBio(cleanBio(s)), JSON.stringify(s)).toBe(cleanBio(s));
    }
    expect(cleanName('a \u202E b')).toBe('a b');
    expect(cleanLine('x'.repeat(500), GYM_MAX)).toHaveLength(GYM_MAX);
  });
});

describe('détails', () => {
  it('l’âge change le jour de l’anniversaire', () => {
    expect([ageOn('1998-12-27', TODAY), ageOn('1998-12-28', TODAY), ageOn(TODAY, TODAY)]).toEqual([28, 27, 0]);
    expect(ageOn('2000-02-29', '2026-02-28')).toBe(25);
    expect([ageOn('2026-12-28', TODAY), ageOn('1899-12-31', TODAY), ageOn('1998-02-30', TODAY), ageOn('x', TODAY)]).toEqual([null, null, null, null]);
  });
  it.each([['178', 178], ['1,78', 178], ['1.78', 178], ['1m78', 178], ['1 m 78', 178], ['1,8', 180], ['2m', 200], ['178 cm', 178], ['177,6', 178], ['100', 100], ['250', 250]])('taille « %s » → %i cm', (s, cm) => {
    expect(readHeight(s)).toBe(cm);
  });
  it.each(['99', '251', '0,5', '3m', 'grand', '-178', '1e2', '17', '1,789', '', 'NaN'])('taille « %s » : refusée', (s) => {
    expect(readHeight(s)).toBeNull();
  });
  it('un formulaire vide est accepté et efface tout', () => {
    expect(readDetails(EMPTY, TODAY)).toEqual({ ok: true, details: { bio: undefined, birthDate: undefined, heightCm: undefined, aim: undefined, gym: undefined, since: undefined } });
  });
  it('relit un formulaire rempli', () => {
    expect(readDetails({ bio: ' Salut ', birthDate: '1998-03-14', height: '1,78', aim: 'muscle', gym: '  Basic-Fit  Lyon ', since: '2021' }, TODAY)).toEqual({ ok: true, details: { bio: 'Salut', birthDate: '1998-03-14', heightCm: 178, aim: 'muscle', gym: 'Basic-Fit Lyon', since: 2021 } });
  });
  it.each([
    [{ birthDate: '2027-01-01' }, 'Enter a real date of birth.'],
    [{ birthDate: '1998-02-30' }, 'Enter a real date of birth.'],
    [{ height: '17' }, 'Height must be between 100 and 250 cm.'],
    [{ since: '2027' }, 'Enter a real year.'],
    [{ since: '21' }, 'Enter a real year.'],
    [{ since: '1997', birthDate: '1998-03-14' }, 'Enter a real year.'],
  ])('refuse %o', (patch, error) => {
    expect(readDetails({ ...EMPTY, ...patch }, TODAY)).toEqual({ ok: false, error });
  });
});

describe('restauration en fusion', () => {
  const mine: Profile = { id: 'moi', name: 'Wolf', scale: 'men', secret: 's1', bio: 'ici', photoId: 'p1' };
  const theirs: Profile = { id: 'fichier', name: 'Woofy', scale: 'women', secret: 's2', bio: 'là', photoId: 'p2', heightCm: 178, since: 2021 };
  it('ce téléphone garde ce qu’il a, le fichier remplit le reste', () => {
    expect(mergeProfile(mine, theirs)).toEqual({ ...mine, heightCm: 178, since: 2021 });
    expect(mergeProfile(null, theirs)).toEqual(theirs);
  });
  it('sans pseudo ici, l’identité du fichier revient : mes amis me reconnaissent', () => {
    expect(mergeProfile({ id: 'neuf', name: '', scale: 'men' }, theirs)).toEqual({ ...theirs, scale: 'men' });
  });
  it('le secret d’un autre profil n’est jamais repris', () => {
    expect(mergeProfile({ id: 'moi', name: 'Wolf', scale: null }, theirs)).toEqual({ ...theirs, id: 'moi', name: 'Wolf', secret: undefined });
    expect(mergeProfile({ id: 'moi', name: 'Wolf', scale: null }, theirs)).not.toHaveProperty('secret');
  });
});

it('la carte envoyée aux amis ne contient que le pseudo et les grades', () => {
  const profile: Profile = { id: 'moi', name: 'Wolf', scale: 'men', bio: 'SECRET-bio', photoId: 'SECRET-photo', birthDate: '1998-03-14', heightCm: 178, aim: 'muscle', gym: 'SECRET-gym', since: 2021 };
  const card = myCard({ profile, rank: null, history: [], exercises: [], today: TODAY, now: `${TODAY}T10:00:00.000Z` });
  expect(Object.keys(card).sort()).toEqual(['at', 'id', 'name', 'score', 'session', 'steps', 'week']);
  expect(JSON.stringify(card)).not.toMatch(/SECRET|1998|178|2021|muscle/);
});

describe('cadrage de la photo', () => {
  it('au départ, le plus grand carré au centre', () => {
    expect(cropBox(900, 675, WHOLE)).toEqual({ x: 112.5, y: 0, side: 675 });
    expect(cropBox(600, 800, WHOLE)).toEqual({ x: 0, y: 100, side: 600 });
  });
  it('l’image suit le doigt, à la même vitesse quel que soit le zoom', () => {
    const c = dragCrop(800, 800, { x: 0.5, y: 0.5, zoom: 2 }, 50, -20, 200); // 400 px de photo dans 200 px d'écran
    expect(c.x).toBeCloseTo(0.5 - 100 / 800);
    expect(c.y).toBeCloseTo(0.5 + 40 / 800);
  });
  it('le cadre ne sort jamais de l’image, même poussé très loin ou avec un zoom absurde', () => {
    for (const [w, h] of [[900, 300], [300, 900], [1, 1], [480, 480]] as const)
      for (const zoom of [-3, 0, 1, 2.5, 99])
        for (const [dx, dy] of [[1e6, 1e6], [-1e6, 40], [0, -1e6]] as const) {
          const c = dragCrop(w, h, { x: 0.9, y: 0.1, zoom }, dx, dy, 264);
          const b = cropBox(w, h, c);
          expect(b.x).toBeGreaterThanOrEqual(-1e-9);
          expect(b.y).toBeGreaterThanOrEqual(-1e-9);
          expect(b.x + b.side).toBeLessThanOrEqual(w + 1e-9);
          expect(b.y + b.side).toBeLessThanOrEqual(h + 1e-9);
          expect(clampCrop(w, h, c).zoom).toBeLessThanOrEqual(ZOOM_MAX);
        }
  });
});
