import { describe, it, expect } from 'vitest';
import {
  addAlternative,
  addSlot,
  defaultAlternative,
  makeDefaultAlternative,
  moveSlot,
  newPlaylist,
  PLAYLIST_COLORS,
  playlistMuscles,
  playlistOf,
  promoteAlternative,
  removeAlternative,
  removeSlot,
  renamePlaylist,
  setAlternative,
  setPlaylistColor,
  setPlaylistMuscles,
  toggleSlotSuperset,
} from '../../src/domain/playlist-editor';
import type { Playlist } from '../../src/domain/types';
import { mkExercise, mkPlaylist } from '../helpers/factories';

const NOW = '2026-03-03T10:00:00.000Z';

const exercises = ['a', 'b', 'c', 'd', 'e'].map((id) => mkExercise(id, id.toUpperCase()));
const T0 = '2026-03-01T10:00:00.000Z';
const T1 = '2026-03-02T10:00:00.000Z';
const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};
const base = (): Playlist => {
  let p = newPlaylist('pl', 'Back · Biceps', T0);
  p = ok(addSlot(p, exercises, 'a', {}, T0)).playlist;
  p = ok(addSlot(p, exercises, 'b', { alternativeId: 'c' }, T0)).playlist;
  return p;
};

describe('création et renommage', () => {
  it('une nouvelle playlist est vide, horodatée', () => {
    expect(newPlaylist('p', '  Push  ', T0)).toEqual({ id: 'p', name: 'Push', slots: [], muscles: null, createdAt: T0, updatedAt: T0 });
  });
  it('renomme (nom non vide, borné) et met à jour la date', () => {
    const p = ok(renamePlaylist(base(), ' Pull ', T1)).playlist;
    expect(p.name).toBe('Pull');
    expect(p.updatedAt).toBe(T1);
    expect(renamePlaylist(base(), '   ', T1)).toMatchObject({ ok: false });
    expect(renamePlaylist(base(), 'x'.repeat(121), T1)).toMatchObject({ ok: false });
  });
});

describe('créneaux', () => {
  it('addSlot ajoute un exo existant, avec ids de créneau uniques', () => {
    const p = base();
    expect(p.slots.map((s) => [s.id, s.exerciseIds])).toEqual([['sl-1', ['a']], ['sl-2', ['b', 'c']]]);
    const q = ok(removeSlot(p, 'sl-1', T1)).playlist;
    const r = ok(addSlot(q, exercises, 'd', {}, T1)).playlist;
    expect(new Set(r.slots.map((s) => s.id)).size).toBe(r.slots.length); // pas de collision après suppression
  });
  it('addSlot à une position, en superset', () => {
    const p = ok(addSlot(base(), exercises, 'd', { at: 1, supersetWithPrevious: true }, T1)).playlist;
    expect(p.slots.map((s) => s.exerciseIds[0])).toEqual(['a', 'd', 'b']);
    expect(p.slots[1]!.supersetWithPrevious).toBe(true);
    expect(ok(addSlot(base(), exercises, 'd', { at: 0, supersetWithPrevious: true }, T1)).playlist.slots[0]!.supersetWithPrevious).toBe(false);
  });
  it('refuse un exo inconnu, déjà présent (principal ou alternative) ou une position invalide', () => {
    expect(addSlot(base(), exercises, 'zzz', {}, T1)).toMatchObject({ ok: false });
    expect(addSlot(base(), exercises, 'a', {}, T1)).toMatchObject({ ok: false });
    expect(addSlot(base(), exercises, 'c', {}, T1)).toMatchObject({ ok: false }); // alternative du créneau 2
    expect(addSlot(base(), exercises, 'd', { at: 9 }, T1)).toMatchObject({ ok: false });
  });
  it('removeSlot / moveSlot / toggleSlotSuperset', () => {
    const p = base();
    expect(ok(removeSlot(p, 'sl-1', T1)).playlist.slots.map((s) => s.id)).toEqual(['sl-2']);
    expect(removeSlot(p, 'nope', T1)).toMatchObject({ ok: false });
    expect(ok(moveSlot(p, 'sl-2', 0, T1)).playlist.slots.map((s) => s.id)).toEqual(['sl-2', 'sl-1']);
    expect(moveSlot(p, 'sl-2', 5, T1)).toMatchObject({ ok: false });
    const s = ok(toggleSlotSuperset(p, 'sl-2', T1)).playlist;
    expect(s.slots[1]!.supersetWithPrevious).toBe(true);
    expect(toggleSlotSuperset(p, 'sl-1', T1)).toMatchObject({ ok: false }); // le premier ne peut pas
  });
  it('déplacer un créneau en tête efface son superset', () => {
    const p = ok(toggleSlotSuperset(base(), 'sl-2', T1)).playlist;
    expect(ok(moveSlot(p, 'sl-2', 0, T1)).playlist.slots[0]!.supersetWithPrevious).toBe(false);
  });
  it('supprimer le créneau précédent d’un superset ne laisse pas un premier créneau lié', () => {
    const p = ok(toggleSlotSuperset(base(), 'sl-2', T1)).playlist;
    expect(ok(removeSlot(p, 'sl-1', T1)).playlist.slots[0]!.supersetWithPrevious).toBe(false);
  });
});

