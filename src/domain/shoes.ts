/** Chaussures de course : kilomètres de chaque paire. Fonctions pures, jamais d'exception. */
import type { Run, Shoe } from './types';

export type ShoeResult = { ok: true; shoe: Shoe } | { ok: false; error: string };
export interface ShoeInput {
  name: string;
  startKm?: number | null;
  maxKm?: number | null;
  retired?: boolean;
}

export const SHOE_NAME_MAX = 60;
export const SHOES_MAX = 100;
/** Une paire tient en général entre 500 et 800 km. */
export const DEFAULT_MAX_KM = 700;
const r1 = (n: number): number => Math.round(n * 10) / 10;

export function saveShoe(id: string, input: ShoeInput, old?: Shoe): ShoeResult {
  const name = input.name.trim();
  const startKm = input.startKm ?? 0;
  const maxKm = input.maxKm ?? DEFAULT_MAX_KM;
  if (!id || !name) return { ok: false, error: 'Give this pair a name.' };
  if (name.length > SHOE_NAME_MAX) return { ok: false, error: `Name is too long (${SHOE_NAME_MAX} characters max).` };
  if (!(Number.isFinite(startKm) && startKm >= 0 && startKm <= 5000)) return { ok: false, error: 'Kilometres already run must be between 0 and 5000.' };
  if (!(Number.isFinite(maxKm) && maxKm >= 50 && maxKm <= 5000)) return { ok: false, error: 'The limit must be between 50 and 5000 km.' };
  return { ok: true, shoe: { id, name, startKm: r1(startKm), maxKm: Math.round(maxKm), retired: input.retired ?? false, gear: old?.gear ?? null } };
}

export interface ShoeUse {
  shoe: Shoe;
  km: number;
  runs: number;
  worn: boolean;
}

/** Les paires en service d'abord, la dernière portée en tête. */
export function shoeUse(shoes: readonly Shoe[], runs: readonly Run[]): ShoeUse[] {
  const last = new Map<string, string>();
  const use = new Map(shoes.map((shoe) => [shoe.id, { shoe, km: shoe.startKm, runs: 0, worn: false }]));
  for (const r of runs) {
    const u = r.shoeId === undefined ? undefined : use.get(r.shoeId);
    if (!u) continue;
    u.km += r.distanceKm ?? 0;
    u.runs++;
    if (r.date > (last.get(u.shoe.id) ?? '')) last.set(u.shoe.id, r.date);
  }
  return [...use.values()]
    .map((u) => ({ ...u, km: r1(u.km), worn: u.km >= u.shoe.maxKm }))
    .sort((a, b) => Number(a.shoe.retired) - Number(b.shoe.retired) || (last.get(b.shoe.id) ?? '').localeCompare(last.get(a.shoe.id) ?? '') || a.shoe.name.localeCompare(b.shoe.name));
}

/** Paire proposée pour une nouvelle course : la dernière portée, si elle sert encore ; la seule, s'il n'y en a qu'une. */
export function usualShoe(shoes: readonly Shoe[], runs: readonly Run[]): string | undefined {
  const active = shoeUse(shoes, runs).filter((u) => !u.shoe.retired);
  return active[0] && (active[0].runs > 0 || active.length === 1) ? active[0].shoe.id : undefined;
}

const key = (s: string): string => s.trim().toLowerCase();

/** Relie les courses importées aux paires : par leur nom Strava, sinon par leur nom. Une paire inconnue est créée. */
export function linkShoes<T extends Run & { gear: string | null }>(runs: readonly T[], shoes: readonly Shoe[], newId: () => string): { runs: T[]; created: Shoe[] } {
  const known = new Map<string, Shoe>();
  for (const s of shoes) known.set(key(s.name), s);
  for (const s of shoes) if (s.gear) known.set(key(s.gear), s); // une paire renommée ici garde son nom Strava
  const created: Shoe[] = [];
  const linked = runs.map((r) => {
    const gear = r.gear?.trim().slice(0, SHOE_NAME_MAX).trim();
    if (!gear) return r;
    let shoe = known.get(key(gear));
    if (!shoe) {
      if (shoes.length + created.length >= SHOES_MAX) return r;
      shoe = { id: newId(), name: gear, startKm: 0, maxKm: DEFAULT_MAX_KM, retired: false, gear };
      known.set(key(gear), shoe);
      created.push(shoe);
    }
    return { ...r, shoeId: shoe.id };
  });
  return { runs: linked, created };
}
