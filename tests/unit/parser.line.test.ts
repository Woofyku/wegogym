import { describe, it, expect } from 'vitest';
import {
  parseExerciseLine,
  normalizeText,
  splitGluedExercises,
} from '../../src/domain/parser/line';
import type { ParsedExercise } from '../../src/domain/types';

const ex = (line: string): ParsedExercise => {
  const r = parseExerciseLine(line);
  if (!r) throw new Error(`ligne non reconnue comme exo: ${line}`);
  return r;
};
const work = (weight: number | null, extra: Record<string, unknown> = {}) => ({
  kind: 'work',
  weight,
  ...extra,
});
const warm = (weight: number | null = null, extra: Record<string, unknown> = {}) => ({
  kind: 'warmup',
  weight,
  ...extra,
});

describe('normalizeText', () => {
  it('remplace les espaces insécables et compacte les espaces', () => {
    expect(normalizeText('Pulldown\u00a0 prise\u00a0dorsaux:\u00a0 1x\u00a086')).toBe(
      'Pulldown prise dorsaux: 1x 86',
    );
  });
  it('uniformise les flèches', () => {
    expect(normalizeText('x45 → x40 -> x35')).toBe('x45 > x40 > x35');
  });
});

describe('parseExerciseLine — nom, réglage, rejets', () => {
  it('extrait le nom et le réglage machine', () => {
    const e = ex('Lateral raise machine (h5) : warm up | 10-12 x57.5');
    expect(e.name).toBe('Lateral raise machine');
    expect(e.setup).toBe('h5');
  });
  it('accepte "nom: " sans espace avant les deux-points', () => {
    expect(ex('Pulldown prise dorsaux: 1x 86').name).toBe('Pulldown prise dorsaux');
  });
  it('retire la puce "- "', () => {
    const e = ex('- Poulie barre / corde (h17) : 1x 64');
    expect(e.name).toBe('Poulie barre / corde');
    expect(e.setup).toBe('h17');
  });
  it('garde un réglage textuel long', () => {
    const e = ex('Rowing vertical unilatéral (hauteur 3 banc hauteur 17 poulie) : 1x 41 1x 45');
    expect(e.setup).toBe('hauteur 3 banc hauteur 17 poulie');
  });
  it('conserve toujours la ligne source', () => {
    const raw = 'Cbum method : warm up -> x32 | 6 x38 | 8 x34';
    expect(ex(raw).raw).toBe(raw);
  });
  it('rejette les en-têtes et lignes de texte', () => {
    expect(parseExerciseLine('LEGS')).toBeNull();
    expect(parseExerciseLine('Triceps intensive :')).toBeNull();
    expect(parseExerciseLine('OU')).toBeNull();
    expect(parseExerciseLine('---- 13/12/2025 ----')).toBeNull();
    expect(parseExerciseLine('=> Pas chercher à mettre à fond')).toBeNull();
    expect(parseExerciseLine('')).toBeNull();
  });
  it('reconnaît un exo sans deux-points "Nom xPOIDS"', () => {
    const e = ex("Arrière d'épaule x10");
    expect(e.name).toBe("Arrière d'épaule");
    expect(e.sets).toMatchObject([work(10)]);
  });
  it('détecte le poids du corps (pdc)', () => {
    const e = ex('Dips pdc : x12 | x7 | x7');
    expect(e.bodyweight).toBe(true);
  });
  it('détecte les supersets', () => {
    const e = ex('Superset rear delt cables : warm up | 15 x9 | x9 > x4.5');
    expect(e.supersetWithPrevious).toBe(true);
    expect(e.name).toBe('rear delt cables');
    const bare = ex('Superset : warm up | x54 | x50 | x45 slow');
    expect(bare.supersetWithPrevious).toBe(true);
    expect(bare.status).toBe('review');
  });
  it('lit "ALTERNATIVE : (réglage) : séries"', () => {
    const e = ex('ALTERNATIVE : (hauteur 3 banc hauteur 14 poulie) : 1x 36 1x 41 1x 41+');
    expect(e.alternativeOfPrevious).toBe(true);
    expect(e.setup).toBe('hauteur 3 banc hauteur 14 poulie');
    expect(e.sets).toHaveLength(3);
  });
  it('signale une ligne entièrement entre parenthèses', () => {
    const e = ex('(- Mollets : 3x 73 squeeze)');
    expect(e.name).toBe('Mollets');
    expect(e.status).toBe('review');
  });
});

