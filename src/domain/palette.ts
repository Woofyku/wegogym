/**
 * Thèmes de couleurs. « Midnight » (graphite et violet) est écrit à la main ; les autres en sont déduits : mêmes
 * clartés, autre teinte, puis chaque couleur est foncée ou éclaircie jusqu'à rester lisible. Fonctions pures.
 */
export const PALETTES = ['midnight', 'ocean', 'lagoon', 'forest', 'ember', 'rose', 'graphite'] as const;
export type PaletteName = (typeof PALETTES)[number];
/** Un thème de la liste, ou sa propre teinte (0 à 359). */
export type Palette = PaletteName | `hue-${number}`;

export const TOKENS = ['bg', 'card', 'surface2', 'line', 'edge', 'ink', 'soft', 'ac', 'btn', 'tint', 'off', 'thumb', 'hero', 'hero2', 'panel', 'panel2'] as const;
type Token = (typeof TOKENS)[number];
export type Shades = Record<Token, string>;
export interface Look {
  light: Shades;
  dark: Shades;
  /** Sur les plaques sombres, de jour comme de nuit. */
  top: { soft: string; ac: string; mark: string };
  /** Muscles qui travaillent, sur les figures 3D. */
  muscle: string;
}

/** Les mêmes valeurs que `styles.css` (un test le vérifie). */
export const MIDNIGHT: Look = {
  light: { bg: '#ffffff', card: '#ffffff', surface2: '#f1f3f6', line: '#e4e6ea', edge: '#c3c7cf', ink: '#17191e', soft: '#565c68', ac: '#5b3fe8', btn: '#5b3fe8', tint: '#f0edff', off: '#dfe2e7', thumb: '#e3e7ed', hero: '#2c2f36', hero2: '#454a55', panel: '#141a45', panel2: '#232a63' },
  dark: { bg: '#121419', card: '#1b1e25', surface2: '#272b34', line: '#2a2e37', edge: '#5d6371', ink: '#ffffff', soft: '#abafbb', ac: '#bdb1ff', btn: '#6a4df5', tint: '#2b2a45', off: '#2e333d', thumb: '#262a33', hero: '#474d5a', hero2: '#575d6b', panel: '#1a1d33', panel2: '#2b2f4c' },
  top: { soft: '#d3d6dd', ac: '#d9d2ff', mark: '#a996ff' },
  muscle: '#5b2bff',
};

interface Recipe {
  /** Teinte de l'accent, et sa vivacité. */
  hue: number;
  chroma: number;
  /** Teinte des fonds, des textes et des plaques ; vivacité par rapport à Midnight. */
  base: number;
  depth: number;
  /** Teinte des muscles, si ce n'est pas celle de l'accent. */
  muscle?: number;
}
const RECIPES: Record<Exclude<PaletteName, 'midnight'>, Recipe> = {
  ocean: { hue: 256, chroma: 0.2, base: 258, depth: 0.9 },
  lagoon: { hue: 195, chroma: 0.12, base: 212, depth: 0.7 },
  forest: { hue: 152, chroma: 0.15, base: 160, depth: 0.65 },
  ember: { hue: 45, chroma: 0.18, base: 50, depth: 0.12 },
  rose: { hue: 352, chroma: 0.21, base: 340, depth: 0.8 },
  graphite: { hue: 270, chroma: 0, base: 270, depth: 0.06, muscle: 45 },
};

type Lch = readonly [l: number, c: number, h: number];
type Rgb = readonly [number, number, number];

const linear = (v: number): number => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const curved = (v: number): number => (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055);
const parse = (hex: string): Rgb => [1, 3, 5].map((i) => linear(parseInt(hex.slice(i, i + 2), 16) / 255)) as unknown as Rgb;

/** OKLCH : une teinte tourne sans changer la clarté perçue (matrices de Björn Ottosson). */
export function toLch(hex: string): Lch {
  const [r, g, b] = parse(hex);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const d = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, Math.hypot(a, d), ((Math.atan2(d, a) * 180) / Math.PI + 360) % 360];
}

function toRgb([L, c, h]: Lch): Rgb {
  const [a, b] = [c * Math.cos((h * Math.PI) / 180), c * Math.sin((h * Math.PI) / 180)];
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}

/** La couleur la plus vive que l'écran sait montrer, à cette clarté et cette teinte. */
export function fromLch([L, c, h]: Lch): string {
  const l = Math.min(1, Math.max(0, L));
  let rgb = toRgb([l, c, h]);
  for (let k = c; rgb.some((v) => v < -0.0005 || v > 1.0005) && k > 0; ) rgb = toRgb([l, (k = Math.max(0, k - 0.004)), h]);
  return `#${rgb.map((v) => Math.round(curved(Math.min(1, Math.max(0, v))) * 255).toString(16).padStart(2, '0')).join('')}`;
}

/** La nuance la plus vive d'une teinte : sur la peau claire et éclairée des figures 3D, une couleur éteinte vire au gris. */
function vivid(hue: number): string {
  const all = Array.from({ length: 31 }, (_, i) => fromLch([0.45 + i / 100, 0.4, hue]));
  return all.reduce((best, hex) => (toLch(hex)[1] > toLch(best)[1] ? hex : best));
}

