/**
 * Édition d'une playlist (le gabarit d'une séance) : créneaux, superset et
 * alternatives « OU ». Une alternative est TOUJOURS un exercice existant du dictionnaire ;
 * la première (après l'exo principal) est le choix de remplacement par défaut, modifiable.
 * Fonctions pures et immuables.
 */
import { ALL_MUSCLES } from './stats';
import type { Exercise, Muscle, Playlist, PlaylistColor, PlaylistSlot, Session, SetEntry, SlotReference } from './types';

export const PLAYLIST_COLORS: readonly PlaylistColor[] = ['violet', 'blue', 'turquoise', 'green', 'yellow', 'orange', 'pink'];

/** Une séance importée vient-elle du même carnet que la playlist ? */
export const fromDoc = (s: Pick<Session, 'id' | 'source'>, p: Pick<Playlist, 'id'>): boolean => s.source === 'import' && s.id.replace(/^se-/, '').replace(/-\d+$/, '') === p.id.replace(/^pl-/, '');

/** La playlist d'une séance ; pour les anciennes séances des carnets, celle du même carnet. */
export function playlistOf(s: Pick<Session, 'id' | 'playlistId' | 'source'>, playlists: readonly Playlist[]): Playlist | undefined {
  return playlists.find((p) => (s.playlistId === null ? fromDoc(s, p) : p.id === s.playlistId));
}

export type EditResult = { ok: true; playlist: Playlist } | { ok: false; error: string };

const MAX_NAME = 120;
const MAX_SLOTS = 60;
const MAX_ALTERNATIVES = 5;

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function cleanName(name: string): { ok: true; name: string } | { ok: false; error: string } {
  const n = name.trim();
  if (n.length === 0) return fail('Give the playlist a name.');
  if (n.length > MAX_NAME) return fail(`Name too long (${MAX_NAME} characters maximum).`);
  return { ok: true, name: n };
}

export function newPlaylist(id: string, name: string, now: string, color: PlaylistColor | null = null): Playlist {
  return { id, name: name.trim(), slots: [], muscles: null, ...(color && { color }), createdAt: now, updatedAt: now };
}

export function renamePlaylist(p: Playlist, name: string, now: string): EditResult {
  const n = cleanName(name);
  if (!n.ok) return n;
  return { ok: true, playlist: { ...p, name: n.name, updatedAt: now } };
}

/** Un créneau est « lié au précédent » seulement s'il a un précédent. */
const normalize = (slots: PlaylistSlot[]): PlaylistSlot[] =>
  slots.map((s, i) => {
    const slot = i === 0 && s.supersetWithPrevious ? { ...s, supersetWithPrevious: false } : s;
    // une référence suit son exo : elle disparaît avec lui
    return slot.references?.some((r) => !slot.exerciseIds.includes(r.exerciseId))
      ? { ...slot, references: slot.references.filter((r) => slot.exerciseIds.includes(r.exerciseId)) }
      : slot;
  });

const withSlots = (p: Playlist, slots: PlaylistSlot[], now: string): Playlist => ({ ...p, slots: normalize(slots), updatedAt: now });

function nextSlotId(p: Playlist): string {
  let max = 0;
  for (const s of p.slots) {
    const m = /^sl-(\d+)$/.exec(s.id);
    if (m) max = Math.max(max, Number(m[1]));
  }
  return `sl-${max + 1}`;
}

const used = (p: Playlist): Set<string> => new Set(p.slots.flatMap((s) => s.exerciseIds));

function check(p: Playlist, exercises: readonly Exercise[], exerciseId: string): string | null {
  if (!exercises.some((e) => e.id === exerciseId)) return 'Pick an exercise from the library.';
  if (used(p).has(exerciseId)) return 'This exercise is already in the playlist.';
  return null;
}

export interface AddSlotOptions {
  at?: number;
  supersetWithPrevious?: boolean;
  /** Exo existant proposé par défaut comme « OU ». */
  alternativeId?: string;
}

