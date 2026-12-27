/** L'affiche de l'accueil : la figure et sa pile d'exos laissent toujours le bouton « Démarrer » visible. */

export const FIGURE_MAX = 330;
const FIGURE_MIN = 180;
/** En dessous, on montre un exo de moins plutôt que de rapetisser encore la figure. */
const FIGURE_NICE = 230;
const ROWS_MIN = 4;
/** Une plaque et son intervalle ; un nom sur deux lignes en prend un peu plus. */
const ROW = 52;
/** Barre du haut, haut de la pile, bouton, barre du bas et un peu d'air. */
const REST = 62 + 12 + 78 + 60 + 10;

export interface PosterFit {
  /** Côté de l'image de la figure, en pixels. */
  figure: number;
  /** Plaques affichées, « + N exos » compris. */
  rows: number;
}

/**
 * @param tall hauteur de l'écran
 * @param above hauteur prise par le titre et la ligne sous lui, avant la tête de la figure
 * @param body part de l'image occupée par la figure, de la tête aux pieds
 * @param count exos de la séance
 */
export function fitPoster(tall: number, above: number, body: number, count: number, rowsMax: number): PosterFit {
  let rows = Math.min(count, rowsMax);
  const figure = () => (tall - REST - above - rows * ROW) / Math.max(body, 0.3);
  while (rows > ROWS_MIN && figure() < FIGURE_NICE) rows -= 1;
  return { figure: Math.round(Math.min(FIGURE_MAX, Math.max(FIGURE_MIN, figure()))), rows };
}
