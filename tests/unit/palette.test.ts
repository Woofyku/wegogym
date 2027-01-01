import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { coverColors, FABRICS, PLAIN, SKINS } from '../../src/domain/outfit';
import { contrast, fromLch, gap, hueOf, INK, lookOf, muscleOver, NIGHT, ORANGE, ownHue, PALETTES, PAPER, readPalette, SPARE, toLch, TOKENS, type Look, type Palette } from '../../src/domain/palette';

const css = readFileSync(join(__dirname, '..', '..', 'src', 'ui', 'styles.css'), 'utf8');
const every: Palette[] = [...PALETTES, ...Array.from({ length: 360 }, (_, i) => ownHue(i))];
const MODES = [['jour', 'light'], ['nuit', 'dark']] as const;

/** Les couples texte / fond qui existent à l'écran et qui dépendent de l'accent. */
const pairs = (look: Look): [string, string, string][] => MODES.flatMap(([mode, m]) => {
  const [s, paper] = [m === 'light' ? look.light : NIGHT, PAPER[m]];
  return [
    ...(['bg', 'card', 'surface2'] as const).map((bg): [string, string, string] => [`${mode} accent/${bg}`, s.ac, paper[bg]]),
    [`${mode} accent/tint`, s.ac, s.tint], [`${mode} encre/tint`, paper.ink, s.tint], [`${mode} texte/aplat`, INK, s.now],
  ] as [string, string, string][];
});

