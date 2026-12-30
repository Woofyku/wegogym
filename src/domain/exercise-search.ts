/**
 * Recherche d'exercices : sans accents ni casse, sur le nom, les alias et les noms français, tous les mots doivent correspondre.
 * Le français marche dans les deux langues de l'appli : pluriels, petits mots et une faute de frappe sont tolérés.
 * Un schéma « 3x12 », « 4 × 10 » ou « 3x8-10 » tapé par habitude est ignoré (ce n'est pas un nom d'exo).
 * Fonction pure.
 */
import { LIBRARY } from './library';
import { distance, nameKey } from './names';
import { FRENCH_GEAR, FRENCH_MUSCLE, FRENCH_TERMS } from './search-terms.fr';
import type { Equipment, Muscle } from './types';

const REP_SCHEME = /\b\d+\s*[x×*]\s*\d+(?:\s*[-–]\s*\d+)?\b/gi;

/** Requête nettoyée en mots de recherche (vide = tout afficher). */
export function queryWords(query: string): string[] {
  return nameKey(query.slice(0, 80).replace(REP_SCHEME, ' ')).split(' ').filter(Boolean);
}

/** Petits mots français sans valeur pour la recherche (gardés s'il n'y a rien d'autre). */
const SMALL = new Set(['a', 'au', 'aux', 'avec', 'd', 'de', 'des', 'du', 'en', 'et', 'l', 'la', 'le', 'les', 'sur']);

/** Sans la marque du pluriel ni du féminin : « inclinées » → « incline », « haltères » → « haltere ». */
const stem = (w: string): string => (w.length < 5 || w.endsWith('ss') ? w : w.replace(/s$/, '').replace(/ee$/, 'e'));

interface Searchable {
  name: string;
  aliases: readonly string[];
  id?: string;
  libraryId?: string | null;
  muscle?: Muscle | null;
  equipment?: Equipment | null;
}

/** Noms de la bibliothèque, déjà normalisés : un appareil peut avoir gardé des alias plus anciens. */
const KNOWN: ReadonlyMap<string, readonly string[]> = new Map(
  LIBRARY.map((e) => [e.id, [e.name, ...e.aliases, ...(FRENCH_TERMS[e.name]?.split(',') ?? [])].map(nameKey)]),
);

interface Entry { name: string; others: string[]; tags: string[] }

function entryOf(it: Searchable): Entry {
  const tags = `${it.muscle ? FRENCH_MUSCLE[it.muscle] : ''} ${it.equipment ? FRENCH_GEAR[it.equipment] : ''}`;
  return {
    name: nameKey(it.name),
    others: [...new Set([...it.aliases.map(nameKey), ...(KNOWN.get(it.libraryId ?? it.id ?? '') ?? [])])],
    tags: nameKey(tags).split(' ').filter(Boolean).map(stem),
  };
}

const NONE = Number.POSITIVE_INFINITY;

/** 0 = nom identique, puis début du nom, mots du nom, autres noms, et enfin muscle ou matériel ; Infinity = pas de correspondance. */
function rank({ name, others, tags }: Entry, words: readonly string[], full: string): number {
  if (name === full) return 0;
  if (others.includes(full)) return 0.5;
  if (name.startsWith(full)) return 1;
  if (words.every((w) => name.split(' ').some((t) => t.startsWith(w)))) return 2;
  if (words.every((w) => name.includes(w))) return 3;
  // un autre nom qui contient tous les mots : le plus court est le plus proche de ce qu'on a tapé
  const close = others.filter((o) => words.every((w) => o.includes(w))).map((o) => o.length);
  if (close.length) return 4 + Math.min(...close) / 1000;
  const hay = [name, ...others].join(' | ');
  if (words.every((w) => hay.includes(w))) return 5;
  if (words.every((w) => hay.includes(w) || tags.some((t) => t === w || (w.length > 3 && t.startsWith(w))))) return 6;
  return NONE;
}

/** Une lettre de travers dans un mot d'au moins cinq lettres (« molets »), deux dans un mot long (« devellopé »). */
const slips = (w: string): number => (w.length < 5 ? 0 : w.length < 8 ? 1 : 2);
function near(e: Entry, words: readonly string[]): number {
  const known = [...new Set([e.name, ...e.others].join(' ').split(' ').map(stem).concat(e.tags))];
  return words.every((w) => known.some((k) => k.startsWith(w) || (slips(w) > 0 && Math.abs(k.length - w.length) <= slips(w) && distance(k, w) <= slips(w)))) ? 7 : NONE;
}

export function searchExercises<T extends Searchable>(items: readonly T[], query: string): T[] {
  const typed = queryWords(query);
  if (typed.length === 0) return [...items];
  const useful = typed.filter((w) => !SMALL.has(w));
  const words = (useful.length ? useful : typed).map(stem);
  const full = typed.join(' ');
  const entries = items.map((it) => ({ it, e: entryOf(it) }));
  const pick = (score: (e: Entry) => number): T[] =>
    entries
      .map(({ it, e }) => ({ it, r: score(e) }))
      .filter((x) => x.r !== NONE)
      .sort((a, b) => a.r - b.r || a.it.name.localeCompare(b.it.name))
      .map((x) => x.it);
  const found = pick((e) => rank(e, words, full));
  return found.length ? found : pick((e) => near(e, words));
}