describe('alternatives « OU » : un exo existant, choisi et modifiable', () => {
  it('l’alternative par défaut est la première après l’exo principal', () => {
    expect(defaultAlternative(base().slots[1]!)).toBe('c');
    expect(defaultAlternative(base().slots[0]!)).toBeNull();
  });
  it('setAlternative définit ou remplace l’alternative par défaut', () => {
    const p = ok(setAlternative(base(), exercises, 'sl-1', 'd', T1)).playlist;
    expect(p.slots[0]!.exerciseIds).toEqual(['a', 'd']);
    const q = ok(setAlternative(p, exercises, 'sl-1', 'e', T1)).playlist;
    expect(q.slots[0]!.exerciseIds).toEqual(['a', 'e']); // remplacée, pas empilée
    const r = ok(setAlternative(base(), exercises, 'sl-2', 'd', T1)).playlist;
    expect(r.slots[1]!.exerciseIds).toEqual(['b', 'd']);
  });
  it('setAlternative garde les alternatives suivantes', () => {
    let p = ok(addAlternative(base(), exercises, 'sl-2', 'd', T1)).playlist; // b, c, d
    p = ok(setAlternative(p, exercises, 'sl-2', 'e', T1)).playlist;
    expect(p.slots[1]!.exerciseIds).toEqual(['b', 'e', 'd']);
  });
  it('addAlternative ajoute à la suite ; removeAlternative retire', () => {
    let p = ok(addAlternative(base(), exercises, 'sl-1', 'd', T1)).playlist;
    p = ok(addAlternative(p, exercises, 'sl-1', 'e', T1)).playlist;
    expect(p.slots[0]!.exerciseIds).toEqual(['a', 'd', 'e']);
    p = ok(removeAlternative(p, 'sl-1', 'd', T1)).playlist;
    expect(p.slots[0]!.exerciseIds).toEqual(['a', 'e']);
    expect(removeAlternative(p, 'sl-1', 'a', T1)).toMatchObject({ ok: false }); // pas le principal
    expect(removeAlternative(p, 'sl-1', 'zzz', T1)).toMatchObject({ ok: false });
  });
  it('makeDefaultAlternative remonte une alternative en première position', () => {
    let p = ok(addAlternative(base(), exercises, 'sl-2', 'd', T1)).playlist; // b, c, d
    p = ok(makeDefaultAlternative(p, 'sl-2', 'd', T1)).playlist;
    expect(p.slots[1]!.exerciseIds).toEqual(['b', 'd', 'c']);
    expect(makeDefaultAlternative(p, 'sl-2', 'b', T1)).toMatchObject({ ok: false });
  });
  it('promoteAlternative échange l’exo principal et l’alternative choisie', () => {
    const p = ok(promoteAlternative(base(), 'sl-2', 'c', T1)).playlist;
    expect(p.slots[1]!.exerciseIds).toEqual(['c', 'b']);
  });
  it('refuse : exo inconnu, identique au principal, déjà dans la playlist, créneau inconnu', () => {
    expect(setAlternative(base(), exercises, 'sl-1', 'zzz', T1)).toMatchObject({ ok: false });
    expect(setAlternative(base(), exercises, 'sl-1', 'a', T1)).toMatchObject({ ok: false });
    expect(setAlternative(base(), exercises, 'sl-1', 'b', T1)).toMatchObject({ ok: false }); // principal d'un autre créneau
    expect(setAlternative(base(), exercises, 'nope', 'd', T1)).toMatchObject({ ok: false });
    expect(addAlternative(base(), exercises, 'sl-2', 'c', T1)).toMatchObject({ ok: false }); // doublon
  });
  it('immuable : la playlist d’origine n’est jamais modifiée', () => {
    const p = base();
    const frozen = JSON.stringify(p);
    ok(setAlternative(p, exercises, 'sl-1', 'd', T1));
    ok(removeSlot(p, 'sl-1', T1));
    ok(moveSlot(p, 'sl-2', 0, T1));
    expect(JSON.stringify(p)).toBe(frozen);
  });
});

