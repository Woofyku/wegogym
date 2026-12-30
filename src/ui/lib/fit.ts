/** Largeur d'une lettre d'Instrument Sans, serrée à −0,05, par rapport au corps. */
const wide = (c: string): number => (/[ilIj.,'’ ]/.test(c) ? 0.26 : /[MW@]/.test(c) ? 0.86 : /[A-Z0-9]/.test(c) ? 0.65 : /[mw]/.test(c) ? 0.78 : 0.52);
const span = (s: string): number => [...s].reduce((n, c) => n + wide(c), 0);

/** Le corps, en pixels, du nom d'une séance : le plus grand qui tient sur la largeur. Un nom court prend toute la place, un nom long passe sur deux lignes. */
export function titleSize(name: string, width: number, most: number, least = 36): number {
  const words = name.trim().split(/\s+/);
  const one = width / span(name.trim() || 'x');
  const two = words.length > 1 ? Math.min(width / Math.max(...words.map(span)), (1.7 * width) / span(name)) : 0;
  return Math.round(Math.max(least, Math.min(most, one), Math.min(most * 0.62, two)));
}
