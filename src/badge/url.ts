import type { RankMuscle } from '../domain/rank';

declare const __BADGES__: string; // empreinte de public/badges, posée par vite.config.ts

/** Le grand badge et sa géométrie, gardés dès qu'on les a vus : l'empreinte change leur adresse quand les badges changent, le téléphone ne ressort donc jamais les anciens. */
const kept = (file: string): string => `${import.meta.env.BASE_URL}badges/${file}?v=${__BADGES__}`;

export const badgeModel = (muscle: RankMuscle): string => kept(`${muscle}.bin`);
export const badgeLarge = (muscle: RankMuscle, step: number): string => kept(`${muscle}-${step}-512.webp`);
/** Le petit est livré avec l'appli. */
export const badgeSmall = (muscle: RankMuscle, step: number): string => `${import.meta.env.BASE_URL}badges/${muscle}-${step}-176.webp`;

/** Efface les badges d'avant, qui ne serviront plus. */
export async function dropOldBadges(): Promise<void> {
  if (typeof caches === 'undefined') return;
  const cache = await caches.open('images-v1');
  const old = (await cache.keys()).filter((r) => { const u = new URL(r.url); return u.pathname.includes('/badges/') && u.searchParams.get('v') !== __BADGES__; });
  await Promise.all(old.map((r) => cache.delete(r)));
}