export function addSlot(p: Playlist, exercises: readonly Exercise[], exerciseId: string, opts: AddSlotOptions, now: string): EditResult {
  if (p.slots.length >= MAX_SLOTS) return fail('Too many exercises in this playlist.');
  const bad = check(p, exercises, exerciseId);
  if (bad) return fail(bad);
  const ids = [exerciseId];
  if (opts.alternativeId !== undefined) {
    if (opts.alternativeId === exerciseId) return fail('The alternative must be a different exercise.');
    const badAlt = check(p, exercises, opts.alternativeId);
    if (badAlt) return fail(badAlt);
    ids.push(opts.alternativeId);
  }
  const at = opts.at ?? p.slots.length;
  if (!Number.isInteger(at) || at < 0 || at > p.slots.length) return fail('Invalid position.');
  const slot: PlaylistSlot = { id: nextSlotId(p), exerciseIds: ids, supersetWithPrevious: !!opts.supersetWithPrevious };
  return { ok: true, playlist: withSlots(p, [...p.slots.slice(0, at), slot, ...p.slots.slice(at)], now) };
}

const find = (p: Playlist, slotId: string): number => p.slots.findIndex((s) => s.id === slotId);
const replaceSlot = (p: Playlist, i: number, slot: PlaylistSlot, now: string): Playlist =>
  withSlots(p, p.slots.map((s, k) => (k === i ? slot : s)), now);

export function removeSlot(p: Playlist, slotId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  return { ok: true, playlist: withSlots(p, p.slots.filter((_, k) => k !== i), now) };
}

export function moveSlot(p: Playlist, slotId: string, to: number, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  if (!Number.isInteger(to) || to < 0 || to >= p.slots.length) return fail('Invalid position.');
  const slots = [...p.slots];
  const [item] = slots.splice(i, 1);
  slots.splice(to, 0, item!);
  return { ok: true, playlist: withSlots(p, slots, now) };
}

export function toggleSlotSuperset(p: Playlist, slotId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  if (i === 0) return fail('The first exercise cannot be a superset with the previous one.');
  const s = p.slots[i]!;
  return { ok: true, playlist: replaceSlot(p, i, { ...s, supersetWithPrevious: !s.supersetWithPrevious }, now) };
}

/** Alternative de remplacement proposée par défaut pour ce créneau. */
export function defaultAlternative(slot: Pick<PlaylistSlot, 'exerciseIds'>): string | null {
  return slot.exerciseIds[1] ?? null;
}

/** Définit (ou remplace) l'alternative par défaut du créneau par un exo existant. */
export function setAlternative(p: Playlist, exercises: readonly Exercise[], slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  if (exerciseId === slot.exerciseIds[0]) return fail('The alternative must be a different exercise.');
  // le remplacement par lui-même (même alternative déjà par défaut) ne compte pas comme doublon
  const without: Playlist = { ...p, slots: p.slots.map((s, k) => (k === i ? { ...s, exerciseIds: [s.exerciseIds[0]!, ...s.exerciseIds.slice(2)] } : s)) };
  const bad = check(without, exercises, exerciseId);
  if (bad) return fail(bad);
  const [main, , ...rest] = slot.exerciseIds;
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [main!, exerciseId, ...rest] }, now) };
}

export function addAlternative(p: Playlist, exercises: readonly Exercise[], slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  if (slot.exerciseIds.length - 1 >= MAX_ALTERNATIVES) return fail('Too many alternatives for this exercise.');
  const bad = check(p, exercises, exerciseId);
  if (bad) return fail(bad);
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [...slot.exerciseIds, exerciseId] }, now) };
}

export function removeAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  if (exerciseId === slot.exerciseIds[0]) return fail('The main exercise cannot be removed here.');
  if (!slot.exerciseIds.includes(exerciseId)) return fail('This alternative does not exist.');
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: slot.exerciseIds.filter((id) => id !== exerciseId) }, now) };
}

