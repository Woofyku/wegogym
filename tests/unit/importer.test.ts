import { describe, it, expect } from 'vitest';
import { importDocuments } from '../../src/domain/import/importer';

const docs = (...d: [string, string][]) => d.map(([name, text]) => ({ name, text }));

describe('importDocuments — dictionnaire', () => {
  it('fusionne les exos identiques (casse, accents, espaces insécables)', () => {
    const r = importDocuments(
      docs(
        ['a', 'GYM // A\nCurl incliné (h6) : x14 | 10 x14\nTruc bizarre : x10'],
        ['b', 'GYM // B\nCURL\u00a0INCLINE : 1x 16\nTruc bizarre : x12'],
      ),
    );
    const names = r.exercises.map((e) => e.name);
    expect(names.filter((n) => /curl inclin/i.test(n))).toHaveLength(1);
    expect(names.filter((n) => /truc bizarre/i.test(n))).toHaveLength(1);
  });

  it('garde le nom écrit par l’utilisateur pour un exo de bibliothèque (alias)', () => {
    const r = importDocuments(docs(['a', 'T\nCurl incliné (h6) : x14 | 10 x14']));
    const e = r.exercises[0]!;
    expect(e.name).toBe('Curl incliné');
    expect(e.libraryId).toBe('lib-incline-dumbbell-curl');
    expect(e.aliases).toContain('Incline dumbbell curl');
    expect(e.muscle).toBe('biceps');
  });

  it('rassemble deux graphies d’un même exo de bibliothèque en un seul exo', () => {
    const r = importDocuments(docs(['a', 'T\nSeated lateral raises : x10\nLateral raise banc : x12']));
    expect(r.exercises).toHaveLength(1);
    expect(r.exercises[0]!.aliases).toContain('Lateral raise banc');
  });

  it('relie un exo connu à la bibliothèque (muscle/matériel) et garde le nom de l’utilisateur', () => {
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
    expect(r.exercises.find((e) => e.name === 'Dips pdc')?.bodyweight).toBe(true);
  });

  it('applique 2,3 kg par "+" par défaut', () => {
    const r = importDocuments(docs(['a', 'T\nTruc : x25+']));
    expect(r.exercises.find((e) => e.name === 'Truc')?.plusKg).toBe(2.3);
  });

  it('propose une fusion pour les quasi-doublons sans les fusionner', () => {
    const r = importDocuments(
      docs(['a', 'T\nHip adduction : 1x 40\nHip addiction : 1x 45\nPoulie unilatérale : 1x 9\nPoulie unilatéral : 1x 9']),
    );
    const pairs = r.mergeSuggestions.map((m) => [m.a, m.b].sort().join(' | '));
    expect(pairs).toContain('Hip addiction | Hip adduction');
    expect(pairs).toContain('Poulie unilatéral | Poulie unilatérale');
    expect(r.exercises.filter((e) => /hip ad/i.test(e.name))).toHaveLength(2);
  });
});

describe('importDocuments — bruit des suggestions', () => {
  it('ne propose pas de fusionner adduction et abduction (machines différentes)', () => {
    const r = importDocuments(docs(['a', 'T\nHip Adduction : 1x 40\nHip Abduction : 1x 45']));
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

  it('dédoublonne les exos répétés dans une playlist non datée (union)', () => {
    const r = importDocuments(docs(['a', 'T\nA : x10\n-----\nB : x20\n-----\nA : x12']));
    expect(r.playlists[0]!.slots).toHaveLength(2);
  });

  it('avec des blocs datés, la playlist reprend le dernier bloc daté', () => {
    const r = importDocuments(
      docs(['a', 'WE GO\nLEGS\nOld : x10\n---- 13/12/2025 ----\nMid : x20\n---- 13/07/2026 ----\nNew : x30\nNew2 : x40']),
    );
    const names = r.playlists[0]!.slots.map((s) => r.exercises.find((e) => e.id === s.exerciseIds[0])!.name);
    expect(names).toEqual(['New', 'New2']);
  });

  it('plusieurs sections = plusieurs playlists "Doc · SECTION"', () => {
    const r = importDocuments(docs(['a', 'WE GO GYM\nLEGS\nA : x10\nPUSH\nB : x20']));
    expect(r.playlists.map((p) => p.name)).toEqual(['WE GO GYM · LEGS', 'WE GO GYM · PUSH']);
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
