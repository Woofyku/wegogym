import { afterEach, describe, expect, it } from 'vitest';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import ts from 'typescript';
import { FR, FR_MESSAGES } from '../../src/i18n/fr';
import { formatWeight } from '../../src/domain/format';
import { parseWeightInput } from '../../src/ui/lib/inputs';
import { dec, phoneLang, setLang, t, tn, tr, type Key } from '../../src/i18n';
import { newBodyEntry } from '../../src/domain/body';
import { equipmentLabel, muscleLabel } from '../../src/domain/format';
import { exerciseDescription } from '../../src/domain/library-info';
import { STEPS_FR } from '../../src/domain/library-info.fr';
import { LIBRARY } from '../../src/domain/library';
import { ALL_MUSCLES } from '../../src/domain/stats';
import { dayMonth, longDay, monthName, weekdayInitials, weekRange } from '../../src/ui/lib/time';

const SRC = join(__dirname, '..', '..', 'src');
const files = (dir: string): string[] => readdirSync(dir).flatMap((f) => (statSync(join(dir, f)).isDirectory() ? files(join(dir, f)) : /\.tsx?$/.test(f) ? [join(dir, f)] : []));
const holes = (s: string) => [...new Set(s.match(/\{\d\}/g) ?? [])].sort();

afterEach(() => setLang('en'));

describe('dictionnaire', () => {
  it.each([['FR', FR], ['FR_MESSAGES', FR_MESSAGES]])('%s : aucune traduction vide, mêmes valeurs à insérer', (_n, dict) => {
    for (const [en, fr] of Object.entries(dict)) {
      expect(fr.trim(), en).not.toBe('');
      expect(holes(fr), en).toEqual(holes(en));
    }
  });
  it('en anglais le texte est la clé, sans la précision de sens', () => {
    expect(t('Add set')).toBe('Add set');
    expect(t('Back|pad')).toBe('Back');
    expect(t('Exercise {0} of {1}. See the list', 1, 2)).toBe('Exercise 1 of 2. See the list');
  });
  it('en français, un même mot anglais suit son sens', () => {
    setLang('fr');
    expect([t('Back'), t('Back|pad'), t('Back|muscle')]).toEqual(['Retour', 'Dossier', 'Dos']);
    expect(t('Exercise {0} of {1}. See the list', 1, 2)).toBe('Exercice 1 sur 2. Voir la liste');
  });
  it('un nom qui contient {0} ou $& reste tel quel', () => {
    setLang('fr');
    expect(t('Added to {0}', '$& {0}')).toBe('Ajouté à $& {0}');
  });
  it('singulier et pluriel : zéro est au singulier en français seulement', () => {
    const say = (n: number) => tn(n, '{0} set', '{0} sets');
    expect([0, 1, 2].map(say)).toEqual(['0 sets', '1 set', '2 sets']);
    setLang('fr');
    expect([0, 1, 2].map(say)).toEqual(['0 série', '1 série', '2 séries']);
  });
  it('langue du téléphone', () => {
    expect(['fr', 'fr-FR', 'fr-CA', 'FR'].map(phoneLang)).toEqual(['fr', 'fr', 'fr', 'fr']);
    expect(['en-US', 'de', 'fry', '', undefined].map(phoneLang)).toEqual(['en', 'en', 'en', 'en', 'en']);
  });
});