describe('accents', () => {
  it('réglage absent, abîmé, hostile ou d’une version d’avant : orange', () => {
    for (const x of [null, undefined, 3, '', 'red', 'midnight', 'ember', 'hue-', 'hue-360', 'hue--1', 'hue-1.5', 'hue-007', 'hue-12;color:red', '__proto__', {}]) expect(readPalette(x), String(x)).toBe('orange');
    for (const p of every) expect(readPalette(p)).toBe(p);
    expect([ownHue(360), ownHue(-10), ownHue(12.4)]).toEqual(['hue-0', 'hue-350', 'hue-12']);
    expect([hueOf('hue-12'), hueOf('green')]).toEqual([12, null]);
  });

  it('les couleurs du code sont celles de la feuille de styles, jour, nuit et téléphone', () => {
    for (const [mode, m] of MODES) {
      for (const [k, v] of Object.entries(PAPER[m])) expect(css.split(`\n  --${k}: ${v};`).length + css.split(`\n    --${k}: ${v};`).length - 2, `${mode} ${k}`).toBe(1);
    }
    for (const k of TOKENS) {
      expect(css.split(`\n  --${k}: var(--l-${k}, ${ORANGE.light[k]});`).length - 1, `jour ${k}`).toBe(1);
      expect(css.split(`\n  --${k}: ${NIGHT[k]};`).length - 1, `nuit ${k}`).toBe(1);
    }
    expect(css).toContain(`\n  --play: var(--d-play, ${ORANGE.play});`);
  });

  it('l’accueil est en crème foncé, quel que soit l’accent', () => {
    expect(css).toMatch(/\.top\.hero, \.top\.band \{[^}]*background: var\(--panel\);/);
    expect(css).not.toMatch(/--panel2?: [^;]*var\(--(l|d)-/);
  });

  it('OKLCH : l’aller-retour rend la même couleur, et une couleur impossible reste une couleur', () => {
    for (const s of [ORANGE.light, NIGHT, { play: ORANGE.play }, PAPER.light, PAPER.dark]) for (const hex of Object.values(s)) expect(fromLch(toLch(hex))).toBe(hex);
    for (const l of [-1, 0, 0.3, 0.7, 1, 2]) for (const h of [0, 120, 264, 359]) expect(fromLch([l, 0.4, h])).toMatch(/^#[0-9a-f]{6}$/);
    expect(contrast('#ffffff', '#000000')).toBeCloseTo(21, 5);
  });

  it('le crème et l’encre se lisent partout (4,5), de jour comme de nuit', () => {
    const bad = MODES.flatMap(([mode, m]) => {
      const p = PAPER[m];
      const on = (['bg', 'card', 'surface2', 'panel', 'panel2'] as const).flatMap((bg) => [[`ink/${bg}`, p.ink, p[bg]], [`soft/${bg}`, p.soft, p[bg]]]);
      return [...on, ['on/btn', p.on, p.btn], ['onlift/lift', p.onlift, p.lift]].filter(([, a, b]) => contrast(a!, b!) < 4.5).map(([what]) => `${mode} ${what}`);
    });
    expect(bad).toEqual([]);
  });

  it('tout texte reste lisible (4,5) dans les 7 accents et les 360 teintes, de jour comme de nuit', () => {
    const bad = every.flatMap((p) => pairs(lookOf(p)).filter(([, a, b]) => contrast(a, b) < 4.5).map(([what, a, b]) => `${p} ${what} ${contrast(a, b).toFixed(2)}`));
    expect(bad).toEqual([]);
  });

  it('en cours, fait et à venir ne se confondent jamais', () => {
    for (const p of every) for (const [mode, m] of MODES) {
      const { now } = m === 'light' ? lookOf(p).light : NIGHT;
      const { done } = PAPER[m];
      expect(contrast(done, PAPER[m].on), `${p} ${mode} texte sur fait`).toBeGreaterThan(4.5);
      expect(gap(now, PAPER[m].lift), `${p} ${mode} soulevé`).toBeGreaterThan(0.12);
      expect(gap(now, done), `${p} ${mode} fait`).toBeGreaterThan(0.12);
      expect(gap(now, PAPER[m].off), `${p} ${mode} à venir`).toBeGreaterThan(0.12);
      expect(gap(now, PAPER[m].bg), `${p} ${mode} fond`).toBeGreaterThan(0.12);
    }
  });

  it('la nuit, la couleur ne sert qu’à lancer et aux muscles : elle ressort du noir, sans jamais être vive', () => {
    for (const p of every) {
      const { play } = lookOf(p);
      expect(contrast(play, INK), `${p} icône dessus`).toBeGreaterThan(4.5);
      expect(contrast(play, PAPER.dark.card), `${p} sur une carte`).toBeGreaterThan(4.5);
      expect(gap(play, PAPER.dark.ink), `${p} n’est pas blanc`).toBeGreaterThan(0.12);
      expect(toLch(play)[1], `${p} reste doux`).toBeLessThan(0.1);
    }
    const night = css.slice(css.indexOf(':root[data-night] {'), css.indexOf('}', css.indexOf(':root[data-night] {')));
    expect(night.match(/var\(--d-[a-z]+/g)).toEqual(['var(--d-play']);
  });

  it('les accents de la liste se distinguent entre eux', () => {
    for (const a of PALETTES) for (const b of PALETTES) if (a !== b) expect(gap(lookOf(a).light.now, lookOf(b).light.now), `${a} ${b}`).toBeGreaterThan(0.08);
  });

  it('les muscles se voient toujours, quels que soient la peau et les habits', () => {
    expect(muscleOver('orange', coverColors(PLAIN))).toBe(ORANGE.muscle);
    expect(muscleOver('green', coverColors(PLAIN))).toBe(lookOf('green').muscle);
    expect(muscleOver('green', coverColors({ ...PLAIN, top: 'tee', topColor: 'green' }))).toBe(SPARE);
    // un habit pas porté ne compte pas
    expect(muscleOver('green', coverColors({ ...PLAIN, topColor: 'green', bottomColor: 'green' }))).toBe(lookOf('green').muscle);
    const pale: string[] = [];
    for (const p of every) for (const skin of SKINS) for (const color of FABRICS) {
      const worn = coverColors({ ...PLAIN, skin, top: 'tee', topColor: color, bottom: 'shorts', bottomColor: color });
      const muscle = muscleOver(p, worn);
      for (const w of worn) if (gap(muscle, w) < 0.18) pale.push(`${p} ${skin} ${color} ${gap(muscle, w).toFixed(2)}`);
    }
    expect(pale).toEqual([]);
  });
});