describe('format pipe "reps xpoids | …" (GYM // …)', () => {
  it('lit reps x poids, fourchettes et tag slow', () => {
    const e = ex('Vertical pulldown : warm up | 10 x100 | 8-9 x100 | 10 x80 slow');
    expect(e.sets).toMatchObject([
      warm(null),
      work(100, { reps: 10 }),
      work(100, { reps: 8, repsMax: 9 }),
      work(80, { reps: 10, tags: ['slow'] }),
    ]);
    expect(e.status).toBe('ok');
  });
  it('lit une dégressive avec "max"', () => {
    const e = ex('Lateral raise machine (h5) : warm up | 10-12 x57.5 | 15 x50 | x50 > max x27.5');
    expect(e.sets).toMatchObject([
      warm(),
      work(57.5, { reps: 10, repsMax: 12 }),
      work(50, { reps: 15 }),
      work(50, { reps: null }),
      work(27.5, { drop: true, tags: ['max'] }),
    ]);
  });
  it('considère la 1re série comme chauffe quand "warm up" est absent', () => {
    const e = ex('Seated row : x66 | x73 > x66 max');
    expect(e.sets).toMatchObject([
      warm(66),
      work(73),
      work(66, { drop: true, tags: ['max'] }),
    ]);
  });
  it('ne devine PAS de chauffe hors format pipe', () => {
    const e = ex('Nyan unilateral : 2x 36');
    expect(e.sets).toMatchObject([work(36), work(36)]);
  });
  it('poids du corps : xN = N reps', () => {
    const e = ex('Dips pdc : x12 | x7 | x7');
    expect(e.sets).toMatchObject([
      warm(null, { reps: 12 }),
      work(null, { reps: 7 }),
      work(null, { reps: 7 }),
    ]);
  });
  it('lit "~10" (approx) et "very slow"', () => {
    const e = ex('Lat vertical pull : warm up | 10-12 x86 | 8-10 x86 | ~10 x73 very slow');
    expect(e.sets[3]).toMatchObject(work(73, { reps: 10, approx: true, tags: ['very_slow'] }));
  });
  it('lit "~?" comme reps inconnues approximatives', () => {
    const e = ex('Iso lateral low row (h6) : warm up | x100 | ~? x80 > x40 max');
    expect(e.sets).toMatchObject([
      warm(),
      work(100),
      work(80, { reps: null, approx: true }),
      work(40, { drop: true, tags: ['max'] }),
    ]);
  });
  it('lit un mot devant la charge comme note ("corde x28.75")', () => {
    const e = ex('Cable pull up triceps : warm up | corde x28.75 | 11 x28.75 > max x17.5');
    expect(e.sets).toMatchObject([
      warm(),
      work(28.75, { note: 'corde' }),
      work(28.75, { reps: 11 }),
      work(17.5, { drop: true, tags: ['max'] }),
    ]);
  });
  it('lit des reps après le poids ("x20 10", "x41 10-12")', () => {
    const e = ex('Curl focus brachial (low grip) : warm up x14 | x20 | x20 10 | supination unilatérale 11 x14');
    expect(e.sets).toMatchObject([
      warm(14),
      work(20),
      work(20, { reps: 10 }),
      work(14, { reps: 11, tags: ['unilateral'], note: 'supination' }),
    ]);
    const f = ex('Cable Unilateral pushdown : warm up x14 > x23 | x41 10-12 | x41 10-12 > x32 max');
    expect(f.sets).toMatchObject([
      warm(14),
      warm(23, { drop: true }),
      work(41, { reps: 10, repsMax: 12 }),
      work(41, { reps: 10, repsMax: 12 }),
      work(32, { drop: true, tags: ['max'] }),
    ]);
  });
  it('garde les "+" collés dans la note de la série (plus de poids poulie)', () => {
    const e = ex('Low rowing unilateral : x18 | x25+ | x25+ > x18+');
    expect(e.sets).toMatchObject([
      warm(18),
      work(25, { note: '+' }),
      work(25, { note: '+' }),
      work(18, { drop: true, note: '+' }),
    ]);
  });
  it('lit "A MONTER" comme objectif de progression', () => {
    const e = ex('Lateral raises : 20 x10 | 17 x14 | 17 x14 | 17 x14 A MONTER');
    expect(e.sets[3]?.tags).toEqual(['to_increase']);
  });
  it('lit "(tempo)" entre parenthèses', () => {
    const e = ex('Bar triceps pushdown : warm up | x82 | 10 x82 | 10 x68 (tempo)');
    expect(e.sets[3]).toMatchObject(work(68, { reps: 10, tags: ['tempo'] }));
  });
  it('lit tag avant la charge et reps entre parenthèses', () => {
    const e = ex('Bench lats cable (h15) : x54 | x54 | slow x54 (8-10)');
    expect(e.sets[2]).toMatchObject(work(54, { reps: 8, repsMax: 10, tags: ['slow'] }));
  });
  it('conserve les mots en majuscules comme note', () => {
    const e = ex('Poulie barre / corde (h18 nouvelle poulie) : x64 | 11 x64 | x54 BIEN ETIRER DORSAUX');
    expect(e.setup).toBe('h18 nouvelle poulie');
    expect(e.sets[2]?.note).toBe('BIEN ETIRER DORSAUX');
  });
  it('ignore un "|" final', () => {
    const e = ex('Seated lateral raises : warmup debout x10 | 15 x10 | 15 x10 |');
    expect(e.sets).toMatchObject([
      warm(10, { note: 'debout' }),
      work(10, { reps: 15 }),
      work(10, { reps: 15 }),
    ]);
  });
  it('crée une série vide après "> dégressive"', () => {
    const e = ex('Rear delt poulie (h14) : 20 x4.5 | 15 x9 | 13 x9 > dégressive');
    expect(e.sets).toHaveLength(4);
    expect(e.sets[3]).toMatchObject({ kind: 'work', weight: null, reps: null, drop: true });
  });
  it('traite un commentaire après "->" comme note d’exo', () => {
    const e = ex('Pulldown prise large :  x86 | x86 (8-10) | x73 (11-12) -> focus phase négative sur chaque rep');
    expect(e.sets).toHaveLength(3);
    expect(e.notes.join(' ')).toContain('focus phase négative sur chaque rep');
  });
  it('ignore une flèche décorative après "warm up"', () => {
    const e = ex('Inclined dumbells : warm up -> x36 | 8 x42 | 9 x36');
    expect(e.sets).toMatchObject([warm(36), work(42, { reps: 8 }), work(36, { reps: 9 })]);
  });
  it('enchaîne chauffe montante "x22 > x28"', () => {
    const e = ex('Military press dumbells : warm up x22 > x28 | 9 x32 | 7 x32 > x22 max');
    expect(e.sets).toMatchObject([
      warm(22),
      warm(28, { drop: true }),
      work(32, { reps: 9 }),
      work(32, { reps: 7 }),
      work(22, { drop: true, tags: ['max'] }),
    ]);
  });
  it('signale "3 x30" comme ambigu (3 reps ou 3 séries ?)', () => {
    const e = ex('Traps bench : 3 x30');
    expect(e.status).toBe('review');
    expect(e.warnings.join(' ')).toMatch(/3/);
  });
});

