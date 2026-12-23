import { describe, it, expect } from 'vitest';
import { importDocuments } from '../../src/domain/import/importer';
import { DUMBBELL_STEPS, STACK_STEPS } from '../../src/domain/weights';

const docs = (...d: [string, string][]) => d.map(([name, text]) => ({ name, text }));

describe('importDocuments — dictionnaire', () => {
  it('fusionne les exos identiques (casse, accents, espaces insécables)', () => {
    const r = importDocuments(
      docs(
        ['a', 'GYM // A\nCurl incliné (h6) : x14 | 10 x14\nTruc bizarre : x10'],
        ['b', 'GYM // B\nCURL\u00a0INCLINE : 1x 16\nTruc bizarre : x12'],
      ),
    );
    expect(r.exercises.filter((e) => e.libraryId === 'lib-incline-dumbbell-curl')).toHaveLength(1);
    expect(r.exercises.filter((e) => /truc bizarre/i.test(e.name))).toHaveLength(1);
  });

  it('nomme un exo de bibliothèque en anglais et garde le nom écrit par l’utilisateur en alias', () => {
    const r = importDocuments(docs(['a', 'T\nCurl incliné (h6) : x14 | 10 x14']));
    const e = r.exercises[0]!;
    expect(e.name).toBe('Incline dumbbell curl');
    expect(e.libraryId).toBe('lib-incline-dumbbell-curl');
    expect(e.aliases).toContain('Curl incliné');
    expect(e.aliases).not.toContain('Incline dumbbell curl');
    expect(e.muscle).toBe('biceps');
  });

  it('garde tel quel le nom d’un exo qui n’est pas dans la bibliothèque', () => {
    const r = importDocuments(docs(['a', 'T\nCurl pupitre de dos : x14']));
    expect(r.exercises[0]!.name).toBe('Curl pupitre de dos');
    expect(r.exercises[0]!.custom).toBe(true);
  });

  it('rassemble deux graphies d’un même exo de bibliothèque en un seul exo', () => {
    const r = importDocuments(docs(['a', 'T\nSeated lateral raises : x10\nLateral raise banc : x12']));
    expect(r.exercises).toHaveLength(1);
    expect(r.exercises[0]!.name).toBe('Seated lateral raise');
    expect(r.exercises[0]!.aliases).toEqual(expect.arrayContaining(['Seated lateral raises', 'Lateral raise banc']));
  });

  it('relie un exo connu à la bibliothèque (muscle/matériel)', () => {
    const r = importDocuments(docs(['a', 'T\nLeg extension : 2x 59 (10)']));
    const e = r.exercises.find((x) => x.libraryId === 'lib-leg-extension');
    expect(e).toBeDefined();
    expect(e?.muscle).toBe('quads');
    expect(e?.custom).toBe(false);
  });

  it('crée un exo perso déterministe pour un nom inconnu', () => {
    const r = importDocuments(docs(['a', 'T\nTruc bizarre : x10']));
    const e = r.exercises.find((x) => x.name === 'Truc bizarre');
    expect(e).toMatchObject({ id: 'ex-truc-bizarre', custom: true, libraryId: null, muscle: null });
  });

  it('mémorise le dernier réglage machine et le poids du corps', () => {
    const r = importDocuments(
      docs(['a', 'T\nCable fly (h7) : x18 | 10 x27\nDips pdc : x12 | x7'], ['b', 'T\nCable fly (h9) : x18 | 10 x27']),
    );
    expect(r.exercises.find((e) => e.name === 'Cable fly')?.defaultSetup).toBe('h9');
    expect(r.exercises.find((e) => e.libraryId === 'lib-dips')?.bodyweight).toBe(true);
  });

  it('le « + » du carnet n\'est plus un poids : il reste dans la note de la série', () => {
    const r = importDocuments(docs(['a', 'T\nTruc : x25+']));
    const set = r.sessions[0]!.exercises[0]!.sets[0]!;
    expect(set).toMatchObject({ weight: 25, note: '+' });
    expect(set).not.toHaveProperty('plus');
    expect(r.exercises.find((e) => e.name === 'Truc')).not.toHaveProperty('plusKg');
  });

  it('propose une fusion pour les quasi-doublons sans les fusionner', () => {
    const r = importDocuments(docs(['a', 'T\nPoulie unilatérale : 1x 9\nPoulie unilatéral : 1x 9']));
    const pairs = r.mergeSuggestions.map((m) => [m.a, m.b].sort().join(' | '));
    expect(pairs).toEqual(['Poulie unilatéral | Single arm cable pushdown']);
    expect(r.exercises).toHaveLength(2);
  });

  it('« Hip addiction » (faute connue) est fusionné d’office dans « Hip adduction »', () => {
    const r = importDocuments(docs(['a', 'T\nHip adduction : 1x 40\nHip addiction : 1x 45']));
    const hip = r.exercises.filter((e) => e.libraryId === 'lib-hip-adduction');
    expect(hip).toHaveLength(1);
    expect(hip[0]!.name).toBe('Hip adduction');
    expect(hip[0]!.aliases).toContain('Hip addiction');
    expect(r.mergeSuggestions).toEqual([]);
    expect(r.sessions[0]!.exercises.map((e) => e.exerciseId)).toEqual(['lib-hip-adduction', 'lib-hip-adduction']);
  });
});