describe('aucun texte oublié', () => {
  /** Textes écrits en dur dans le code, avec leur emplacement. */
  const texts = (file: string) => {
    const sf = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS);
    const jsx: string[] = [];
    const errors: string[] = [];
    const read = (n: ts.Node): string | null => {
      if (ts.isStringLiteral(n) || ts.isNoSubstitutionTemplateLiteral(n)) return n.text;
      if (ts.isTemplateExpression(n)) return n.head.text + n.templateSpans.map((s) => `7${s.literal.text}`).join('');
      return null;
    };
    const walk = (n: ts.Node): void => {
      if (ts.isJsxText(n) && /[A-Za-z]{3}/.test(n.text)) jsx.push(n.text.trim());
      if (ts.isJsxAttribute(n) && n.initializer && ts.isStringLiteral(n.initializer) && n.initializer.text /* alt="" : image décorative */ && ['aria-label', 'placeholder', 'title', 'alt', 'text', 'confirm'].includes(n.name.getText())) jsx.push(n.initializer.text);
      if (ts.isPropertyAssignment(n) && n.name.getText() === 'error') errors.push(read(n.initializer) ?? '');
      if (ts.isCallExpression(n) && n.expression.getText() === 'fail' && n.arguments[0]) errors.push(read(n.arguments[0]) ?? '');
      ts.forEachChild(n, walk);
    };
    walk(sf);
    return { jsx, errors: errors.filter(Boolean) };
  };

  it('interface : tout passe par t()', () => {
    const found = files(join(SRC, 'ui')).flatMap((f) => texts(f).jsx.map((x) => `${relative(SRC, f)}: ${x}`));
    expect(found.filter((x) => !/: (WE GO GYM|Lyfta|Nutri-Score|sk-ant-…|kcal)$/.test(x)) /* noms propres et forme d'une clé */).toEqual([]);
  });
  it('erreurs de la logique : toutes ont un texte français', () => {
    setLang('fr');
    const all = [...files(join(SRC, 'domain')), ...files(join(SRC, 'data'))].flatMap((f) => texts(f).errors);
    expect(all.length).toBeGreaterThan(60);
    // la précision entre parenthèses est facultative : vérifiée avec un vrai message juste après
    expect(all.filter((m) => tr(m) === m && !m.startsWith('Invalid backup'))).toEqual([]);
    expect(tr('Invalid backup (runs.0.date): date impossible.')).toBe('Sauvegarde invalide (runs.0.date) : date impossible.');
    expect(tr('Invalid backup: unknown format.')).toBe('Sauvegarde invalide : unknown format.');
  });
});

describe('contenus en français', () => {
  it('chaque exercice de la bibliothèque a son exécution en français', () => {
    expect(LIBRARY.filter((e) => (STEPS_FR[e.name]?.length ?? 0) < 3).map((e) => e.name)).toEqual([]);
    expect(Object.keys(STEPS_FR).filter((n) => !LIBRARY.some((e) => e.name === n))).toEqual([]);
  });
  it('la fiche suit la langue ; la description de l’utilisateur passe avant', () => {
    const ex = { libraryId: 'lib-squat', description: null };
    expect(exerciseDescription(ex)[0]).toMatch(/^[A-Z].* /);
    const en = exerciseDescription(ex);
    setLang('fr');
    expect(exerciseDescription(ex)).toEqual(STEPS_FR.Squat);
    expect(exerciseDescription(ex)).not.toEqual(en);
    expect(exerciseDescription({ ...ex, description: 'My way' })).toEqual(['My way']);
  });
  it('muscles, matériel et dates', () => {
    expect([muscleLabel('chest'), equipmentLabel(null), dayMonth('2026-03-12'), weekRange('2026-02-23', '2026-03-01')]).toEqual(['Chest', 'To complete', 'Mar 12', 'Feb 23 – Mar 1']);
    setLang('fr');
    expect(ALL_MUSCLES.map(muscleLabel)).toHaveLength(new Set(ALL_MUSCLES.map(muscleLabel)).size);
    expect([muscleLabel('chest'), equipmentLabel('cable'), muscleLabel(null)]).toEqual(['Pecs', 'Poulie', 'À compléter']);
    expect([dayMonth('2026-03-12'), dayMonth('2026-08-01'), weekRange('2026-03-09', '2026-03-15'), weekRange('2026-02-23', '2026-03-01')]).toEqual(['12 mars', '1er août', '9 – 15 mars', '23 févr. – 1 mars']);
    expect([longDay('2025-07-14', '2026-01-01'), monthName('2026-11'), weekdayInitials().join('')]).toEqual(['Lundi 14 juil. 2025', 'Novembre 2026', 'LMMJVSD']);
  });
  it('un message avec une valeur est traduit, valeur comprise', () => {
    setLang('fr');
    const r = newBodyEntry('2026-01-01', { weightKg: null, parts: { arm: 900 } });
    expect(r.ok ? '' : tr(r.error)).toBe('Bras : la mesure doit être entre 5 et 300 cm.');
    expect(tr('Something unknown')).toBe('Something unknown');
    expect(t('Goal' as Key)).toBe('Objectif');
  });
});

describe('décimales', () => {
  afterEach(() => setLang('en'));
  it('virgule en français, point en anglais, et la saisie relit ce qui est affiché', () => {
    expect([dec(22.5), dec(40), formatWeight(133.5), t('{0} kg', 22.5)]).toEqual(['22.5', '40', '133.5', '22.5 kg']);
    setLang('fr');
    expect([dec(22.5), dec(40), formatWeight(133.5), t('{0} kg', 22.5)]).toEqual(['22,5', '40', '133,5', '22,5 kg']);
    for (const w of [1.25, 4.5, 22.5, 100]) expect(parseWeightInput(formatWeight(w))).toBe(w);
  });
});
