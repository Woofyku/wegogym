import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { coverColors, FABRICS, PLAIN, SKINS } from '../../src/domain/outfit';
import { contrast, fromLch, gap, hueOf, lookOf, MIDNIGHT, muscleOver, ownHue, PALETTES, readPalette, toLch, TOKENS, type Look, type Palette } from '../../src/domain/palette';

const css = readFileSync(join(__dirname, '..', '..', 'src', 'ui', 'styles.css'), 'utf8');
const every: Palette[] = [...PALETTES, ...Array.from({ length: 360 }, (_, i) => ownHue(i))];

/** Les couples texte / fond qui existent à l'écran. */
function pairs({ light, dark, top }: Look): [string, string, string][] {
  const out: [string, string, string][] = [];
  for (const [mode, s] of [['jour', light], ['nuit', dark]] as const) {
    for (const bg of ['bg', 'card', 'surface2', 'tint'] as const) for (const fg of ['ink', 'soft', 'ac'] as const) out.push([`${mode} ${fg}/${bg}`, s[fg], s[bg]]);
    out.push([`${mode} blanc/btn`, '#ffffff', s.btn]);
    for (const h of ['hero', 'hero2', 'panel', 'panel2'] as const) out.push([`${mode} blanc/${h}`, '#ffffff', s[h]], [`${mode} haut doux/${h}`, top.soft, s[h]], [`${mode} haut accent/${h}`, top.ac, s[h]]);
  }
  return out;
}

describe('thèmes de couleurs', () => {
  it('réglage absent, abîmé ou hostile : Midnight', () => {
    for (const x of [null, undefined, 3, '', 'red', 'hue-', 'hue-360', 'hue--1', 'hue-1.5', 'hue-007', 'hue-12;color:red', '__proto__', {}]) expect(readPalette(x), String(x)).toBe('midnight');
    for (const p of every) expect(readPalette(p)).toBe(p);
    expect([ownHue(360), ownHue(-10), ownHue(12.4)]).toEqual(['hue-0', 'hue-350', 'hue-12']);
    expect([hueOf('hue-12'), hueOf('forest')]).toEqual([12, null]);
  });

  it('les valeurs de Midnight sont celles de la feuille de styles, jour, nuit et téléphone', () => {
    for (const k of TOKENS) {
      expect(css.split(`--${k}: var(--l-${k}, ${MIDNIGHT.light[k]});`).length - 1, `jour ${k}`).toBe(1);
      expect(css.split(`--${k}: var(--d-${k}, ${MIDNIGHT.dark[k]});`).length - 1, `nuit ${k}`).toBe(2);
    }
    for (const k of ['soft', 'ac', 'mark'] as const) expect(css).toContain(`var(--t-${k}, ${MIDNIGHT.top[k]})`);
  });

  it('OKLCH : l’aller-retour rend la même couleur, et une couleur impossible reste une couleur', () => {
    for (const s of [MIDNIGHT.light, MIDNIGHT.dark]) for (const hex of Object.values(s)) expect(fromLch(toLch(hex))).toBe(hex);
    for (const l of [-1, 0, 0.3, 0.7, 1, 2]) for (const h of [0, 120, 264, 359]) expect(fromLch([l, 0.4, h])).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('tout texte reste lisible (4,5) dans les 7 thèmes et les 360 teintes, de jour comme de nuit', () => {
    const bad = every.flatMap((p) => pairs(lookOf(p)).filter(([, a, b]) => contrast(a, b) < 4.5).map(([what, a, b]) => `${p} ${what} ${contrast(a, b).toFixed(2)}`));
    expect(bad).toEqual([]);
  });

  it('une barre pleine se distingue d’une barre vide, et le violet des plaques de fonte', () => {
    for (const p of every) for (const s of [lookOf(p).light, lookOf(p).dark]) {
      expect(gap(s.btn, s.off), p).toBeGreaterThan(0.12);
      expect(gap(s.btn, s.hero), p).toBeGreaterThan(p === 'graphite' ? 0.07 : 0.12); // Graphite n'a pas de couleur vive
    }
  });

  it('les thèmes de la liste se distinguent entre eux', () => {
    for (const a of PALETTES) for (const b of PALETTES) if (a !== b) expect(gap(lookOf(a).light.btn, lookOf(b).light.btn), `${a} ${b}`).toBeGreaterThan(0.08);
  });

  it('les muscles se voient toujours, quels que soient la peau et les habits', () => {
    expect(muscleOver('midnight', coverColors(PLAIN))).toBe(MIDNIGHT.muscle);
    expect(muscleOver('forest', coverColors(PLAIN))).toBe(lookOf('forest').muscle);
    expect(muscleOver('forest', coverColors({ ...PLAIN, top: 'tee', topColor: 'green' }))).toBe(MIDNIGHT.muscle);
    // un habit pas porté ne compte pas
    expect(muscleOver('forest', coverColors({ ...PLAIN, topColor: 'green', bottomColor: 'green' }))).toBe(lookOf('forest').muscle);
    const pale: string[] = [];
    for (const p of every) for (const skin of SKINS) for (const color of FABRICS) {
      const worn = coverColors({ ...PLAIN, skin, top: 'tee', topColor: color, bottom: 'shorts', bottomColor: color });
      const muscle = muscleOver(p, worn);
      for (const w of worn) if (gap(muscle, w) < 0.18) pale.push(`${p} ${skin} ${color} ${gap(muscle, w).toFixed(2)}`);
    }
    expect(pale).toEqual([]);
  });
});
