/**
 * Édition d'une playlist (le gabarit d'une séance) : créneaux, superset et
 * alternatives « OU ». Une alternative est TOUJOURS un exercice existant du dictionnaire ;
 * la première (après l'exo principal) est le choix de remplacement par défaut, modifiable.
 * Fonctions pures et immuables.
 */
import { ALL_MUSCLES } from './stats';
import type { Exercise, Muscle, Playlist, PlaylistSlot } from './types';

export type EditResult = { ok: true; playlist: Playlist } | { ok: false; error: string };

const MAX_NAME = 120;
const MAX_SLOTS = 60;
const MAX_ALTERNATIVES = 5;

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });

function cleanName(name: string): { ok: true; name: string } | { ok: false; error: string } {
  const n = name.trim();
  if (n.length === 0) return fail('Donne un nom à la playlist.');
  if (n.length > MAX_NAME) return fail(`Nom trop long (${MAX_NAME} caractères maximum).`);
  return { ok: true, name: n };
}

export function newPlaylist(id: string, name: string, now: string): Playlist {
  return { id, name: name.trim(), slots: [], muscles: null, createdAt: now, updatedAt: now };
}

export function renamePlaylist(p: Playlist, name: string, now: string): EditResult {
  const n = cleanName(name);
  if (!n.ok) return n;
  return { ok: true, playlist: { ...p, name: n.name, updatedAt: now } };
}

/** Un créneau est « lié au précédent » seulement s'il a un précédent. */
const normalize = (slots: PlaylistSlot[]): PlaylistSlot[] =>
  slots.map((s, i) => (i === 0 && s.supersetWithPrevious ? { ...s, supersetWithPrevious: false } : s));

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
  if (!exercises.some((e) => e.id === exerciseId)) return 'Choisis un exercice existant du dictionnaire.';
  if (used(p).has(exerciseId)) return 'Cet exercice est déjà dans la playlist.';
  return null;
}

export interface AddSlotOptions {
  at?: number;
  supersetWithPrevious?: boolean;
  /** Exo existant proposé par défaut comme « OU ». */
  alternativeId?: string;
}

export function addSlot(p: Playlist, exercises: readonly Exercise[], exerciseId: string, opts: AddSlotOptions, now: string): EditResult {
  if (p.slots.length >= MAX_SLOTS) return fail('Trop d’exercices dans cette playlist.');
  const bad = check(p, exercises, exerciseId);
  if (bad) return fail(bad);
  const ids = [exerciseId];
  if (opts.alternativeId !== undefined) {
    if (opts.alternativeId === exerciseId) return fail('L’alternative doit être un autre exercice.');
    const badAlt = check(p, exercises, opts.alternativeId);
    if (badAlt) return fail(badAlt);
    ids.push(opts.alternativeId);
  }
  const at = opts.at ?? p.slots.length;
  if (!Number.isInteger(at) || at < 0 || at > p.slots.length) return fail('Position invalide.');
  const slot: PlaylistSlot = { id: nextSlotId(p), exerciseIds: ids, supersetWithPrevious: !!opts.supersetWithPrevious };
  return { ok: true, playlist: withSlots(p, [...p.slots.slice(0, at), slot, ...p.slots.slice(at)], now) };
}

const find = (p: Playlist, slotId: string): number => p.slots.findIndex((s) => s.id === slotId);
const replaceSlot = (p: Playlist, i: number, slot: PlaylistSlot, now: string): Playlist =>
  withSlots(p, p.slots.map((s, k) => (k === i ? slot : s)), now);

export function removeSlot(p: Playlist, slotId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  return { ok: true, playlist: withSlots(p, p.slots.filter((_, k) => k !== i), now) };
}

export function moveSlot(p: Playlist, slotId: string, to: number, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  if (!Number.isInteger(to) || to < 0 || to >= p.slots.length) return fail('Position invalide.');
  const slots = [...p.slots];
  const [item] = slots.splice(i, 1);
  slots.splice(to, 0, item!);
  return { ok: true, playlist: withSlots(p, slots, now) };
}

export function toggleSlotSuperset(p: Playlist, slotId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  if (i === 0) return fail('Le premier exercice ne peut pas être en superset avec le précédent.');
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
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  const slot = p.slots[i]!;
  if (exerciseId === slot.exerciseIds[0]) return fail('L’alternative doit être un autre exercice.');
  // le remplacement par lui-même (même alternative déjà par défaut) ne compte pas comme doublon
  const without: Playlist = { ...p, slots: p.slots.map((s, k) => (k === i ? { ...s, exerciseIds: [s.exerciseIds[0]!, ...s.exerciseIds.slice(2)] } : s)) };
  const bad = check(without, exercises, exerciseId);
  if (bad) return fail(bad);
  const [main, , ...rest] = slot.exerciseIds;
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [main!, exerciseId, ...rest] }, now) };
}

export function addAlternative(p: Playlist, exercises: readonly Exercise[], slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  const slot = p.slots[i]!;
  if (slot.exerciseIds.length - 1 >= MAX_ALTERNATIVES) return fail('Trop d’alternatives pour cet exercice.');
  const bad = check(p, exercises, exerciseId);
  if (bad) return fail(bad);
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [...slot.exerciseIds, exerciseId] }, now) };
}

export function removeAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  const slot = p.slots[i]!;
  if (exerciseId === slot.exerciseIds[0]) return fail('On ne retire pas l’exercice principal ici.');
  if (!slot.exerciseIds.includes(exerciseId)) return fail('Cette alternative n’existe pas.');
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: slot.exerciseIds.filter((id) => id !== exerciseId) }, now) };
}

/** Remonte une alternative existante en première position (choix par défaut). */
export function makeDefaultAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  const slot = p.slots[i]!;
  const [main, ...alts] = slot.exerciseIds;
  if (!alts.includes(exerciseId)) return fail('Cette alternative n’existe pas.');
  return { ok: true, playlist: replaceSlot(p, i, { ...slot, exerciseIds: [main!, exerciseId, ...alts.filter((id) => id !== exerciseId)] }, now) };
}

/** Échange l'exo principal du créneau avec l'alternative choisie. */
export function promoteAlternative(p: Playlist, slotId: string, exerciseId: string, now: string): EditResult {
  const i = find(p, slotId);
  if (i < 0) return fail('Exercice introuvable dans la playlist.');
  const slot = p.slots[i]!;
  const [main, ...alts] = slot.exerciseIds;
  if (!alts.includes(exerciseId)) return fail('Cette alternative n’existe pas.');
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
