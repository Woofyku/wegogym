/**
 * Recherche d'exercices : sans accents ni casse, sur le nom ET les alias, tous les mots doivent correspondre.
 * Un schéma « 3x12 », « 4 × 10 » ou « 3x8-10 » tapé par habitude est ignoré (ce n'est pas un nom d'exo).
 * Fonction pure.
 */
import { nameKey } from './names';

const REP_SCHEME = /\b\d+\s*[x×*]\s*\d+(?:\s*[-–]\s*\d+)?\b/gi;

/** Requête nettoyée en mots de recherche (vide = tout afficher). */
export function queryWords(query: string): string[] {
  return nameKey(query.slice(0, 80).replace(REP_SCHEME, ' ')).split(' ').filter(Boolean);
}

/** 0 = nom identique … 4 = alias ; Infinity = pas de correspondance. */
function rank(nameK: string, aliasK: string[], words: string[], full: string): number {
  const hay = [nameK, ...aliasK].join(' | ');
  if (!words.every((w) => hay.includes(w))) return Number.POSITIVE_INFINITY;
  if (nameK === full) return 0;
  if (nameK.startsWith(full)) return 1;
  if (words.every((w) => nameK.split(' ').some((t) => t.startsWith(w)))) return 2;
  if (words.every((w) => nameK.includes(w))) return 3;
  return 4;
}

export function searchExercises<T extends { name: string; aliases: readonly string[] }>(items: readonly T[], query: string): T[] {
  const words = queryWords(query);
  if (words.length === 0) return [...items];
  const full = words.join(' ');
  return items
    .map((it) => ({ it, r: rank(nameKey(it.name), it.aliases.map(nameKey), words, full) }))
    .filter((x) => Number.isFinite(x.r))
    .sort((a, b) => a.r - b.r || a.it.name.localeCompare(b.it.name))
    .map((x) => x.it);
}
