import { describe, it, expect } from 'vitest';
import {
  addDropSet,
  addTypedSet,
  defaultReplacement,
  proposeSet,
  swapToDefault,
  addExercise,
  addNote,
  addSet,
  carryOverNotes,
  finishSession,
  moveExercise,
  removeExercise,
  removeSet,
  sessionDurationMin,
  setExerciseNextTime,
  setSessionNextTime,
  startSession,
  swapExercise,
  toggleSuperset,
  updateSet,
} from '../../src/domain/session-builder';
import type { Session } from '../../src/domain/types';
import { mkExercise, mkPlaylist, mkSession, mkSet } from '../helpers/factories';

const exercises = [
  mkExercise('a', 'A', { defaultSetup: 'h2' }),
  mkExercise('b', 'B'),
  mkExercise('c', 'C'),
  mkExercise('d', 'D'),
  mkExercise('e', 'E'),
  mkExercise('f', 'F'),
];
const playlist = mkPlaylist('pl', [['a'], ['b', 'c'], ['d']], 'Back · Biceps');
playlist.slots[2]!.supersetWithPrevious = true;
const NOW = '2026-03-18T10:00:00.000Z';

const start = (o: Partial<Parameters<typeof startSession>[0]> = {}): Session =>
  startSession({ playlist, exercises, history: [], date: '2026-03-18', id: 'se-1', now: NOW, ...o });

const ok = <T extends { ok: boolean }>(r: T): Extract<T, { ok: true }> => {
  if (!r.ok) throw new Error(JSON.stringify(r));
  return r as Extract<T, { ok: true }>;
};

describe('startSession — la playlist est un gabarit, la séance en est une copie', () => {
  it('crée un exo par créneau, avec le choix principal et les alternatives en options', () => {
    const s = start();
    expect(s).toMatchObject({
      id: 'se-1', title: 'Back · Biceps', date: '2026-03-18', playlistId: 'pl', source: 'app',
      startedAt: NOW, endedAt: null, notes: [], nextTime: null,
    });
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b', 'd']);
    expect(s.exercises[1]).toMatchObject({ slotId: 'sl-2', options: ['c'], sets: [] });
    expect(s.exercises[2]!.supersetWithPrevious).toBe(true);
  });

  it('peut démarrer directement sur une alternative', () => {
    const s = start({ choices: { 'sl-2': 'c' } });
    expect(s.exercises[1]).toMatchObject({ exerciseId: 'c', options: ['b'] });
  });

  it('ignore un choix qui n’appartient pas au créneau', () => {
    const s = start({ choices: { 'sl-2': 'zzz' } });
    expect(s.exercises[1]!.exerciseId).toBe('b');
  });

  it('reprend le dernier réglage utilisé, sinon le réglage par défaut de l’exo', () => {
    const old = mkSession('old', '2026-03-10', ['a']);
    old.exercises[0]!.setup = 'h6';
    const s = start({ history: [old] });
    expect(s.exercises[0]!.setup).toBe('h6');
    expect(start().exercises[0]!.setup).toBe('h2'); // défaut de l'exo
    expect(start().exercises[1]!.setup).toBeNull();
  });

  it('ne modifie ni la playlist ni l’historique', () => {
    const before = JSON.stringify(playlist);
    const s = start();
    ok(addExercise(s, 'e'));
    ok(removeExercise(s, 0));
    ok(swapExercise(s, 1, 'c'));
    expect(JSON.stringify(playlist)).toBe(before);
  });

  it('ignore un exo de la playlist qui n’existe plus dans le dictionnaire', () => {
    const p = mkPlaylist('pl2', [['a'], ['gone']]);
    const s = startSession({ playlist: p, exercises, history: [], date: '2026-03-18', id: 's', now: NOW });
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['a']);
  });
});

