/**
 * Langue de l'interface. Le texte anglais sert de clé : `t('Add set')`, `t('Set {0}', 3)`.
 * Une clé absente du dictionnaire français ne compile pas. Aucun fichier à télécharger, aucun appel réseau.
 */
import { FR, FR_MESSAGES } from './fr';

export type Lang = 'en' | 'fr';
export type Key = keyof typeof FR;

let current: Lang = 'en';
export const lang = (): Lang => current;
export function setLang(l: Lang): void {
  current = l;
}
export const isLang = (x: unknown): x is Lang => x === 'en' || x === 'fr';
/** Langue du téléphone ; l'anglais pour toutes celles qu'on ne connaît pas. */
export const phoneLang = (tag: string | undefined): Lang => (/^fr\b/i.test(tag ?? '') ? 'fr' : 'en');

/** Un nombre à l'écran : virgule en français. La saisie accepte les deux. */
export const dec = (n: number | string): string => (current === 'fr' ? String(n).replace('.', ',') : String(n));

const fill = (s: string, args: readonly (string | number)[]): string => s.replace(/\{(\d)\}/g, (_, i) => String(args[Number(i)] ?? ''));

/** Traduit un texte de l'interface. Ce qui suit « | » dans une clé précise le sens et ne s'affiche pas. */
export function t(key: Key, ...args: (string | number)[]): string {
  return fill(current === 'fr' ? FR[key] : key.replace(/\|.*$/, ''), args.map((a) => (typeof a === 'number' ? dec(a) : a)));
}

/** Singulier ou pluriel ({0} = le nombre) : en français, 0 et 1 sont au singulier. */
export const tn = (n: number, one: Key, many: Key): string => t(n === 1 || (current === 'fr' && n === 0) ? one : many, n);

const PATTERNS = Object.entries(FR_MESSAGES)
  .filter(([en]) => en.includes('{0}'))
  .map(([en, fr]) => ({ re: new RegExp(`^${en.replace(/[.*+?^$()|[\]\\]/g, '\\$&').replace(/\{\d\}/g, '([\\s\\S]*?)')}$`), fr }));

/** Traduit un message déjà rédigé par la logique de l'appli (erreurs, conseils) ; inconnu, il reste tel quel. */
export function tr(message: string): string {
  if (current === 'en') return message;
  const exact = (FR_MESSAGES as Record<string, string>)[message];
  if (exact) return exact;
  for (const { re, fr } of PATTERNS) {
    const m = re.exec(message);
    if (m) return fill(fr, m.slice(1).map((x) => (FR_MESSAGES as Record<string, string>)[x] ?? (/^\d+\.\d+$/.test(x) ? dec(x) : x)));
  }
  return message;
}
