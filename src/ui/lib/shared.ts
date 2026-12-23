/** Fichiers reçus par « Partager → WE GO GYM » : le service worker (public/share-target.js) les pose dans un cache. */
import type { Shot } from './shot';

const CACHE = 'shared-files';

/** Prend les fichiers reçus et les efface du cache. */
export async function takeShared(): Promise<File[]> {
  if (!('caches' in window)) return [];
  const cache = await caches.open(CACHE);
  const files: File[] = [];
  for (const key of await cache.keys()) {
    const r = await cache.match(key);
    if (r) files.push(new File([await r.blob()], decodeURIComponent(r.headers.get('x-name') ?? ''), { type: r.headers.get('content-type') ?? '', lastModified: Number(r.headers.get('x-modified')) || Date.now() }));
  }
  await caches.delete(CACHE);
  return files;
}

/** Photos partagées qui attendent leur fiche repas, puis fichier de courses à importer. */
let shots: Shot[] = [];
let runFile: File | null = null;
export const giveShots = (l: Shot[]): void => void (shots = l);
export const nextShot = (): Shot | null => shots[0] ?? null;
export const dropShot = (): void => void (shots = shots.slice(1));
export const giveRunFile = (f: File | null): void => void (runFile = f);
export const sharedRunFile = (): File | null => runFile;