describe('importDocuments — bruit des suggestions', () => {
  it('ne propose pas de fusionner adduction et abduction (machines différentes)', () => {
    const r = importDocuments(docs(['a', 'T\nHip Adduction : 1x 40\nHip Abduction : 1x 45']));
    expect(r.mergeSuggestions).toEqual([]);
    expect(r.exercises).toHaveLength(2);
  });
  it('ne propose pas de fusionner incliné et décliné (exos différents)', () => {
    const r = importDocuments(docs(['a', 'T\nInclined dumbbell press : 1x 30\nDeclined dumbbell press : 1x 30']));
    expect(r.mergeSuggestions).toEqual([]);
  });
  it('ne propose pas de fusion pour deux noms longs distincts à 2 lettres près', () => {
    const r = importDocuments(docs(['a', 'T\nPoulie barre / corde : 1x 40\nPoulie basse corde : 1x 45']));
    expect(r.mergeSuggestions).toEqual([]);
  });
  it('un exo de bibliothèque présent dans 2 sections n’est pas "ambigu"', () => {
    const r = importDocuments(docs(['a', 'T\nBACK\nRear delt poulie : 1x 4.5\nPUSH\nRear delt poulie : 1x 4.5\nSmith : 1x 20']));
    expect(r.ambiguousNames).toEqual([]);
  });
  it('un exo perso présent dans 2 sections est signalé', () => {
    const r = importDocuments(docs(['a', 'T\nLEGS\nSmith : 1x 20\nPUSH\nSmith : 1x 20']));
    expect(r.ambiguousNames).toEqual([{ name: 'Smith', contexts: ['LEGS', 'PUSH'] }]);
  });
});

describe('importDocuments — playlists', () => {
  it('une playlist par document, nommée sans le préfixe "GYM // "', () => {
    const r = importDocuments(docs(['a', 'GYM // PEKDO\nSeated row : x66 | x73']));
    expect(r.playlists.map((p) => p.name)).toEqual(['PEKDO']);
  });

  it('"OU" regroupe les alternatives dans le même créneau', () => {
    const r = importDocuments(
      docs(['a', 'T\nBarbell bend row : 2x 20\nOU\nRowing horizontal : 1x 11\nSeated row : 1x 79']),
    );
    const p = r.playlists[0]!;
    expect(p.slots).toHaveLength(2);
    expect(p.slots[0]!.exerciseIds).toHaveLength(2);
  });

  it('un superset est conservé sur le créneau', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\nSuperset B : x20']));
    expect(r.playlists[0]!.slots.map((s) => s.supersetWithPrevious)).toEqual([false, true]);
  });

  it('dédoublonne les exos répétés dans une playlist (union, ordre de première apparition)', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\n-----\nB : x20\n-----\nA : x12']));
    expect(r.playlists[0]!.slots).toHaveLength(2);
  });

  it('ignore les dates : une playlist par document reprend tous ses exos', () => {
    const r = importDocuments(
      docs(['a', 'WE GO\nPUSH\nOld : x10\n---- 13/12/2025 ----\nMid : x20\n---- 13/07/2026 ----\nNew : x30\nNew2 : x40']),
    );
    expect(r.playlists).toHaveLength(1);
    const names = r.playlists[0]!.slots.map((s) => r.exercises.find((e) => e.id === s.exerciseIds[0])!.name);
    expect(names).toEqual(['Old', 'Mid', 'New', 'New2']);
  });

  it('plusieurs sections = toujours une seule playlist, nommée comme le document', () => {
    const r = importDocuments(docs(['a', 'WE GO GYM\nPUSH\nA : x10\nTRAPS\nB : x20']));
    expect(r.playlists.map((p) => p.name)).toEqual(['WE GO GYM']);
    expect(r.playlists[0]!.id).toBe('pl-a');
    expect(r.playlists[0]!.slots).toHaveLength(2);
  });

  it('les vieilles notes LEGS restent dans l’historique mais pas dans les playlists', () => {
    const r = importDocuments(docs(['a', 'WE GO GYM\nLEGS\nOldLeg : x10\nPUSH\nB : x20']));
    expect(r.playlists[0]!.slots).toHaveLength(1);
    expect(r.exercises.find((e) => e.id === r.playlists[0]!.slots[0]!.exerciseIds[0])!.name).toBe('B');
    expect(r.sessions.flatMap((s) => s.exercises).length).toBe(2);
    expect(r.exercises.some((e) => e.name === 'OldLeg')).toBe(true);
  });

  it('un document uniquement LEGS ne produit aucune playlist', () => {
    const r = importDocuments(docs(['a', 'T\nLEGS\nOldLeg : x10']));
    expect(r.playlists).toEqual([]);
    expect(r.sessions).toHaveLength(1);
  });

  it('les séances importées ne portent plus de ressenti', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10']));
    expect(r.sessions[0]).not.toHaveProperty('feeling');
  });
});