describe('tags de muscles d’une playlist', () => {
  const exs = [
    mkExercise('bench', 'Bench', { muscle: 'chest' }),
    mkExercise('fly', 'Fly', { muscle: 'chest' }),
    mkExercise('row', 'Row', { muscle: 'lats' }),
    mkExercise('curl', 'Curl', { muscle: 'biceps' }),
    mkExercise('mystery', 'Mystery', { muscle: null }),
  ];
  const pl = (): Playlist => mkPlaylist('p', [['bench'], ['fly'], ['row', 'curl'], ['mystery']]);
  it('par défaut (null) : déduits des exos, du plus au moins présent ; alternatives et exos sans muscle ignorés', () => {
    expect(pl().muscles).toBeNull();
    expect(playlistMuscles(pl(), exs)).toEqual(['chest', 'lats']);
  });
  it('tags choisis : remplacent la déduction, dans l’ordre donné', () => {
    const r = setPlaylistMuscles(pl(), ['rear_delts', 'lats', 'front_delts'], NOW);
    expect(r).toMatchObject({ ok: true });
    if (!r.ok) return;
    expect(playlistMuscles(r.playlist, exs)).toEqual(['rear_delts', 'lats', 'front_delts']);
    expect(r.playlist.updatedAt).toBe(NOW);
    expect(pl().muscles).toBeNull(); // original intact
  });
  it('null = revenir à la déduction automatique ; [] = aucun tag', () => {
    const r = setPlaylistMuscles(pl(), ['lats'], NOW);
    if (!r.ok) throw new Error('x');
    const back = setPlaylistMuscles(r.playlist, null, NOW);
    expect(back).toMatchObject({ ok: true, playlist: { muscles: null } });
    const none = setPlaylistMuscles(pl(), [], NOW);
    expect(none.ok && playlistMuscles(none.playlist, exs)).toEqual([]);
  });
  it('les trois deltoïdes sont des muscles à part entière', () => {
    expect(setPlaylistMuscles(pl(), ['front_delts', 'side_delts', 'rear_delts'], NOW)).toMatchObject({ ok: true });
  });
  it('refuse un muscle inconnu ou en double', () => {
    expect(setPlaylistMuscles(pl(), ['nope' as never], NOW)).toMatchObject({ ok: false });
    expect(setPlaylistMuscles(pl(), ['lats', 'lats'], NOW)).toMatchObject({ ok: false });
  });
});

describe('couleur d’une playlist', () => {
  const p = mkPlaylist('pl-pekdo', [['a']]);
  it('se choisit, se change et s’enlève sans toucher au reste ni à l’original', () => {
    const blue = setPlaylistColor(p, 'blue', 'T1');
    expect(blue).toEqual({ ok: true, playlist: { ...p, color: 'blue', updatedAt: 'T1' } });
    if (!blue.ok) return;
    expect(setPlaylistColor(blue.playlist, 'pink', 'T2')).toMatchObject({ playlist: { color: 'pink' } });
    const none = setPlaylistColor(blue.playlist, null, 'T3');
    expect(none.ok && 'color' in none.playlist).toBe(false);
    expect('color' in p).toBe(false);
  });
  it('refuse une couleur inconnue', () => {
    expect(setPlaylistColor(p, 'red' as never, 'T')).toEqual({ ok: false, error: 'Unknown color.' });
  });
  it('sept couleurs différentes, une par playlist des carnets ; une nouvelle playlist peut naître avec la sienne', () => {
    expect(new Set(PLAYLIST_COLORS).size).toBe(7);
    expect(newPlaylist('x', 'Legs', 'T', 'green').color).toBe('green');
    expect('color' in newPlaylist('x', 'Legs', 'T')).toBe(false);
  });
  it('une séance retrouve sa playlist : par son identifiant, ou par son carnet pour l’historique importé', () => {
    const all = [p, mkPlaylist('pl-arms', [['a']])];
    expect(playlistOf({ id: 's1', playlistId: 'pl-arms', source: 'app' }, all)?.id).toBe('pl-arms');
    expect(playlistOf({ id: 'se-pekdo-3', playlistId: null, source: 'import' }, all)?.id).toBe('pl-pekdo');
    expect(playlistOf({ id: 'se-pekdo-3', playlistId: null, source: 'app' }, all)).toBeUndefined();
    expect(playlistOf({ id: 's2', playlistId: 'supprimee', source: 'app' }, all)).toBeUndefined();
  });
});
