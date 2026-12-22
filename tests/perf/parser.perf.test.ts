/**
 * Performance + sécurité (ReDoS) du parseur : aucune entrée, même pathologique,
 * ne doit bloquer le téléphone.
 */
import { describe, it, expect } from 'vitest';
import { parseExerciseLine } from '../../src/domain/parser/line';
import { parseDocument } from '../../src/domain/parser/document';
import { importDocuments } from '../../src/domain/import/importer';
import { allFixtures } from '../helpers/fixtures';
import { budget, time } from '../helpers/perf';

const PATHOLOGICAL: [string, string][] = [
  ['parenthèses ouvrantes', 'Nom : ' + '('.repeat(20000)],
  ['parenthèses fermantes', 'Nom : ' + ')'.repeat(20000)],
  ['"1x " répété', 'Nom : ' + '1x '.repeat(5000)],
  ['mot géant', 'Nom : ' + 'a'.repeat(200000)],
  ['espaces géants', 'Nom : x' + ' '.repeat(100000) + '1'],
  ['pipes', 'Nom : ' + '|'.repeat(50000)],
  ['chaîne de dégressives', 'Nom : ' + 'x14 > '.repeat(5000)],
  ['tildes', 'Nom : ' + '~'.repeat(50000)],
  ['tildes + espaces', 'Nom : ' + '~ '.repeat(20000)],
  ['chiffres géants', 'Nom : ' + '1'.repeat(100000)],
  ['"(1x " répété', 'Nom : ' + '(1x '.repeat(5000)],
  ['points d’interrogation', 'Nom : ' + '?'.repeat(50000)],
  ['plus répétés', 'Nom : 5' + '+'.repeat(50000)],
  ['x alternés', 'Nom : ' + 'x1 '.repeat(8000)],
  ['paren non fermée longue', 'Nom : 1x 5 (' + 'mot '.repeat(20000)],
  ['deux-points répétés', ':'.repeat(50000)],
  ['" - " répété (lignes collées)', 'Nom : ' + '1x 5 - Autre : '.repeat(5000)],
  ['flèches collées', 'Nom : ' + '->'.repeat(30000)],
  ['puces répétées', '- '.repeat(30000) + 'Nom : x10'],
  ['retours chariot', 'Nom : x10' + '\r\n'.repeat(30000) + 'x'],
  ['unicode exotique', 'Nom : ' + '𝟏x '.repeat(5000)],
];

describe('parseExerciseLine — entrées pathologiques', () => {
  it.each(PATHOLOGICAL)('%s : < 500 ms et sans exception', async (_n, input) => {
    const { ms } = await time(() => parseExerciseLine(input));
    expect(ms).toBeLessThan(budget(500));
  });
});

describe('parseDocument — volumétrie', () => {
  it('50 000 lignes réalistes en moins de 3 s', async () => {
    const lines = ['GYM // STRESS'];
    const sample = [
      'Vertical pulldown : warm up | 10 x100 | 8-9 x100 | 10 x80 slow',
      'Hip Adduction : 1x 12 (39+) 1x 12 (45) 1x 12 (45+) 1x 12 (52)',
      'Leg extension : 20x 45 > 5 slow x39 > 10x 32 > 5 slow x25',
      '---- 13/12/2025 ----',
      'OU',
      'Pulldown prise dorsaux: 1x 86 1x 86 (10-12) 1x 73 (8-10) > dégressive',
    ];
    for (let i = 0; i < 50000; i++) lines.push(sample[i % sample.length]!);
    const { ms, value } = await time(() => parseDocument(lines.join('\n')));
    expect(ms).toBeLessThan(budget(3000));
    expect(value.blocks.length).toBeGreaterThan(1000);
  });

  it('un document d’un seul bloc de 20 000 exos reste linéaire', async () => {
    const small = await time(() =>
      parseDocument(['T', ...Array.from({ length: 2000 }, () => 'A : warm up | 10 x100 | 8 x90')].join('\n')),
    );
    const big = await time(() =>
      parseDocument(['T', ...Array.from({ length: 20000 }, () => 'A : warm up | 10 x100 | 8 x90')].join('\n')),
    );
    // 10× plus de lignes → bien moins de 40× plus de temps (pas de comportement quadratique)
    expect(big.ms).toBeLessThan(Math.max(small.ms, 5) * 40);
  });
});

describe('importeur — vrais documents', () => {
  it('importe les 7 documents en moins de 1 s', async () => {
    const { ms, value } = await time(() => importDocuments(allFixtures()));
    expect(ms).toBeLessThan(budget(1000));
    expect(value.sessions.length).toBeGreaterThan(10);
  });
});
