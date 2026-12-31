/** Toucher des muscles, obtenir une séance : ses propres exos, ceux qu'on fait le plus. Fonctions pures. */
import { HOME_GYM, gymOf } from './gyms';
import { isVariant } from './one-side';
import { STANDARDS } from './rank';
import { compareSessions } from './stats';
import type { Exercise, Muscle, Playlist, Session } from './types';

/** Ce qu'on touche sur le corps, du plus gros muscle au plus petit : c'est aussi l'ordre de la séance. */
export const ZONES = {
  quads: ['quads'],
  hamstrings: ['hamstrings'],
  glutes: ['glutes'],
  back: ['lats', 'upper_back', 'traps', 'lower_back'],
  chest: ['chest'],
  shoulders: ['side_delts', 'front_delts', 'rear_delts'],
  hips: ['adductors', 'abductors'],
  calves: ['calves'],
  triceps: ['triceps'],
  biceps: ['biceps'],
  forearms: ['forearms'],
  core: ['abs'],
} as const satisfies Record<string, readonly Muscle[]>;
export type Zone = keyof typeof ZONES;
export const ALL_ZONES = Object.keys(ZONES) as Zone[];
const SMALL: ReadonlySet<Zone> = new Set(['hips', 'calves', 'triceps', 'biceps', 'forearms', 'core']);

export const zoneOf = (m: Muscle | null): Zone | null => (m && ALL_ZONES.find((z) => (ZONES[z] as readonly Muscle[]).includes(m))) || null;
export const inOrder = (zones: readonly Zone[]): Zone[] => ALL_ZONES.filter((z) => zones.includes(z));

export interface PickInput {
  exercises: readonly Exercise[];
  sessions: readonly Session[];
  playlists: readonly Playlist[];
  /** La salle où l'on est : ce qu'on y fait passe devant. */
  gym?: string;
}

/** Séances lues, et ce que pèse chacune face à la suivante : l'habitude d'aujourd'hui compte plus que celle de l'an dernier. */
const LOOK_BACK = 60;
const FADE = 0.95;
const ELSEWHERE = 0.4;

/** Les exos d'une zone : ceux qu'on fait le plus, puis ceux de ses playlists, puis les classiques de la bibliothèque. */
export function candidates(zone: Zone, { exercises, sessions, playlists, gym = HOME_GYM }: PickInput): Exercise[] {
  const score = new Map<string, number>();
  [...sessions].sort(compareSessions).reverse().slice(0, LOOK_BACK).forEach((s, i) => {
    for (const id of new Set(s.exercises.filter((e) => e.sets.some((x) => x.kind === 'work')).map((e) => e.exerciseId))) {
      score.set(id, (score.get(id) ?? 0) + FADE ** i * (gymOf(s) === gym ? 1 : ELSEWHERE));
    }
  });
  const listed = new Set(playlists.flatMap((p) => p.slots.flatMap((s) => s.exerciseIds)));
  const value = (e: Exercise): number => score.get(e.id) ?? (listed.has(e.id) ? 0 : e.name in STANDARDS ? -1 : -2);
  return exercises.filter((e) => zoneOf(e.muscle) === zone && (score.has(e.id) || listed.has(e.id) || !isVariant(e.id))).sort((a, b) => value(b) - value(a) || a.name.localeCompare(b.name));
}

/** Combien d'exos par zone pour une séance d'une heure environ. */
export const perZone = (zones: number, zone: Zone): number => Math.min(SMALL.has(zone) ? 3 : 5, Math.max(1, Math.floor(7 / Math.max(1, zones))));

/** La séance : les zones du plus gros muscle au plus petit et, dans une zone, des muscles différents avant deux fois le même. */
export function pickExercises(zones: readonly Zone[], input: PickInput): string[] {
  return inOrder(zones).flatMap((zone) => {
    const all = candidates(zone, input);
    const out: Exercise[] = [];
    const n = perZone(zones.length, zone);
    while (out.length < n) {
      const left = all.filter((e) => !out.includes(e));
      const next = left.slice(0, 6).find((e) => !out.some((x) => x.muscle === e.muscle)) ?? left[0];
      if (!next) break;
      out.push(next);
    }
    // ceux qui font travailler plusieurs muscles d'abord
    return out.sort((a, b) => Number(b.secondary.length >= 2) - Number(a.secondary.length >= 2)).map((e) => e.id);
  });
}

/** L'exo suivant de la même zone, qui n'est pas déjà dans la liste ; null s'il n'y en a plus. */
export function another(id: string, taken: readonly string[], input: PickInput): string | null {
  const zone = zoneOf(input.exercises.find((e) => e.id === id)?.muscle ?? null);
  if (!zone) return null;
  const all = candidates(zone, input).map((e) => e.id);
  const at = all.indexOf(id);
  return [...all.slice(at + 1), ...all.slice(0, Math.max(0, at))].find((x) => !taken.includes(x)) ?? null;
}
