/**
 * Sécurité des images ajoutées par l'utilisateur : une sauvegarde peut en contenir,
 * c'est une entrée non fiable (SVG scripté, HTML déguisé, bombes de taille…).
 */
import { describe, it, expect } from 'vitest';
import { BACKUP_MAX_IMAGES, createBackup, parseBackup } from '../../src/data/backup';
import { mkExercise } from '../helpers/factories';
import { PNG, SVG, HTML, JPEG, b64 } from '../helpers/images';

const media = (id: string, mime: string, data: string) => ({ id, mime, data });
const withMedia = (items: unknown[], imageId: string | null = null) => {
  const b = createBackup({ exercises: [mkExercise('e1', 'E', { imageId })], playlists: [], sessions: [] }) as any;
  b.media = items;
  return JSON.stringify(b);
};
const rejects = (t: string, re?: RegExp) => {
  const r = parseBackup(t);
  expect(r.ok).toBe(false);
  if (re && !r.ok) expect(r.error).toMatch(re);
};

describe('sauvegarde — images', () => {
  it('accepte une image valide référencée par un exo', () => {
    const r = parseBackup(withMedia([media('im1', 'image/png', b64(PNG))], 'im1'));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.media).toHaveLength(1);
  });

  it('accepte l’absence d’image', () => {
    expect(parseBackup(withMedia([])).ok).toBe(true);
  });

  it('refuse un SVG (script possible), même annoncé comme PNG', () => {
    rejects(withMedia([media('im1', 'image/svg+xml', b64(SVG))]));
    rejects(withMedia([media('im1', 'image/png', b64(SVG))]), /image/i);
  });

  it('refuse du HTML déguisé en image', () => {
    rejects(withMedia([media('im1', 'image/jpeg', b64(HTML))]), /image/i);
    rejects(withMedia([media('im1', 'text/html', b64(HTML))]));
  });

  it('refuse un type annoncé qui ne correspond pas au contenu', () => {
    rejects(withMedia([media('im1', 'image/jpeg', b64(PNG))]), /image/i);
  });

  it('refuse du base64 invalide', () => {
    rejects(withMedia([media('im1', 'image/png', '%%%not-base64%%%')]));
    rejects(withMedia([media('im1', 'image/png', '')]));
  });

  it('refuse une image trop grosse (avant même de décoder tout)', () => {
    const huge = 'A'.repeat(2_200_000);
    rejects(withMedia([media('im1', 'image/png', huge)]));
  });

  it('refuse trop d’images', () => {
    const many = Array.from({ length: BACKUP_MAX_IMAGES + 1 }, (_, i) => media(`im${i}`, 'image/png', b64(PNG)));
    rejects(withMedia(many));
  });

  it('refuse un identifiant d’image douteux ou en double', () => {
    rejects(withMedia([media('../x', 'image/png', b64(PNG))]));
    rejects(withMedia([media('im1', 'image/png', b64(PNG)), media('im1', 'image/jpeg', b64(JPEG))]));
  });

  it('refuse un exo qui référence une image absente', () => {
    rejects(withMedia([], 'fantome'), /fantome/);
  });

  it('refuse des clés inconnues dans une image', () => {
    rejects(withMedia([{ ...media('im1', 'image/png', b64(PNG)), url: 'http://evil' }]));
  });
});
