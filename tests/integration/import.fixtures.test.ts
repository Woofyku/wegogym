/**
 * Intégration : l'importeur sur les 7 vrais documents de l'utilisateur.
 * Vérifie les invariants (aucune perte, références valides, idempotence)
 * et des faits précis relevés à la main sur les documents.
 */
import { describe, it, expect } from 'vitest';
import { allFixtures, fixtureNames, readFixture } from '../helpers/fixtures';
import { parseDocument } from '../../src/domain/parser/document';
import { importDocuments } from '../../src/domain/import/importer';
import { nameKey } from '../../src/domain/names';

const result = importDocuments(allFixtures());

describe('documents réels — parseur', () => {
  it('trouve les 7 documents', () => {
    expect(fixtureNames()).toHaveLength(7);
  });

  it.each(fixtureNames())('%s : chaque ligne non vide est journalisée (aucune perte)', (name) => {
    const text = readFixture(name);
    const nonBlank = text
      .split(/\r?\n/)
      .filter((l) => l.replace(/[\u00a0\s]+/g, '').length > 0).length;
    const d = parseDocument(text);
    // une ligne collée (2 exos) reste une seule ligne journalisée
    expect(d.lines.length).toBe(nonBlank);
  });

  it.each(fixtureNames())('%s : aucune ligne illisible et jamais de nom vide', (name) => {
    const d = parseDocument(readFixture(name));
    for (const b of d.blocks) {
      for (const e of b.exercises) {
        expect(e.status, `${name} L${e.line} ${e.raw}`).not.toBe('unparsed');
        expect(e.name.trim().length).toBeGreaterThan(0);
        for (const s of e.sets) {
          if (s.weight !== null) expect(s.weight).toBeGreaterThanOrEqual(0);
          if (s.weight !== null) expect(s.weight).toBeLessThan(400);
          if (s.reps !== null) expect(s.reps).toBeGreaterThan(0);
          if (s.reps !== null) expect(s.reps).toBeLessThanOrEqual(60);
          if (s.repsMax !== null && s.reps !== null) expect(s.repsMax).toBeGreaterThan(s.reps);
        }
      }
    }
  });

  it('WE GO GYM : 4 dates datées exactes', () => {
    const d = parseDocument(readFixture('we-go-gym'));
    const dates = d.blocks.map((b) => b.date).filter(Boolean);
    expect(dates).toEqual(['2025-12-13', '2026-02-23', '2026-03-16', '2026-07-13']);
  });

  it('WE GO GYM : principes de fin de document repérés', () => {
    const d = parseDocument(readFixture('we-go-gym'));
    expect(d.principles.join(' ')).toMatch(/keep pushing brazza/);
    expect(d.principles.join(' ')).toMatch(/Valider chaque semaine/);
    // "=> superset poulie" est une note d'exo, pas un principe
    expect(d.principles.join(' ')).not.toMatch(/superset poulie/);
  });

  it('la ligne collée "Hip adduction … - Leg extension …" donne bien 2 exos (WE GO GYM L73)', () => {
    const d = parseDocument(readFixture('we-go-gym'));
    const l73 = d.blocks.flatMap((b) => b.exercises).filter((e) => e.line === 73);
    expect(l73.map((e) => e.name)).toEqual(['Hip adduction', 'Leg extension']);
  });
});

describe('documents réels — importeur', () => {
  it('produit dictionnaire, playlists et historique cohérents', () => {
    expect(result.stats.documents).toBe(7);
    expect(result.exercises.length).toBeGreaterThan(80);
    expect(result.sessions.length).toBeGreaterThanOrEqual(15);
    expect(result.playlists.length).toBeGreaterThanOrEqual(7);
    expect(result.stats.sets).toBeGreaterThan(400);
  });

  it('toutes les références d’exercice existent', () => {
    const ids = new Set(result.exercises.map((e) => e.id));
    expect(ids.size).toBe(result.exercises.length); // ids uniques
    for (const s of result.sessions)
      for (const e of s.exercises) expect(ids.has(e.exerciseId), e.exerciseId).toBe(true);
    for (const p of result.playlists)
      for (const sl of p.slots) for (const id of sl.exerciseIds) expect(ids.has(id)).toBe(true);
  });

  it('identifiants de séances et de playlists uniques', () => {
    const sid = result.sessions.map((s) => s.id);
    const pid = result.playlists.map((p) => p.id);
    expect(new Set(sid).size).toBe(sid.length);
    expect(new Set(pid).size).toBe(pid.length);
  });

  it('les 7 documents donnent au moins une playlist chacun', () => {
    const titles = result.playlists.map((p) => p.name).join(' | ');
    for (const t of ['PEKDO', 'CALL BACKS', 'ARMS', 'BAK SHOUSHOO', 'BACK / TRICEPS', 'Back / Biceps', 'WE GO GYM']) {
      expect(titles, t).toContain(t);
    }
  });

  it('les alternatives "OU" sont groupées dans les créneaux', () => {
    const multi = result.playlists.flatMap((p) => p.slots).filter((s) => s.exerciseIds.length > 1);
    expect(multi.length).toBeGreaterThan(5);
  });

  it('retrouve les 4 séances datées avec leurs exos jambes', () => {
    const dated = result.sessions.filter((s) => s.date !== null).map((s) => s.date);
    expect(dated).toEqual(['2025-12-13', '2026-02-23', '2026-03-16', '2026-07-13']);
  });

  it('la playlist LEGS reprend la dernière séance datée (13/07/2026)', () => {
    const legs = result.playlists.find((p) => p.name === 'WE GO GYM · LEGS')!;
    const names = legs.slots.map((s) => result.exercises.find((e) => e.id === s.exerciseIds[0])!.name);
    expect(names).toEqual([
      'Split side legs plate',
      'Bulgarian split squat plate',
      'Hip addiction',
      'Leg extension',
      'Hack squat sissy way',
    ]);
  });

  it('signale la faute "Hip addiction" / "Hip adduction"', () => {
    const pairs = result.mergeSuggestions.map((m) => [nameKey(m.a), nameKey(m.b)].sort().join(' | '));
    expect(pairs).toContain('hip addiction | hip adduction');
    expect(pairs.some((p) => p.includes('abduction') && p.includes('adduction'))).toBe(false);
  });

  it('signale "Smith" comme nom ambigu (jambes vs trapèzes)', () => {
    const smith = result.ambiguousNames.find((a) => a.name === 'Smith');
    expect(smith?.contexts).toEqual(expect.arrayContaining(['LEGS', 'PUSH']));
    expect(result.ambiguousNames.map((a) => a.name)).not.toContain('Rear delt poulie');
  });

  it('la majorité des exos ont un muscle (bibliothèque ou devinette)', () => {
    const withMuscle = result.exercises.filter((e) => e.muscle !== null).length;
    expect(withMuscle / result.exercises.length).toBeGreaterThan(0.85);
  });

  it('la revue contient des lignes précises avec leur numéro', () => {
    expect(result.review.length).toBeGreaterThan(5);
    expect(result.review.length).toBeLessThan(result.stats.sets / 4);
    for (const r of result.review) {
      expect(r.line).toBeGreaterThan(0);
      expect(r.raw.length).toBeGreaterThan(0);
    }
  });

  it('est idempotent sur les vrais documents', () => {
    expect(importDocuments(allFixtures())).toEqual(result);
  });

  it('est insensible à l’ordre des fins de ligne (CRLF)', () => {
    const crlf = allFixtures().map((f) => ({ ...f, text: f.text.replace(/\n/g, '\r\n') }));
    const r = importDocuments(crlf);
    expect(r.stats).toEqual(result.stats);
  });
});