describe('format "1x poids (reps)" (Back / Biceps / Triceps)', () => {
  it('lit séries, fourchettes et dégressive vide', () => {
    const e = ex('Pulldown prise dorsaux: 1x 86 1x 86 (10-12) 1x 73 (8-10) > dégressive');
    expect(e.sets).toMatchObject([
      work(86),
      work(86, { reps: 10, repsMax: 12 }),
      work(73, { reps: 8, repsMax: 10 }),
      { weight: null, drop: true },
    ]);
  });
  it('lit "73+ (8-10 fully extended)"', () => {
    const e = ex('Pulldown prise arc : 1x 86 (11-12) 1x 86 (8-10) 1x 73+ (8-10 fully extended) > dégressive');
    expect(e.sets[2]).toMatchObject(work(73, { reps: 8, repsMax: 10, note: '+ fully extended' }));
  });
  it('lit "(10 correctement)" et mots finaux', () => {
    const e = ex('- Poulie barre / corde (h17) : 1x 64 1x 59+ (10 correctement) 1x 54 (10) BIEN ETIRER DORSAUX');
    expect(e.sets).toMatchObject([
      work(64),
      work(59, { reps: 10, note: '+ correctement' }),
      work(54, { reps: 10, note: 'BIEN ETIRER DORSAUX' }),
    ]);
  });
  it('déploie "2x" en 2 séries', () => {
    const e = ex('Barbell bend row : 2x 20 1x 25 1x 20 sans banc');
    expect(e.sets).toMatchObject([work(20), work(20), work(25), work(20, { note: 'sans banc' })]);
  });
  it('lit "20x 4.5" comme 20 reps (N ≥ 5) puis "2x 4.5+"', () => {
    const e = ex('Rear delt poulie : 20x 4.5 2x 4.5+ > dégressive');
    expect(e.sets).toMatchObject([
      work(4.5, { reps: 20 }),
      work(4.5, { note: '+' }),
      work(4.5, { note: '+' }),
      { weight: null, drop: true },
    ]);
  });
  it('lit "1x 12 (39+)" comme 12 reps à 39+ (ancien style)', () => {
    const e = ex('Hip Adduction : 1x 12 (39+) 1x 12 (45) 1x 12 (45+) 1x 12 (52)');
    expect(e.sets).toMatchObject([
      work(39, { reps: 12, note: '+' }),
      work(45, { reps: 12 }),
      work(45, { reps: 12, note: '+' }),
      work(52, { reps: 12 }),
    ]);
    expect(e.status).toBe('ok');
  });
  it('lit "1x 40 (6)" comme 40 kg × 6 reps (style récent)', () => {
    const e = ex('Hack Squat : 1x 10 1x 40 (6) 1x 40 (5)');
    expect(e.sets).toMatchObject([work(10), work(40, { reps: 6 }), work(40, { reps: 5 })]);
  });
  it('lit "1x 10 (52+)" comme 10 reps à 52+', () => {
    const e = ex('Hip Abduction : 1x 12 (39) 1x 12 (45) 1x 12 (52) 1x 10 (52+)');
    expect(e.sets[3]).toMatchObject(work(52, { reps: 10, note: '+' }));
  });
  it('lit "4x 12 (80)" = 4 séries de 12 reps à 80 kg + commentaire', () => {
    const e = ex('Presse oblique : 4x 12 (80) -- 4s descent');
    expect(e.sets).toHaveLength(4);
    expect(e.sets[0]).toMatchObject(work(80, { reps: 12 }));
    expect(e.notes.join(' ')).toContain('descent');
  });
  it('lit "3x 20 (20)" et "2x 5 (30) 2x 4 (30)"', () => {
    expect(ex('Smith : 3x 20 (20)').sets).toMatchObject([
      work(20, { reps: 20 }),
      work(20, { reps: 20 }),
      work(20, { reps: 20 }),
    ]);
    const e = ex('Split side legs plate : 2x 5 (30) 2x 4 (30)');
    expect(e.sets).toHaveLength(4);
    expect(e.sets[0]).toMatchObject(work(30, { reps: 5 }));
    expect(e.sets[3]).toMatchObject(work(30, { reps: 4 }));
  });
  it('lit "10x 60 6x 70" et "15x 45+ 1x 52+ (10-12) 1x 52++"', () => {
    expect(ex('Squat depth : 10x 60 6x 70').sets).toMatchObject([
      work(60, { reps: 10 }),
      work(70, { reps: 6 }),
    ]);
    expect(ex('Hip Adduction : 15x 45+ 1x 52+ (10-12) 1x 52++').sets).toMatchObject([
      work(45, { reps: 15, note: '+' }),
      work(52, { reps: 10, repsMax: 12, note: '+' }),
      work(52, { note: '++' }),
    ]);
  });
  it('lit "1x X144 A MONTER" (double x)', () => {
    const e = ex('Hip thrust : 1x 99 1x 144 1x X144 A MONTER');
    expect(e.sets).toMatchObject([work(99), work(144), work(144, { tags: ['to_increase'] })]);
  });
  it('lit "2x 50 -> 41" comme dégressive', () => {
    const e = ex('Face pull corde (h15) : 1x 45 2x 50 -> 41');
    expect(e.sets).toMatchObject([work(45), work(50), work(50), work(41, { drop: true })]);
  });
  it('lit "2x 12x 59" (séries × reps × poids) et "2x 10 x15"', () => {
    const a = ex('Hip adduction : warm up + 15x 45+ + 2x 12x 59');
    expect(a.sets).toMatchObject([
      warm(),
      work(45, { reps: 15, note: '+' }),
      work(59, { reps: 12 }),
      work(59, { reps: 12 }),
    ]);
    const b = ex('Lateral raise banc : 1x 14 (warm up) 2x 10 x15 + 2x 10 > 8 > 6');
    expect(b.sets[0]).toMatchObject(warm(14));
    expect(b.sets[1]).toMatchObject(work(15, { reps: 10 }));
    expect(b.sets[2]).toMatchObject(work(15, { reps: 10 }));
    expect(b.sets.filter((s) => s.drop).map((s) => s.weight)).toEqual([8, 6]);
  });
  it('lit "(~7)", "tempo explosive (8)"', () => {
    const e = ex('Bench press : 1x 60 1x 90 (6) 1x 90 (~7) 1x 60 tempo explosive (8)');
    expect(e.sets).toMatchObject([
      work(60),
      work(90, { reps: 6 }),
      work(90, { reps: 7, approx: true }),
      work(60, { reps: 8, tags: ['tempo', 'explosive'] }),
    ]);
  });
  it('lit "warm up +" avec "+" séparateur et "marteau"', () => {
    const e = ex('Seated leg curl : warm up + 1x 52 + 1x 59 + 1x 59+ marteau');
    expect(e.sets).toMatchObject([
      warm(),
      work(52),
      work(59),
      work(59, { note: '+ marteau' }),
    ]);
  });
  it('lit une dégressive longue avec reps et "slow"', () => {
    const e = ex('Leg extension : 20x 45 > 5 slow x39 > 10x 32 > 5 slow x25 > 10x 18 > 5 slow x11');
    expect(e.sets).toMatchObject([
      work(45, { reps: 20, drop: false }),
      work(39, { reps: 5, drop: true, tags: ['slow'] }),
      work(32, { reps: 10, drop: true }),
      work(25, { reps: 5, drop: true, tags: ['slow'] }),
      work(18, { reps: 10, drop: true }),
      work(11, { reps: 5, drop: true, tags: ['slow'] }),
    ]);
  });
  it('lit "59(10)->45(8)" (poids collé aux reps)', () => {
    const e = ex('Seated leg curl : 1x 45 59(10)->45(8) 59(8)->39(10)');
    expect(e.sets).toMatchObject([
      work(45),
      work(59, { reps: 10 }),
      work(45, { reps: 8, drop: true }),
      work(59, { reps: 8 }),
      work(39, { reps: 10, drop: true }),
    ]);
  });
  it('lit "échauffement + focus excentrique : 2x 59 (10)" (2e deux-points)', () => {
    const e = ex('Leg extension : échauffement + focus excentrique : 2x 59 (10)');
    expect(e.name).toBe('Leg extension');
    expect(e.sets).toMatchObject([
      warm(),
      work(59, { reps: 10, tags: ['eccentric'] }),
      work(59, { reps: 10, tags: ['eccentric'] }),
    ]);
  });
  it('lit "warming 20 26 1x 32 (7)" (chauffes en nombres nus)', () => {
    const e = ex('Développer militaire poids : warming 20 26 1x 32 (7) 1x 32 (6)');
    expect(e.sets).toMatchObject([
      warm(20),
      warm(26),
      work(32, { reps: 7 }),
      work(32, { reps: 6 }),
    ]);
  });
  it('lit "warm up 1x 30 2x 40 (8)"', () => {
    const e = ex('Shoulder press machine : warm up 1x 30 2x 40 (8)');
    expect(e.sets).toMatchObject([
      warm(30),
      work(40, { reps: 8 }),
      work(40, { reps: 8 }),
    ]);
  });
  it('lit "échauffement vide 1x 15 …"', () => {
    const e = ex('Shoulder press barre : échauffement vide 1x 15 1x 15 (10-12) 1x 20 (3-4) > dégressive');
    expect(e.sets[0]).toMatchObject(warm(15, { note: 'vide' }));
    expect(e.sets[1]).toMatchObject(work(15, { reps: 10, repsMax: 12 }));
    expect(e.sets[2]).toMatchObject(work(20, { reps: 3, repsMax: 4 }));
    expect(e.sets[3]).toMatchObject({ weight: null, drop: true });
  });
  it('lit "1x chauffe 1x 18 …" comme chauffe', () => {
    const e = ex('Pec fly banc poulie (h6) : 1x chauffe 1x 18 1x 18+ (8-10) 1x 18+ (8-10)');
    expect(e.sets).toMatchObject([
      warm(),
      work(18),
      work(18, { reps: 8, repsMax: 10, note: '+' }),
      work(18, { reps: 8, repsMax: 10, note: '+' }),
    ]);
  });
  it('lit "(échauffement)" et "tempo" finaux', () => {
    const e = ex('Seated leg curl (2-5) : 1x 39 (échauffement) 2x 59 tempo');
    expect(e.sets).toMatchObject([
      warm(39),
      work(59, { tags: ['tempo'] }),
      work(59, { tags: ['tempo'] }),
    ]);
  });
  it('lit "(à monter)", "(aide …)", "(les 2 en tempo)", "(12 unilateral)"', () => {
    expect(ex('Poulie haute V (18) : 2x 54 1x 64 (à monter)').sets[2]?.tags).toEqual(['to_increase']);
    const a = ex('Poulie corde unilatérale (h14) : 1x 18 1x 18 (aide 2 dernières reps) 1x 18 (10)');
    expect(a.sets[1]?.tags).toEqual(['assisted']);
    expect(a.sets[2]).toMatchObject(work(18, { reps: 10 }));
    const b = ex('Lateral raise poulie : 15x 14 (explosif) 1x 18 1x 18 (les 2 en tempo)');
    expect(b.sets[0]).toMatchObject(work(14, { reps: 15, tags: ['explosive'] }));
    expect(b.sets[2]?.tags).toEqual(['tempo']);
    expect(b.sets[2]?.note).toBeNull();
    const c = ex('Leg extension : 1x 52 + 1x 45 (12 unilateral) 1x 45');
    expect(c.sets[1]).toMatchObject(work(45, { reps: 12, tags: ['unilateral'] }));
  });
  it('lit "avec aide" comme tag assisted de la série précédente', () => {
    const e = ex('Seated leg curl (1 petit -2 grand) : 1x 59 1x 59 avec aide 1x 66');
    expect(e.setup).toBe('1 petit -2 grand');
    expect(e.sets).toMatchObject([
      work(59),
      work(59, { tags: ['assisted'] }),
      work(66),
    ]);
  });
  it('lit "bare + paren" ("12 (9)") et mot avant une série ("+ unilateral")', () => {
    const e = ex('Curl pupitre de dos : 1x 14 1x 14 (11) + unilateral 1x 12 (10) 12 (9) supination');
    expect(e.sets).toMatchObject([
      work(14),
      work(14, { reps: 11 }),
      work(12, { reps: 10, tags: ['unilateral'] }),
      work(12, { reps: 9, note: 'supination' }),
    ]);
  });
  it('lit une parenthèse non fermée sans perdre la série', () => {
    const e = ex('Poulie barre haute : 1x 77 (11 1x 77 (11) 1x 68 (10) squeeze');
    expect(e.sets).toMatchObject([
      work(77, { reps: 11 }),
      work(77, { reps: 11 }),
      work(68, { reps: 10, tags: ['squeeze'] }),
    ]);
    expect(e.status).toBe('review');
  });
  it('lit un poids avec unité "18kg" et "/ unilatéral"', () => {
    const e = ex('Prone leg curl : 1x 12 (32) 1x 12 (36) / unilatéral 18kg');
    expect(e.sets[2]).toMatchObject(work(18, { tags: ['unilateral'] }));
  });
  it('lit "3x 73 squeeze"', () => {
    expect(ex('Mollets : 3x 73 squeeze').sets).toMatchObject([
      work(73, { tags: ['squeeze'] }),
      work(73, { tags: ['squeeze'] }),
      work(73, { tags: ['squeeze'] }),
    ]);
  });
  it('signale "2x 7-7 (32) -- descente x10 (39->11)" à vérifier', () => {
    const e = ex('Leg extension : 2x 7-7 (32) -- descente x10 (39->11)');
    expect(e.status).toBe('review');
    expect(e.sets.length).toBeGreaterThanOrEqual(2);
  });
  it('signale une ligne sans série ("??")', () => {
    const e = ex('Haltères banc (h4) : ??');
    expect(e.sets).toHaveLength(0);
    expect(e.status).toBe('review');
  });
});

