import { describe, expect, it } from 'vitest';
import { parseBackup, createBackup } from '../../src/data/backup';
import { moveSlot, removeAlternative, setReference, slotReference } from '../../src/domain/playlist-editor';
import { startSession } from '../../src/domain/session-builder';
import type { Playlist } from '../../src/domain/types';
import { dropIndex } from '../../src/ui/lib/reorder';
import { mkExercise, mkPlaylist, mkSet } from '../helpers/factories';

const NOW = '2026-12-23T10:00:00.000Z';
const ok = (r: { ok: true; playlist: Playlist } | { ok: false; error: string }) => {
  if (!r.ok) throw new Error(r.error);
  return r.playlist;
};
const base = () => mkPlaylist('p', [['a', 'b'], ['c']]);

describe('séries de référence d’un « OR »', () => {
  it('se renseignent par exo, sans les lignes vides', () => {
    const p = ok(setReference(base(), 'sl-1', 'b', [mkSet({ reps: 10, weight: 50 }), mkSet({ reps: null, weight: null })], '  ', NOW));
    expect(slotReference(p.slots[0]!, 'b')).toMatchObject({ exerciseId: 'b', label: null, sets: [{ reps: 10, weight: 50 }] });
    expect(slotReference(p.slots[0]!, 'a')).toBeNull();
  });
  it('se remplacent, puis s’effacent quand il n’y a plus de série', () => {
    let p = ok(setReference(base(), 'sl-1', 'b', [mkSet()], 'Method', NOW));
    p = ok(setReference(p, 'sl-1', 'b', [mkSet({ weight: 60 })], 'Method', NOW));
    expect(p.slots[0]!.references).toHaveLength(1);
    expect(ok(setReference(p, 'sl-1', 'b', [], null, NOW)).slots[0]!.references).toEqual([]);
  });
  it('partent avec l’alternative, suivent le créneau déplacé', () => {
    const p = ok(setReference(base(), 'sl-1', 'b', [mkSet()], null, NOW));
    expect(ok(removeAlternative(p, 'sl-1', 'b', NOW)).slots[0]!.references).toEqual([]);
    expect(ok(moveSlot(p, 'sl-1', 1, NOW)).slots[1]!.references).toHaveLength(1);
  });
  it('refusent un exo hors du créneau, trop de séries ou un nom trop long', () => {
    expect(setReference(base(), 'sl-1', 'c', [mkSet()], null, NOW)).toMatchObject({ ok: false });
    expect(setReference(base(), 'sl-1', 'b', Array.from({ length: 21 }, () => mkSet()), null, NOW)).toMatchObject({ ok: false });
    expect(setReference(base(), 'sl-1', 'b', [mkSet()], 'x'.repeat(81), NOW)).toMatchObject({ ok: false });
  });
  it('n’entrent jamais dans la séance : un exo par créneau', () => {
    const p = ok(setReference(base(), 'sl-1', 'b', [mkSet()], null, NOW));
    const s = startSession({ playlist: p, exercises: ['a', 'b', 'c'].map((x) => mkExercise(x)), history: [], date: '2026-12-23', id: 's', now: NOW });
    expect(s.exercises.map((e) => [e.exerciseId, e.sets.length])).toEqual([['a', 0], ['c', 0]]);
    expect(s.exercises[0]!.options).toEqual(['b']);
  });
  it('passent dans la sauvegarde ; une référence étrangère au créneau est rejetée', () => {
    const p = ok(setReference(base(), 'sl-1', 'b', [mkSet()], 'Method', NOW));
    const backup = createBackup({ exercises: ['a', 'b', 'c'].map((x) => mkExercise(x)), playlists: [p], sessions: [] });
    expect(parseBackup(JSON.stringify(backup)).ok).toBe(true);
    const bad = JSON.parse(JSON.stringify(backup));
    bad.playlists[0].slots[0].references[0].exerciseId = 'c';
    expect(parseBackup(JSON.stringify(bad)).ok).toBe(false);
    const evil = JSON.parse(JSON.stringify(backup));
    evil.playlists[0].slots[0].references[0].html = '<b>';
    expect(parseBackup(JSON.stringify(evil)).ok).toBe(false);
  });
});

describe('réordonner : ligne d’arrivée', () => {
  const boxes = [{ top: 0, height: 60 }, { top: 60, height: 120 }, { top: 180, height: 60 }];
  it.each([[0, 0, 0], [0, 40, 0], [0, 100, 1], [0, 500, 2], [2, -60, 2], [2, -100, 1], [2, -500, 0], [1, 100, 2]])('ligne %i déplacée de %i px → %i', (from, dy, to) => {
    expect(dropIndex(boxes, from, dy)).toBe(to);
  });
});
