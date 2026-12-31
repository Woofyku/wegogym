/** La tenue du mannequin 3D : tête, peau, habits, accessoires. Fonctions pures. */
export const HEADS = ['horse', 'black', 'white', 'golden', 'zebra', 'unicorn', 'sealion', 'crowbar', 'chicken', 'human'] as const;
export const SKINS = ['stone', 'light', 'tan', 'brown', 'dark', 'gold', 'green'] as const;
export const TOPS = ['none', 'tank', 'tee', 'long'] as const;
export const BOTTOMS = ['none', 'shorts', 'joggers'] as const;
export const SHOES = ['none', 'low', 'high'] as const;
export const HATS = ['none', 'cap', 'headband', 'crown'] as const;
export const EXTRAS = ['glasses', 'chain', 'belt', 'wrists', 'gloves', 'knees'] as const;
/** Pas de violet : c'est la couleur des muscles quand l'accent se confond avec le tissu (`muscleOver`). */
export const FABRICS = ['black', 'white', 'grey', 'navy', 'blue', 'green', 'yellow', 'orange', 'red', 'pink'] as const;

/** Teintes des tissus et des peaux : les mêmes sur le modèle et sur les pastilles du choix. */
export const FABRIC_COLOR: Record<(typeof FABRICS)[number], number> = {
  black: 0x23242c, white: 0xf4f4f6, grey: 0x8d93a1, navy: 0x1f2c6b, blue: 0x2f8fe8, green: 0x1f9d55, yellow: 0xf2c230, orange: 0xea6a26, red: 0xcf2f3c, pink: 0xee7fb6,
};
export const SKIN_COLOR: Record<(typeof SKINS)[number], number> = {
  stone: 0xdcd6ca, light: 0xf0c9ae, tan: 0xd19f77, brown: 0x97664a, dark: 0x5c3d31, gold: 0xf0b93a, green: 0x7fae4e,
};
export const hex = (color: number): string => `#${color.toString(16).padStart(6, '0')}`;

export type Head = (typeof HEADS)[number];
export type SkinTone = (typeof SKINS)[number];
export type Top = (typeof TOPS)[number];
export type Bottom = (typeof BOTTOMS)[number];
export type Shoes = (typeof SHOES)[number];
export type Hat = (typeof HATS)[number];
export type Extra = (typeof EXTRAS)[number];
export type Fabric = (typeof FABRICS)[number];

export interface Outfit {
  head: Head;
  skin: SkinTone;
  top: Top;
  topColor: Fabric;
  bottom: Bottom;
  bottomColor: Fabric;
  shoes: Shoes;
  shoesColor: Fabric;
  hat: Hat;
  hatColor: Fabric;
  extras: Extra[];
}

/** Le mannequin d'origine : tête de cheval, rien d'autre. */
export const PLAIN: Outfit = {
  head: 'horse', skin: 'stone', top: 'none', topColor: 'black', bottom: 'none', bottomColor: 'black',
  shoes: 'none', shoesColor: 'white', hat: 'none', hatColor: 'black', extras: [],
};

const one = <T extends string>(all: readonly T[], x: unknown, fallback: T): T => (all.includes(x as T) ? (x as T) : fallback);

/** Relit une tenue enregistrée : tout ce qui est inconnu reprend la valeur d'origine. */
export function readOutfit(x: unknown): Outfit {
  const o = (typeof x === 'object' && x !== null ? x : {}) as Record<string, unknown>;
  return {
    head: one(HEADS, o.head, PLAIN.head),
    skin: one(SKINS, o.skin, PLAIN.skin),
    top: one(TOPS, o.top, PLAIN.top),
    topColor: one(FABRICS, o.topColor, PLAIN.topColor),
    bottom: one(BOTTOMS, o.bottom, PLAIN.bottom),
    bottomColor: one(FABRICS, o.bottomColor, PLAIN.bottomColor),
    shoes: one(SHOES, o.shoes, PLAIN.shoes),
    shoesColor: one(FABRICS, o.shoesColor, PLAIN.shoesColor),
    hat: one(HATS, o.hat, PLAIN.hat),
    hatColor: one(FABRICS, o.hatColor, PLAIN.hatColor),
    extras: Array.isArray(o.extras) ? EXTRAS.filter((e) => (o.extras as unknown[]).includes(e)) : [],
  };
}

export const toggleExtra = (o: Outfit, e: Extra): Outfit => ({ ...o, extras: EXTRAS.filter((x) => (x === e ? !o.extras.includes(e) : o.extras.includes(x))) });

/** Ce qui se voit vraiment : la couleur d'un habit absent ne compte pas. Sert de nom aux vignettes gardées. */
export function outfitKey(o: Outfit): string {
  const worn = (kind: string, color: Fabric): string => (kind === 'none' ? '-' : `${kind}.${color}`);
  return [o.head, o.skin, worn(o.top, o.topColor), worn(o.bottom, o.bottomColor), worn(o.shoes, o.shoesColor), worn(o.hat, o.hatColor), o.extras.join('.') || '-'].join('_');
}

/** Couleurs sous lesquelles les muscles se voient : la peau, le haut et le bas. */
export const coverColors = (o: Outfit): string[] => [SKIN_COLOR[o.skin], ...(o.top === 'none' ? [] : [FABRIC_COLOR[o.topColor]]), ...(o.bottom === 'none' ? [] : [FABRIC_COLOR[o.bottomColor]])].map(hex);

export const isPlain = (o: Outfit): boolean => outfitKey(o) === outfitKey(PLAIN);

/** Une tenue au hasard ; `random` rend un nombre de 0 à 1 exclu. */
export function randomOutfit(random: () => number): Outfit {
  const pick = <T>(all: readonly T[]): T => all[Math.min(all.length - 1, Math.floor(random() * all.length))]!;
  return {
    head: pick(HEADS), skin: pick(SKINS),
    top: pick(TOPS), topColor: pick(FABRICS),
    bottom: pick(BOTTOMS.slice(1)), bottomColor: pick(FABRICS),
    shoes: pick(SHOES.slice(1)), shoesColor: pick(FABRICS),
    hat: pick(HATS), hatColor: pick(FABRICS),
    extras: EXTRAS.filter(() => random() < 0.35),
  };
}