describe('modulable : OU, ajout, suppression, ordre, superset', () => {
  it('swapExercise bascule sur une alternative tant qu’aucune série n’est faite', () => {
    const s = ok(swapExercise(start(), 1, 'c')).session;
    expect(s.exercises[1]).toMatchObject({ exerciseId: 'c', options: ['b'] });
    const back = ok(swapExercise(s, 1, 'b')).session;
    expect(back.exercises[1]).toMatchObject({ exerciseId: 'b', options: ['c'] });
  });

  it('swapExercise refuse un exo hors du créneau ou après des séries', () => {
    expect(swapExercise(start(), 1, 'd')).toMatchObject({ ok: false });
    const withSet = ok(addSet(start(), 1, { weight: 50, reps: 10 })).session;
    expect(swapExercise(withSet, 1, 'c')).toMatchObject({ ok: false, error: expect.stringMatching(/série/i) });
  });

  it('addExercise ajoute un exo hors playlist (à la fin ou à une position)', () => {
    const s = ok(addExercise(start(), 'e')).session;
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b', 'd', 'e']);
    expect(s.exercises[3]).toMatchObject({ slotId: null, options: [], sets: [] });
    const at = ok(addExercise(start(), 'e', { at: 1 })).session;
    expect(at.exercises.map((e) => e.exerciseId)).toEqual(['a', 'e', 'b', 'd']);
  });

  it('addExercise : refuse un doublon, un exo déjà proposé en alternative, une position ou un id invalides', () => {
    expect(addExercise(start(), 'a')).toMatchObject({ ok: false });
    expect(addExercise(start(), 'c')).toMatchObject({ ok: false }); // alternative du créneau 2
    expect(addExercise(start(), 'e', { at: 9 })).toMatchObject({ ok: false });
    expect(addExercise(start(), '')).toMatchObject({ ok: false });
  });

  it('addExercise accepte un exo du dictionnaire passé en option (setup, superset)', () => {
    const s = ok(
      addExercise(start(), 'e', { setup: 'h4', supersetWithPrevious: true }),
    ).session;
    expect(s.exercises[3]).toMatchObject({ setup: 'h4', supersetWithPrevious: true });
  });

  it('removeExercise retire l’exo (et ses séries)', () => {
    const s = ok(removeExercise(start(), 0)).session;
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['b', 'd']);
    expect(removeExercise(start(), 9)).toMatchObject({ ok: false });
  });

  it('moveExercise réordonne', () => {
    const s = ok(moveExercise(start(), 0, 2)).session;
    expect(s.exercises.map((e) => e.exerciseId)).toEqual(['b', 'd', 'a']);
    expect(moveExercise(start(), 0, 5)).toMatchObject({ ok: false });
  });

  it('toggleSuperset lie un exo au précédent (impossible pour le premier)', () => {
    const s = ok(toggleSuperset(start(), 1)).session;
    expect(s.exercises[1]!.supersetWithPrevious).toBe(true);
    expect(ok(toggleSuperset(s, 1)).session.exercises[1]!.supersetWithPrevious).toBe(false);
    expect(toggleSuperset(start(), 0)).toMatchObject({ ok: false });
  });

  it('ne modifie jamais la séance reçue (immuable)', () => {
    const s = start();
    const frozen = JSON.stringify(s);
    ok(addSet(s, 0, { weight: 40, reps: 12 }));
    ok(addExercise(s, 'e'));
    expect(JSON.stringify(s)).toBe(frozen);
  });
});