describe('corrections issues de la relecture des vrais documents', () => {
  it('"15x 39+ 45+ 52+" : les nombres nus reprennent les reps de la série précédente (à vérifier)', () => {
    const e = ex('Hip Adduction : 15x 39+ 45+ 52+');
    expect(e.sets).toMatchObject([
      work(39, { reps: 15, note: '+' }),
      work(45, { reps: 15, note: '+' }),
      work(52, { reps: 15, note: '+' }),
    ]);
    expect(e.status).toBe('review');
  });
  it('la virgule sépare : "2x 50, 54" = 2 séries à 50 puis une à 54 (sans reps)', () => {
    const e = ex('Poulie barre : 2x 50, 54');
    expect(e.sets).toMatchObject([
      work(50, { reps: null }),
      work(50, { reps: null }),
      work(54, { reps: null }),
    ]);
  });
  it('"1x 10 warm up" : le mot-clé placé après la série la marque en chauffe', () => {
    const e = ex('Smith (plate 5) : 1x 10 warm up + 1x 20 1x 20 (10)');
    expect(e.sets).toMatchObject([warm(10), work(20), work(20, { reps: 10 })]);
  });
  it('"2x 40 + iso" : un tag final s’applique à la dernière série', () => {
    const e = ex('Mollet Smith : 2x 40 + iso');
    expect(e.sets).toMatchObject([work(40, { tags: ['iso'] }), work(40, { tags: ['iso'] })]);
    expect(e.notes).toEqual([]);
  });
  it('ne garde pas de note parasite quand seuls des mots-outils accompagnent un tag', () => {
    const e = ex('Butterfly : 1x 66 1x 79 (tempo les 2) 2x 93 (10-12)');
    expect(e.sets[1]).toMatchObject(work(79, { tags: ['tempo'], note: null }));
  });
});