/** Remonte une alternative existante en première position (choix par défaut). */
export function makeDefaultAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  const [main, ...alts] = slot.exerciseIds;
  if (!alts.includes(exerciseId)) return fail('This alternative does not exist.');
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [main!, exerciseId, ...alts.filter((id) => id !== exerciseId)] }, now) };
}

/** Échange l'exo principal du créneau avec l'alternative choisie. */
export function promoteAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  const [main, ...alts] = slot.exerciseIds;
  if (!alts.includes(exerciseId)) return fail('This alternative does not exist.');
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [exerciseId, main!, ...alts.filter((id) => id !== exerciseId)] }, now) };
}

/**
 * Tags de muscles d'une playlist : ceux choisis par l'utilisateur, sinon déduits des exos principaux
 * des créneaux (du plus présent au moins présent, à égalité dans l'ordre anatomique).
 */
export function playlistMuscles(p: Playlist, exercises: readonly Exercise[]): Muscle[] {
  if (p.muscles !== null) return [...p.muscles];
  const byId = new Map(exercises.map((e) => [e.id, e]));
  const count = new Map<Muscle, number>();
  for (const slot of p.slots) {
    const m = byId.get(slot.exerciseIds[0] ?? '')?.muscle;
    if (m) count.set(m, (count.get(m) ?? 0) + 1);
  }
  return [...count.entries()].sort((a, b) => b[1] - a[1] || ALL_MUSCLES.indexOf(a[0]) - ALL_MUSCLES.indexOf(b[0])).map(([m]) => m);
}

/** Choisit les tags de muscles (null = automatique, [] = aucun). Chaque muscle doit exister, une seule fois. */
export function setPlaylistMuscles(p: Playlist, muscles: readonly Muscle[] | null, now: string): EditResult {
  if (muscles !== null) {
    if (!muscles.every((m) => ALL_MUSCLES.includes(m))) return fail('Unknown muscle.');
    if (new Set(muscles).size !== muscles.length) return fail('Each muscle can be added only once.');
  }
  return { ok: true, playlist: { ...p, muscles: muscles === null ? null : [...muscles], updatedAt: now } };
}

/** Choisit la couleur d'une playlist ; null l'enlève. */
export function setPlaylistColor(p: Playlist, color: PlaylistColor | null, now: string): EditResult {
  if (color !== null && !PLAYLIST_COLORS.includes(color)) return fail('Unknown color.');
  const { color: _, ...rest } = p;
  return { ok: true, playlist: { ...rest, ...(color && { color }), updatedAt: now } };
}

const MAX_REFERENCE_SETS = 20;
const MAX_LABEL = 80;

/** Entraînement de référence d'un exo du créneau, s'il y en a un. */
export function slotReference(slot: Pick<PlaylistSlot, 'references'>, exerciseId: string): SlotReference | null {
  return slot.references?.find((r) => r.exerciseId === exerciseId) ?? null;
}

/**
 * Renseigne les séries de référence (reps, poids) d'un exo du créneau, principal ou « OU ».
 * Les lignes vides sont ignorées ; aucune série = la référence est retirée.
 */
export function setReference(p: Playlist, slotId: string, exerciseId: string, sets: readonly SetEntry[], label: string | null, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercise not found in the playlist.');
  const slot = p.slots[i]!;
  if (!slot.exerciseIds.includes(exerciseId)) return fail('This exercise is not in this slot.');
  const kept = sets.filter((s) => s.weight !== null || s.reps !== null).map((s) => ({ ...s, tags: [...s.tags] }));
  if (kept.length > MAX_REFERENCE_SETS) return fail(`Too many reference sets (${MAX_REFERENCE_SETS} maximum).`);
  const name = label?.trim() || null;
  if (name !== null && name.length > MAX_LABEL) return fail(`Name too long (${MAX_LABEL} characters maximum).`);
  const others = (slot.references ?? []).filter((r) => r.exerciseId !== exerciseId);
  const references = kept.length === 0 ? others : [...others, { exerciseId, label: name, sets: kept }];
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, references }, now) };
}