describe('séries : ajout, modification, suppression, dégressive', () => {
  it('addSet ajoute une série de travail ou de warm-up', () => {
    let s = ok(addSet(start(), 0, { kind: 'warmup', weight: 20, reps: 15 })).session;
    s = ok(addSet(s, 0, { weight: 45, reps: 12, plus: 1, tags: ['slow'] })).session;
    expect(s.exercises[0]!.sets).toEqual([
      mkSet({ kind: 'warmup', weight: 20, reps: 15 }),
      mkSet({ weight: 45, reps: 12, plus: 1, tags: ['slow'] }),
    ]);
  });

  it('addSet valide les valeurs', () => {
    for (const bad of [
      { weight: -1, reps: 10 },
      { weight: 1001, reps: 10 },
      { weight: 50, reps: 1.5 },
      { weight: 50, reps: -2 },
      { weight: 50, reps: 10, plus: 11 },
      { weight: Number.NaN, reps: 10 },
    ]) {
      expect(addSet(start(), 0, bad)).toMatchObject({ ok: false });
    }
    expect(addSet(start(), 7, { weight: 5, reps: 5 })).toMatchObject({ ok: false });
  });

  it('addDropSet enchaîne une dégressive après la dernière série de travail', () => {
    let s = ok(addSet(start(), 0, { weight: 45, reps: 12 })).session;
    s = ok(addDropSet(s, 0, { weight: 35, reps: 8 })).session;
    s = ok(addDropSet(s, 0, { weight: 25, reps: 6 })).session;
    expect(s.exercises[0]!.sets.map((x) => [x.weight, x.reps, x.drop])).toEqual([
      [45, 12, false],
      [35, 8, true],
      [25, 6, true],
    ]);
  });

  it('addDropSet refuse sans série de travail avant (warm-up seul ou rien)', () => {
    expect(addDropSet(start(), 0, { weight: 30, reps: 8 })).toMatchObject({ ok: false });
    const w = ok(addSet(start(), 0, { kind: 'warmup', weight: 20, reps: 15 })).session;
    expect(addDropSet(w, 0, { weight: 15, reps: 8 })).toMatchObject({ ok: false });
  });

  it('updateSet modifie une série ; removeSet la supprime', () => {
    let s = ok(addSet(start(), 0, { weight: 45, reps: 12 })).session;
    s = ok(updateSet(s, 0, 0, { reps: 11, tags: ['max'] })).session;
    expect(s.exercises[0]!.sets[0]).toMatchObject({ reps: 11, tags: ['max'], weight: 45 });
    expect(updateSet(s, 0, 0, { weight: -5 })).toMatchObject({ ok: false });
    expect(updateSet(s, 0, 3, { reps: 5 })).toMatchObject({ ok: false });
    s = ok(removeSet(s, 0, 0)).session;
    expect(s.exercises[0]!.sets).toEqual([]);
    expect(removeSet(s, 0, 0)).toMatchObject({ ok: false });
  });
});

describe('notes', () => {
  it('note de séance, note à revoir (séance et exo)', () => {
    let s = ok(addNote(start(), '  Épaule gauche un peu raide  ')).session;
    expect(s.notes).toEqual(['Épaule gauche un peu raide']);
    s = ok(setSessionNextTime(s, 'Commencer par le dos')).session;
    s = ok(setExerciseNextTime(s, 1, 'Monter à 47,3')).session;
    expect(s.nextTime).toBe('Commencer par le dos');
    expect(s.exercises[1]!.nextTime).toBe('Monter à 47,3');
    s = ok(setSessionNextTime(s, '   ')).session; // vide = effacer
    expect(s.nextTime).toBeNull();
  });

  it('refuse une note trop longue ou vide', () => {
    expect(addNote(start(), 'x'.repeat(501))).toMatchObject({ ok: false });
    expect(addNote(start(), '   ')).toMatchObject({ ok: false });
    expect(setExerciseNextTime(start(), 9, 'a')).toMatchObject({ ok: false });
  });

  it('carryOverNotes : reprend les notes de la dernière séance de la playlist et du dernier passage de chaque exo', () => {
    const s1 = mkSession('s1', '2026-03-01', ['a', 'b'], { playlistId: 'pl', nextTime: 'Ancienne note' });
    s1.exercises[0]!.nextTime = 'A: ancien';
    const s2 = mkSession('s2', '2026-03-10', ['a'], { playlistId: 'pl', nextTime: 'Commencer par le dos' });
    s2.exercises[0]!.nextTime = 'A: monter à 47,3';
    const other = mkSession('s3', '2026-03-12', ['b'], { playlistId: 'autre' });
    other.exercises[0]!.nextTime = 'B: vu ailleurs';
    const n = carryOverNotes([s1, s2, other], 'pl', ['a', 'b', 'c']);
    expect(n.session).toBe('Commencer par le dos');
    expect(n.exercises).toEqual({ a: 'A: monter à 47,3', b: 'B: vu ailleurs' });
  });
});