/** Contraste WCAG, de 1 à 21. */
export function contrast(a: string, b: string): number {
  const [x, y] = [a, b].map((hex) => { const [r, g, l] = parse(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * l + 0.05; }) as [number, number];
  return Math.max(x, y) / Math.min(x, y);
}

/** Part de `lch` et change la clarté pas à pas jusqu'à être lisible sur tous les `on`. */
function legible([l, c, h]: Lch, on: readonly string[], ratio: number, step: number): string {
  let hex = fromLch([l, c, h]);
  for (let k = l + step; k > 0.05 && k < 1 && on.some((o) => contrast(hex, o) < ratio); k += step) hex = fromLch([k, c, h]);
  return hex;
}

/** Un peu plus que le minimum (4,5) : l'arrondi d'un pixel ne le fait pas passer dessous. */
const TEXT = 4.6;

function cook({ hue, chroma, base, depth, muscle }: Recipe): Look {
  const turn = (hex: string): string => { const [l, c] = toLch(hex); return fromLch([l, c * depth, base]); };
  // les plaques et les titres de Midnight sont presque gris : ailleurs, ils prennent franchement la teinte du thème
  const steep = (hex: string, c: number): string => { const [l, own] = toLch(hex); return fromLch([l, Math.max(own, c) * depth, base]); };
  const turned = (s: Shades): Shades => ({ ...(Object.fromEntries(TOKENS.map((k) => [k, turn(s[k])])) as Shades), hero: steep(s.hero, 0.05), hero2: steep(s.hero2, 0.05), thumb: steep(s.thumb, 0.014) });
  const at = (hex: string, c = chroma): string => fromLch([toLch(hex)[0], c, hue]);
  const [light, dark] = [turned(MIDNIGHT.light), turned(MIDNIGHT.dark)];
  const soft = Math.min(chroma, 0.09);

  light.tint = at(MIDNIGHT.light.tint, Math.min(chroma, 0.03));
  light.ink = steep(MIDNIGHT.light.ink, 0.04);
  light.soft = legible(toLch(light.soft), [light.bg, light.surface2, light.tint, light.thumb], TEXT, -0.005);
  light.btn = legible([chroma ? 0.62 : 0.48, chroma, hue], [light.bg, light.surface2, light.tint], TEXT, -0.005);
  // sans teinte, seul le noir se distingue du gris des textes
  light.ac = chroma ? light.btn : light.ink;

  dark.tint = at(MIDNIGHT.dark.tint, Math.min(chroma, 0.045));
  dark.soft = legible(toLch(dark.soft), [dark.bg, dark.card, dark.surface2, dark.tint], TEXT, 0.005);
  dark.ac = legible([chroma ? 0.8 : 0.93, soft, hue], [dark.bg, dark.card, dark.surface2, dark.tint], TEXT, 0.005);
  dark.btn = legible([chroma ? 0.62 : 0.5, chroma, hue], ['#ffffff'], TEXT, -0.005);

  const heads = [light.hero, light.hero2, dark.hero, dark.hero2];
  return {
    light,
    dark,
    top: {
      soft: legible(toLch(turn(MIDNIGHT.top.soft)), heads, TEXT, 0.005),
      ac: legible([0.88, Math.min(chroma, 0.07), hue], heads, TEXT, 0.005),
      mark: legible([chroma ? 0.75 : 0.8, Math.min(chroma, 0.15), hue], heads, 3, 0.005),
    },
    muscle: vivid(muscle ?? hue),
  };
}

export const hueOf = (p: Palette): number | null => (p.startsWith('hue-') ? Number(p.slice(4)) : null);
export const ownHue = (hue: number): Palette => `hue-${((Math.round(hue) % 360) + 360) % 360}`;

export function readPalette(x: unknown): Palette {
  if (typeof x !== 'string') return 'midnight';
  if ((PALETTES as readonly string[]).includes(x)) return x as PaletteName;
  return /^hue-(?:\d|[1-9]\d|[12]\d\d|3[0-5]\d)$/.test(x) ? (x as Palette) : 'midnight';
}

/** Écart entre deux couleurs, pour l'œil (OKLab) : 0 = la même, 0,1 = proches. */
export function gap(a: string, b: string): number {
  const [[l, c, h], [m, d, k]] = [toLch(a), toLch(b)];
  const at = (x: number, deg: number): [number, number] => [x * Math.cos((deg * Math.PI) / 180), x * Math.sin((deg * Math.PI) / 180)];
  const [[p, q], [r, s]] = [at(c, h), at(d, k)];
  return Math.hypot(l - m, p - r, q - s);
}

/** Muscles à la couleur du thème ; en violet si la peau ou un habit porté est trop proche pour les voir. */
export function muscleOver(p: Palette, worn: readonly string[]): string {
  const { muscle } = lookOf(p);
  return worn.some((w) => gap(w, muscle) < 0.18) ? MIDNIGHT.muscle : muscle;
}

const cooked = new Map<Palette, Look>([['midnight', MIDNIGHT]]);

/** Toutes les couleurs d'un thème. */
export function lookOf(p: Palette): Look {
  const known = cooked.get(p);
  if (known) return known;
  const hue = hueOf(p);
  // un bleu nuit tourné vers le jaune ferait un brun sale : les teintes chaudes gardent un fond presque neutre
  const warm = hue === null ? 0 : Math.max(0, 1 - Math.abs(((hue - 75 + 540) % 360) - 180) / 70);
  const made = cook(hue === null ? RECIPES[p as keyof typeof RECIPES] : { hue, chroma: 0.19, base: hue, depth: 0.8 - 0.62 * warm });
  cooked.set(p, made);
  return made;
}
