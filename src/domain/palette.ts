/**
 * Couleurs. Le crème, le sable et l'encre ne bougent jamais ; on choisit seulement l'accent, celui qui dit où on en est
 * (série en cours, aujourd'hui, muscles qui travaillent). L'orange est écrit à la main ; les autres accents sont
 * déduits de leur teinte, puis foncés ou éclaircis jusqu'à rester lisibles. Fonctions pures.
 */
export const PALETTES = ['orange', 'ochre', 'green', 'turquoise', 'blue', 'violet', 'pink'] as const;
export type PaletteName = (typeof PALETTES)[number];
/** Un accent de la liste, ou sa propre teinte (0 à 359). */
export type Palette = PaletteName | `hue-${number}`;
export const DEFAULT_PALETTE: Palette = 'orange';

/** Ce qui ne change pas d'un accent à l'autre : les mêmes valeurs que `styles.css` (un test le vérifie). */
export const PAPER = {
  light: { bg: '#f3eee3', card: '#fbf8f1', surface2: '#e6dfd0', line: '#ddd5c4', edge: '#a79d89', ink: '#111111', soft: '#4f4a41', btn: '#111111', on: '#f3eee3', off: '#d3c9b5', thumb: '#e6dfd0', panel: '#cdc2ac', panel2: '#dcd3c0', lift: '#111111', onlift: '#f3eee3' },
  dark: { bg: '#0a0a0a', card: '#171717', surface2: '#202020', line: '#262626', edge: '#6a6865', ink: '#f4f2ef', soft: '#a8a5a0', btn: '#f4f2ef', on: '#0a0a0a', off: '#2e2e2e', thumb: '#171717', panel: '#171717', panel2: '#262626', lift: '#4a4744', onlift: '#f4f2ef' },
} as const;

/** L'accent : `ac` s'écrit et se trace, `now` se remplit (texte à l'encre dessus), `rim` cerne un disque plein, `tint` est un fond pâle, `done` dit qu'une série est faite. */
export const TOKENS = ['ac', 'now', 'rim', 'tint', 'done'] as const;
export type Shades = Record<(typeof TOKENS)[number], string>;
export interface Look {
  light: Shades;
  dark: Shades;
  /** Muscles qui travaillent, sur les figures 3D. */
  muscle: string;
}
/** Le texte posé sur l'accent, de jour comme de nuit. */
export const INK = '#111111';

export const ORANGE: Look = {
  light: { ac: '#a3380c', now: '#d9541e', rim: '#8e330c', tint: '#f4dccb', done: '#111111' },
  dark: { ac: '#ecb592', now: '#dd9a72', rim: '#8f5a3b', tint: '#2b211b', done: '#a3c592' },
  muscle: '#f26a00',
};

const HUES: Record<Exclude<PaletteName, 'orange'>, { hue: number; chroma: number }> = {
  ochre: { hue: 80, chroma: 0.15 },
  green: { hue: 145, chroma: 0.13 },
  turquoise: { hue: 192, chroma: 0.11 },
  blue: { hue: 252, chroma: 0.14 },
  violet: { hue: 296, chroma: 0.15 },
  pink: { hue: 356, chroma: 0.17 },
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

/** La nuit, une série faite est vert sauge ; blanche si l'accent est lui-même trop proche de ce vert. */
const SAGE = ORANGE.dark.done;
const APART = 0.12;

function cook(hue: number, chroma: number): Look {
  const { light, dark } = PAPER;
  // la nuit, la même teinte en plus clair et plus doux : rien n'éblouit sur le noir
  const dim = legible([0.74, Math.min(chroma, 0.095), hue], [INK], TEXT, 0.005);
  // un jaune sombre vire au kaki : les teintes chaudes gardent un aplat plus clair
  const sun = Math.max(0, 1 - Math.abs(((hue - 88 + 540) % 360) - 180) / 45);
  const now = legible([0.62 + 0.14 * sun, chroma, hue], [INK], TEXT, 0.005);
  const rim = fromLch([toLch(now)[0] - 0.2, chroma, hue]);
  const pale = { light: fromLch([0.91, 0.035, hue]), dark: fromLch([0.26, 0.022, hue]) };
  return {
    light: { ac: legible([0.52, chroma, hue], [light.bg, light.card, light.surface2, pale.light], TEXT, -0.005), now, rim, tint: pale.light, done: light.btn },
    dark: { ac: legible([0.82, Math.min(chroma, 0.085), hue], [dark.bg, dark.card, dark.surface2, pale.dark], TEXT, 0.005), now: dim, rim: fromLch([toLch(dim)[0] - 0.2, 0.08, hue]), tint: pale.dark, done: gap(dim, SAGE) > APART ? SAGE : dark.btn },
    // plus vif que l'aplat : sur le plâtre éclairé des figures 3D, une couleur éteinte vire au gris
    muscle: fromLch([0.56 + 0.16 * sun, 0.21, hue]),
  };
}

export const hueOf = (p: Palette): number | null => (p.startsWith('hue-') ? Number(p.slice(4)) : null);
export const ownHue = (hue: number): Palette => `hue-${((Math.round(hue) % 360) + 360) % 360}`;

export function readPalette(x: unknown): Palette {
  if (typeof x !== 'string') return DEFAULT_PALETTE;
  if ((PALETTES as readonly string[]).includes(x)) return x as PaletteName;
  return /^hue-(?:\d|[1-9]\d|[12]\d\d|3[0-5]\d)$/.test(x) ? (x as Palette) : DEFAULT_PALETTE;
}

/** Écart entre deux couleurs, pour l'œil (OKLab) : 0 = la même, 0,1 = proches. */
export function gap(a: string, b: string): number {
  const [[l, c, h], [m, d, k]] = [toLch(a), toLch(b)];
  const at = (x: number, deg: number): [number, number] => [x * Math.cos((deg * Math.PI) / 180), x * Math.sin((deg * Math.PI) / 180)];
  const [[p, q], [r, s]] = [at(c, h), at(d, k)];
  return Math.hypot(l - m, p - r, q - s);
}

/** Quand la peau ou un habit porté cache l'accent : un violet qu'aucun tissu ne porte. */
export const SPARE = '#5b2bff';

/** Muscles à la couleur de l'accent ; en violet si la peau ou un habit porté est trop proche pour les voir. */
export function muscleOver(p: Palette, worn: readonly string[]): string {
  const { muscle } = lookOf(p);
  return worn.some((w) => gap(w, muscle) < 0.18) ? SPARE : muscle;
}

const cooked = new Map<Palette, Look>([['orange', ORANGE]]);

/** Toutes les nuances d'un accent. */
export function lookOf(p: Palette): Look {
  const known = cooked.get(p);
  if (known) return known;
  const hue = hueOf(p);
  const { hue: h, chroma } = hue === null ? HUES[p as keyof typeof HUES] : { hue, chroma: 0.15 };
  const made = cook(h, chroma);
  cooked.set(p, made);
  return made;
}
