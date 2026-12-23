import { describe, expect, it } from 'vitest';
import { cleanData, importNotebooks } from '../../src/domain/import/cleanup';
import { importDocuments } from '../../src/domain/import/importer';
import { LIBRARY, RENAMED } from '../../src/domain/library';
import { slug } from '../../src/domain/names';
import { startSession } from '../../src/domain/session-builder';
import type { Playlist } from '../../src/domain/types';
import { allFixtures } from '../helpers/fixtures';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const result = importNotebooks(allFixtures());
const nameOf = new Map(result.exercises.map((e) => [e.id, e.name]));
const slots = (id: string) => result.playlists.find((p) => p.id === id)!.slots;
const names = (p: Playlist) => p.slots.map((s) => s.exerciseIds.map((i) => nameOf.get(i)).join(' OR '));

describe('carnets nettoyés : seulement des exos standards', () => {
  it('tous les exos importés viennent de la bibliothèque, aucun nom personnel', () => {
    expect(result.exercises.filter((e) => e.custom).map((e) => e.name)).toEqual([]);
    const lib = new Set(LIBRARY.map((e) => e.name));
    for (const e of result.exercises) expect(lib.has(e.name), e.name).toBe(true);
  });
  it('aucun nom de la bibliothèque n’est en français ni accentué', () => {
    for (const e of LIBRARY) {
      expect(e.name).toMatch(/^[A-Za-z][A-Za-z -]+$/);
      expect(e.name).not.toMatch(/poulie|barre\b|banc|prise|halt|inclined|declined|unilateral/i);
    }
  });
  it('PEKDO : 6 exercices, « Cbum method » devient la référence du développé incliné', () => {
    const p = result.playlists.find((x) => x.id === 'pl-gym-pekdo')!;
    expect(names(p)).toEqual(['Incline dumbbell press', 'Lat pulldown', 'Cable fly', 'Single arm cable row', 'Dips', 'Seated row']);
    const ref = p.slots[0]!.references![0]!;
    expect(ref).toMatchObject({ exerciseId: p.slots[0]!.exerciseIds[0], label: 'Cbum method' });
    expect(ref.sets.map((s) => [s.kind, s.reps, s.weight])).toEqual([['warmup', null, 32], ['work', 6, 38], ['work', 8, 34]]);
    const s = startSession({ playlist: p, exercises: result.exercises, history: [], date: '2026-12-23', id: 's', now: '2026-12-23T10:00:00.000Z' });
    expect(s.exercises).toHaveLength(6);
  });
  it('un exo n’apparaît qu’une fois par playlist (sinon elle ne peut pas être enregistrée)', () => {
    for (const p of result.playlists) {
      const ids = p.slots.flatMap((s) => s.exerciseIds);
      expect(new Set(ids).size, p.name).toBe(ids.length);
    }
  });
  it('les « OU » du carnet deviennent des références avec leurs séries', () => {
    const press = slots('pl-we-go-gym').find((s) => s.exerciseIds[0] === 'lib-inclined-bench-press')!;
    expect(press.references!.find((r) => r.exerciseId === 'lib-inclined-dumbbell-press')!.sets.map((s) => s.weight)).toEqual([32, 38, 32]);
  });
  it('« Smith » seul : squat dans les séances LEGS, shrug dans les trapèzes', () => {
    const legs = result.sessions.filter((s) => /LEGS/.test(s.title)).flatMap((s) => s.exercises.map((e) => e.exerciseId));
    expect(legs).toContain('lib-smith-squat');
    expect(slots('pl-we-go-gym').map((s) => s.exerciseIds[0])).toContain('lib-smith-shrug');
  });
  it('rien n’est perdu : toute série est dans un exo ou dans une note de sa séance', () => {
    const raw = importDocuments(allFixtures());
    const count = (r: typeof raw) => r.sessions.reduce((n, s) => n + s.exercises.reduce((m, e) => m + e.sets.length, 0), 0);
    expect(count(result)).toBeLessThan(count(raw));
    const notes = result.sessions.flatMap((s) => s.notes);
    expect(notes).toContain('Nyan: 45 kg · 50 kg · 50 kg');
    expect(notes.some((n) => n.startsWith('Chest repos: 60 kg · 10 × 80 kg · 7 × 80 kg'))).toBe(true);
  });
  it('est idempotent', () => {
    expect(cleanData(result)).toEqual({ exercises: result.exercises, playlists: result.playlists, sessions: result.sessions });
  });
  it('les identifiants des exos renommés n’ont pas changé (historique et sauvegardes intacts)', () => {
    for (const [now, old] of Object.entries(RENAMED)) expect(LIBRARY.find((e) => e.name === now)?.id).toBe(`lib-${slug(old)}`);
  });
});