describe('finishSession', () => {
  it('fixe la fin, retire les exos sans série et calcule la durée', () => {
    let s = ok(addSet(start(), 0, { weight: 45, reps: 12 })).session;
    s = ok(addSet(s, 1, { weight: 30, reps: 10 })).session;
    const done = ok(finishSession(s, '2026-03-18T10:47:30.000Z')).session;
    expect(done.endedAt).toBe('2026-03-18T10:47:30.000Z');
    expect(done.exercises.map((e) => e.exerciseId)).toEqual(['a', 'b']);
    expect(sessionDurationMin(done)).toBe(48);
  });

  it('refuse de terminer une séance sans aucune série', () => {
    expect(finishSession(start(), NOW)).toMatchObject({ ok: false, error: expect.stringMatching(/série/i) });
  });

  it('refuse une fin antérieure au début', () => {
    const s = ok(addSet(start(), 0, { weight: 45, reps: 12 })).session;
    expect(finishSession(s, '2026-03-18T09:00:00.000Z')).toMatchObject({ ok: false });
  });

  it('durée inconnue pour une séance importée ou en cours', () => {
    expect(sessionDurationMin(mkSession('x', '2026-01-01', ['a']))).toBeNull();
    expect(sessionDurationMin(start())).toBeNull();
  });
});

describe('proposeSet — une série pré-remplie selon le type choisi', () => {
  const sets = [mkSet({ kind: 'warmup', weight: 20, reps: 15 }), mkSet({ weight: 45, plus: 1, reps: 12 })];
  it('série de travail : reprend la dernière (poids, poids poulie, reps)', () => {
    expect(proposeSet(sets, 'work', 2.3)).toMatchObject({ kind: 'work', weight: 45, plus: 1, reps: 12 });
  });
  it('série de travail après une dégressive : on repart de la dernière vraie série, pas de la dégressive', () => {
    const withDrop = [mkSet({ weight: 45, plus: 1, reps: 11 }), mkSet({ weight: 35, reps: 8, drop: true })];
    expect(proposeSet(withDrop, 'work', 2.3)).toMatchObject({ weight: 45, plus: 1, reps: 11 });
    // la dégressive suivante part, elle, de la toute dernière série
    expect(proposeSet(withDrop, 'drop', 2.3)).toMatchObject({ weight: 25, reps: 8 });
  });
  it('warm-up : charge progressive à partir de la charge de travail, arrondie à 2,5 kg', () => {
    expect(proposeSet([mkSet({ weight: 45, plus: 1, reps: 12 })], 'warmup', 2.3)).toMatchObject({ kind: 'warmup', weight: 22.5, plus: 0, reps: 12 });
    // 2e warm-up : plus lourd que le 1er
    expect(proposeSet([mkSet({ kind: 'warmup', weight: 22.5, reps: 12 }), mkSet({ weight: 45, plus: 1, reps: 12 })], 'warmup', 2.3)).toMatchObject({ weight: 32.5 });
  });
  it('dégressive : environ 75 % de la dernière série, sans poids poulie, enchaînée', () => {
    expect(proposeSet(sets, 'drop', 2.3)).toMatchObject({ kind: 'work', weight: 32.5, plus: 0, reps: 12 });
  });
  it('sans aucune série : on ne devine rien (charge vide), sauf reps usuelles ; pas de dégressive possible', () => {
    expect(proposeSet([], 'work', 2.3)).toMatchObject({ kind: 'work', weight: null, reps: 12 });
    expect(proposeSet([], 'warmup', 2.3)).toMatchObject({ kind: 'warmup', weight: null, reps: 15 });
    expect(proposeSet([], 'drop', 2.3)).toBeNull();
  });
  it('ne renvoie jamais de valeurs hors bornes', () => {
    const big = [mkSet({ weight: 999, plus: 10, reps: 12 })];
    const p = proposeSet(big, 'work', 20);
    expect(p?.weight).toBeLessThanOrEqual(1000);
  });
});

