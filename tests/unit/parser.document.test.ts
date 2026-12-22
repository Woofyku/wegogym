import { describe, it, expect } from 'vitest';
import { parseDocument } from '../../src/domain/parser/document';

const doc = (...lines: string[]) => parseDocument(lines.join('\n'));
const names = (d: ReturnType<typeof parseDocument>) =>
  d.blocks.flatMap((b) => b.exercises.map((e) => e.name));

describe('parseDocument — structure', () => {
  it('prend la première ligne non vide comme titre', () => {
    const d = doc('', 'GYM // PEKDO', '', 'Seated row : x66 | x73');
    expect(d.title).toBe('GYM // PEKDO');
    expect(names(d)).toEqual(['Seated row']);
  });

  it('ignore les lignes vides et les lignes à espaces insécables', () => {
    const d = doc('T', '\u00a0', 'A : 1x 10', '\n', 'B : 1x 20');
    expect(names(d)).toEqual(['A', 'B']);
  });

  it('découpe en blocs datés et convertit la date en ISO', () => {
    const d = doc(
      'T',
      'A : 1x 10',
      '---- 13/12/2025 ----',
      'B : 1x 20',
      '---- 3/2/2026 ----',
      'C : 1x 30',
    );
    expect(d.blocks.map((b) => b.date)).toEqual([null, '2025-12-13', '2026-02-03']);
    expect(d.blocks.map((b) => b.exercises.map((e) => e.name))).toEqual([['A'], ['B'], ['C']]);
  });

  it('un séparateur ouvre un nouveau bloc seulement dans une zone non datée', () => {
    const undated = doc('T', 'A : 1x 10', '-----', 'B : 1x 20');
    expect(undated.blocks).toHaveLength(2);
    const dated = doc('T', '---- 16/03/2026 ----', 'A : 1x 10', '-----', 'B : 1x 20');
    expect(dated.blocks).toHaveLength(1);
    expect(dated.blocks[0]?.exercises).toHaveLength(2);
  });

  it('marque "OU" : l’exo suivant est une alternative', () => {
    const d = doc('T', 'A : 1x 10', 'OU', 'B : 1x 20', 'C : 1x 30');
    const ex = d.blocks[0]!.exercises;
    expect(ex.map((e) => e.alternativeOfPrevious)).toEqual([false, true, false]);
  });

  it('affecte section et sous-section', () => {
    const d = doc(
      'T',
      'LEGS',
      'A : 1x 10',
      'PUSH',
      'Triceps intensive :',
      'B : 1x 20',
      '--- BICEPS ---',
      'C : 1x 30',
    );
    const all = d.blocks.flatMap((b) => b.exercises);
    expect(all.map((e) => [e.name, e.section, e.subsection])).toEqual([
      ['A', 'LEGS', null],
      ['B', 'PUSH', 'Triceps intensive'],
      ['C', 'PUSH', 'BICEPS'],
    ]);
  });

  it('un nouvel en-tête de section ouvre un nouveau bloc non daté', () => {
    const d = doc('T', 'LEGS', '---- 13/07/2026 ----', 'A : 1x 10', 'PUSH', 'B : 1x 20');
    expect(d.blocks.map((b) => b.date)).toEqual(['2026-07-13', null]);
  });

  it('range les "=>" et le texte qui suit dans les principes', () => {
    const d = doc(
      'T',
      'A : 1x 10',
      '----------------',
      '=> Trouver équilibre entre kiff & douleur',
      '-----',
      'Si progresse avec un certain poids, alors continue',
      '=> "keep pushing brazza"',
    );
    expect(d.principles).toEqual([
      'Trouver équilibre entre kiff & douleur',
      'Si progresse avec un certain poids, alors continue',
      '"keep pushing brazza"',
    ]);
    expect(names(d)).toEqual(['A']);
  });

  it('un "=>" collé à l’exo précédent est une note de cet exo, pas un principe', () => {
    const d = doc('T', 'A : 1x 10', '=> superset poulie', '', '-----', '=> Principe réel');
    expect(d.blocks[0]!.exercises[0]!.notes).toEqual(['superset poulie']);
    expect(d.principles).toEqual(['Principe réel']);
  });

  it('rattache une ligne de suite à l’exo précédent (sans la perdre)', () => {
    const d = doc('T', 'A : 1x 10', '+ hang', '15x 45 > même série précédente');
    const a = d.blocks[0]!.exercises[0]!;
    expect(a.notes).toEqual(['+ hang', '15x 45 > même série précédente']);
    expect(a.status).toBe('review');
  });

  it('range en "orphelin" une ligne de texte sans exo précédent', () => {
    const d = doc('T', 'Vélo + échauffement', 'A : 1x 10');
    expect(d.orphanLines.map((o) => o.text)).toEqual(['Vélo + échauffement']);
  });

  it('résout "ALTERNATIVE" avec le nom de l’exo précédent et le signale', () => {
    const d = doc(
      'T',
      'Rowing vertical unilatéral (hauteur 3 banc hauteur 17 poulie) : 1x 41 1x 45',
      'ALTERNATIVE : (hauteur 3 banc hauteur 14 poulie) : 1x 36 1x 41',
    );
    const [a, b] = d.blocks[0]!.exercises;
    expect(b!.name).toBe(a!.name);
    expect(b!.setup).toBe('hauteur 3 banc hauteur 14 poulie');
    expect(b!.alternativeOfPrevious).toBe(true);
    expect(b!.status).toBe('review');
  });

  it('sépare deux exos collés sur une même ligne', () => {
    const d = doc('T', '- Hip adduction : warm up + 1x 86 (10-12) - Leg extension : 1x 73');
    expect(names(d)).toEqual(['Hip adduction', 'Leg extension']);
  });

  it('numérote les lignes à partir de 1 (lignes du fichier source)', () => {
    const d = doc('T', '', 'A : 1x 10');
    expect(d.blocks[0]!.exercises[0]!.line).toBe(3);
  });

  it('journalise chaque ligne non vide (aucune perte)', () => {
    const src = ['T', 'LEGS', 'A : 1x 10', 'OU', 'B : 1x 20', '-----', '=> fin'];
    const d = parseDocument(src.join('\n'));
    expect(d.lines.map((l) => l.kind)).toEqual([
      'title',
      'section',
      'exercise',
      'alt',
      'exercise',
      'separator',
      'principle',
    ]);
  });

  it('rejette une date impossible (31/02/2026) sans planter', () => {
    const d = doc('T', '---- 31/02/2026 ----', 'A : 1x 10');
    expect(d.blocks[0]!.date).toBeNull();
    expect(names(d)).toEqual(['A']);
  });

  it('supporte un document vide et du bruit', () => {
    expect(parseDocument('').blocks).toEqual([]);
    expect(() => parseDocument('\n\n:::\n(((\n|||')).not.toThrow();
  });
});