describe('importDocuments — historique', () => {
  it('crée une séance par bloc, datée quand le document date', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\n---- 13/12/2025 ----\nB : x20\n---- 23/02/2026 ----\nC : x30']));
    expect(r.sessions.map((s) => s.date)).toEqual([null, '2025-12-13', '2026-02-23']);
    expect(r.sessions.every((s) => s.source === 'import')).toBe(true);
  });

  it('numérote les séances importées pour garder l’ordre du carnet', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\n-----\nB : x20']));
    expect(r.sessions.map((s) => s.importIndex)).toEqual([0, 1]);
  });

  it('conserve séries, tags et réglage dans la séance', () => {
    const r = importDocuments(docs(['a', 'T\nCable fly (h7) : warm up x18 | 10 x27 slow']));
    const ex = r.sessions[0]!.exercises[0]!;
    expect(ex.setup).toBe('h7');
    expect(ex.sets.map((s) => [s.kind, s.weight, s.reps])).toEqual([
      ['warmup', 18, null],
      ['work', 27, 10],
    ]);
    expect(ex.sets[1]!.tags).toEqual(['slow']);
  });

  it('toutes les références d’exo des séances/playlists existent', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\nOU\nB : x20\n---- 13/12/2025 ----\nC : x30']));
    const ids = new Set(r.exercises.map((e) => e.id));
    for (const s of r.sessions) for (const e of s.exercises) expect(ids.has(e.exerciseId)).toBe(true);
    for (const p of r.playlists) for (const sl of p.slots) for (const id of sl.exerciseIds) expect(ids.has(id)).toBe(true);
  });
});

describe('importDocuments — revue et idempotence', () => {
  it('liste à vérifier : exos en "review", lignes orphelines', () => {
    const r = importDocuments(docs(['a', 'T\nVélo + échauffement\nTraps bench : 3 x30\nOK : x10']));
    expect(r.review.map((x) => x.kind).sort()).toEqual(['exercise', 'orphan']);
    const ex = r.review.find((x) => x.kind === 'exercise')!;
    expect(ex).toMatchObject({ doc: 'a', line: 3 });
    expect(ex.warnings.length).toBeGreaterThan(0);
  });

  it('est idempotent : deux imports identiques donnent exactement le même résultat', () => {
    const input = docs(['a', 'T\nA : x10\nOU\nB : x20\n---- 13/12/2025 ----\nC : 1x 30 (8)']);
    expect(importDocuments(input)).toEqual(importDocuments(input));
  });

  it('ne plante pas sur des documents vides ou absurdes', () => {
    expect(() => importDocuments([])).not.toThrow();
    const r = importDocuments(docs(['vide', ''], ['bruit', ':::\n(((\n| | |']));
    expect(r.sessions).toEqual([]);
    expect(r.playlists).toEqual([]);
  });

  it('résume les chiffres de l’import', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10 | 10 x20\nB : 1x 30']));
    expect(r.stats).toMatchObject({ documents: 1, exercises: 2, sessions: 1, playlists: 1, sets: 3 });
  });
});

describe('importDocuments — échelons de poids', () => {
  const steps = (line: string) => importDocuments(docs(['a', `T\n${line}`])).exercises[0]!.weightSteps;
  it('poulie dont tous les poids sont sur le stack : garde l’échelle du stack', () => {
    expect(steps('Truc bizarre poulie : x23 | x27 | x36')).toEqual(STACK_STEPS);
  });
  it('haltères sur des poids pairs : garde l’échelle des haltères', () => {
    expect(steps('Curl haltères : x14 | x16 | x18')).toEqual(DUMBBELL_STEPS);
  });
  it('un seul poids hors échelle (machine à pas différent) : poids libre, aucune fausse échelle', () => {
    expect(steps('Truc bizarre poulie : x23 | x39')).toBeNull();
    expect(steps('Curl haltères : x14 | x15')).toBeNull();
  });
  it('un exo de bibliothèque suit la même règle', () => {
    expect(steps('Poulie basse corde : x23 | x27 | x36')).toEqual(STACK_STEPS);
    expect(steps('Poulie basse corde : x23 | x39')).toBeNull();
  });
  it('les échelles importées sont des copies : modifier l’une ne touche pas les constantes', () => {
    const e = importDocuments(docs(['a', 'T\nTruc bizarre poulie : x23'])).exercises[0]!;
    e.weightSteps!.push(999);
    expect(STACK_STEPS).not.toContain(999);
  });
});