describe('splitGluedExercises', () => {
  it('sépare deux exos collés par " - "', () => {
    const parts = splitGluedExercises(
      '- Hip adduction : warm up + 1x 86 (10-12) 1x 79 (10) - Leg extension : warm up unilateral + 1x x73+ 10x 73+',
    );
    expect(parts).toHaveLength(2);
    expect(parts[1]).toMatch(/^Leg extension :/);
  });
  it('ne coupe pas une ligne normale', () => {
    expect(splitGluedExercises('Seated row : 1x 79 1x 79 (10-12) tempo')).toHaveLength(1);
    expect(splitGluedExercises('Presse oblique : 4x 12 (80) -- 4s descent')).toHaveLength(1);
  });
});

describe('robustesse', () => {
  it('ne lève jamais d’exception, même sur du bruit', () => {
    const noise = ['::::', 'x x x x', '((((', '))))', '1x 2x 3x', '| | |', '> > >', 'a : ~', 'x : x x', '1x (', 'Nom : (1x'];
    for (const n of noise) expect(() => parseExerciseLine(n)).not.toThrow();
  });
});

describe('régressions de performance (ReDoS)', () => {
  it('ne signale la parenthèse non fermée qu’une seule fois', () => {
    const e = parseExerciseLine('Nom : (((((x')!;
    expect(e.warnings.filter((w) => /Unclosed parenthesis/.test(w))).toHaveLength(1);
  });
  it('normalizeText reste linéaire sur de longs blancs', () => {
    const t0 = performance.now();
    normalizeText('a' + ' '.repeat(200000) + 'b');
    expect(performance.now() - t0).toBeLessThan(200);
  });
  it('normalizeText conserve le comportement sur les flèches', () => {
    expect(normalizeText('a->b')).toBe('a > b');
    expect(normalizeText('a   ->   b')).toBe('a > b');
    expect(normalizeText('x45→x40')).toBe('x45 > x40');
  });
});