describe('addTypedSet — ajouter une série : chauffe, dégressive ou autre', () => {
  const withSets = (): Session => {
    let s = start();
    s = ok(addSet(s, 0, { kind: 'warmup', weight: 20, reps: 15 })).session;
    s = ok(addSet(s, 0, { weight: 45, plus: 1, reps: 12 })).session;
    return s;
  };
  it('chauffe : proposée, insérée avant les séries de travail', () => {
    const s = ok(addTypedSet(withSets(), 0, 'warmup', 2.3)).session;
    expect(s.exercises[0]!.sets.map((x) => [x.kind, x.weight])).toEqual([['warmup', 20], ['warmup', 32.5], ['work', 45]]);
  });
  it('dégressive : ajoutée à la fin, marquée drop', () => {
    const s = ok(addTypedSet(withSets(), 0, 'drop', 2.3)).session;
    const last = s.exercises[0]!.sets.at(-1)!;
    expect(last).toMatchObject({ kind: 'work', drop: true, weight: 32.5, reps: 12 });
  });
  it('série de travail : ajoutée à la fin avec les valeurs de la précédente', () => {
    const s = ok(addTypedSet(withSets(), 0, 'work', 2.3)).session;
    expect(s.exercises[0]!.sets.at(-1)).toMatchObject({ kind: 'work', drop: false, weight: 45, plus: 1, reps: 12 });
  });
  it('les valeurs saisies priment sur la proposition', () => {
    const s = ok(addTypedSet(withSets(), 0, 'drop', 2.3, { weight: 30, reps: 8 })).session;
    expect(s.exercises[0]!.sets.at(-1)).toMatchObject({ weight: 30, reps: 8, drop: true });
  });
  it('refuse une dégressive sans série de travail, ou un exo inconnu', () => {
    expect(addTypedSet(start(), 0, 'drop', 2.3)).toMatchObject({ ok: false });
    expect(addTypedSet(start(), 9, 'work', 2.3)).toMatchObject({ ok: false });
  });
  it('les séries existantes restent modifiables et supprimables après ajout', () => {
    let s = ok(addTypedSet(withSets(), 0, 'warmup', 2.3)).session;
    s = ok(updateSet(s, 0, 1, { weight: 35 })).session;
    s = ok(removeSet(s, 0, 0)).session;
    expect(s.exercises[0]!.sets.map((x) => x.weight)).toEqual([35, 45]);
  });
});

describe('OU : le remplacement par défaut', () => {
  it('defaultReplacement = première alternative du créneau ; swapToDefault bascule dessus', () => {
    const s = start();
    expect(defaultReplacement(s.exercises[1]!)).toBe('c');
    expect(defaultReplacement(s.exercises[0]!)).toBeNull();
    const sw = ok(swapToDefault(s, 1)).session;
    expect(sw.exercises[1]).toMatchObject({ exerciseId: 'c', options: ['b'] });
    // après bascule, le « défaut » devient l'exo d'origine : on peut revenir en arrière
    expect(ok(swapToDefault(sw, 1)).session.exercises[1]!.exerciseId).toBe('b');
  });
  it('swapToDefault refuse s’il n’y a pas d’alternative', () => {
    expect(swapToDefault(start(), 0)).toMatchObject({ ok: false, error: expect.stringMatching(/alternative/i) });
  });
});