describe('données déjà présentes sur le téléphone', () => {
  const lib = (id: string) => LIBRARY.find((e) => e.id === id)!;
  it('garde l’exo et les séries saisies dans l’appli, mais le retire de la playlist', () => {
    const d = cleanData({
      exercises: [mkExercise('ex-nyan', 'Nyan'), mkExercise('ex-a', 'My own exercise')],
      playlists: [mkPlaylist('pl-x', [['ex-nyan'], ['ex-a']])],
      sessions: [mkSession('s1', '2026-12-20', ['ex-nyan'])],
    });
    expect(d.exercises.map((e) => e.id)).toEqual(['ex-nyan', 'ex-a']);
    expect(d.playlists[0]!.slots.map((s) => s.exerciseIds)).toEqual([['ex-a']]);
    expect(d.sessions[0]!.exercises).toHaveLength(1);
  });
  it('réunit objectif, réglage et image d’un ancien nom dans l’exo standard', () => {
    const d = cleanData({
      exercises: [{ ...lib('lib-leg-press') }, mkExercise('ex-presse-oblique', 'Presse oblique', { goalKg: 100, defaultSetup: 'h2', imageId: 'im-1' })],
      playlists: [],
      sessions: [mkSession('s1', '2026-12-20', ['ex-presse-oblique'])],
    });
    expect(d.exercises).toHaveLength(1);
    expect(d.exercises[0]).toMatchObject({ id: 'lib-leg-press', goalKg: 100, defaultSetup: 'h2', imageId: 'im-1' });
    expect(d.exercises[0]!.aliases).toContain('Presse oblique');
    expect(d.sessions[0]!.exercises[0]!.exerciseId).toBe('lib-leg-press');
  });
  it('renomme un exo jamais touché, respecte un nom choisi par l’utilisateur', () => {
    const old = { ...lib('lib-prone-leg-curl'), name: 'Prone leg curl', aliases: ['Lying leg curl'] };
    const [a] = cleanData({ exercises: [old], playlists: [], sessions: [] }).exercises;
    expect(a!.name).toBe('Lying leg curl');
    expect(a!.aliases).toContain('Prone leg curl');
    const [b] = cleanData({ exercises: [{ ...old, name: 'Mon leg curl' }], playlists: [], sessions: [] }).exercises;
    expect(b!.name).toBe('Mon leg curl');
  });
  it('séance en cours : les lignes vides retirées ou en double partent, la position suit', () => {
    const s = mkSession('s1', '2026-12-20', ['lib-inclined-dumbbell-press', 'ex-cbum-method', 'lib-dips'], { position: 2 });
    s.exercises[1]!.sets = [];
    const d = cleanData({ exercises: [{ ...lib('lib-inclined-dumbbell-press') }, mkExercise('ex-cbum-method', 'Cbum method'), { ...lib('lib-dips') }], playlists: [], sessions: [s] });
    expect(d.sessions[0]!.exercises.map((e) => e.exerciseId)).toEqual(['lib-inclined-dumbbell-press', 'lib-dips']);
    expect(d.sessions[0]!.position).toBe(1);
  });
  it('ne remet pas une référence que l’utilisateur a effacée', () => {
    const p = result.playlists.find((x) => x.id === 'pl-gym-pekdo')!;
    const cleared = { ...p, slots: p.slots.map((s) => ({ ...s, references: [] })) };
    expect(cleanData({ exercises: result.exercises, playlists: [cleared], sessions: result.sessions }).playlists[0]!.slots[0]!.references).toEqual([]);
  });
  it('un poids hors de l’échelle rend l’exo réuni en poids libre', () => {
    const s = mkSession('s1', '2026-12-20', ['ex-lat-vertical-pull']);
    s.exercises[0]!.sets = [mkSet({ weight: 61 })];
    const d = cleanData({ exercises: [mkExercise('ex-lat-vertical-pull', 'Lat vertical pull')], playlists: [], sessions: [s] });
    expect(d.exercises.find((e) => e.id === 'lib-lat-pulldown')!.weightSteps).toBeNull();
  });
});
