/**
 * Disques à mettre de chaque côté de la barre pour obtenir un poids TOTAL (barre comprise).
 * Fonctions pures, calcul en grammes entiers (pas d'erreur d'arrondi sur 1,25 kg).
 */
import type { Equipment } from './types';

/** Disques courants en salle, du plus lourd au plus léger. */
export const PLATES: readonly number[] = [20, 15, 10, 5, 2.5, 1.25];

/** Poids de barre proposés. 0 = seulement les disques (barre guidée contrebalancée). */
export const BARS: readonly number[] = [20, 15, 10, 7.5, 0];

const DEFAULT_BAR: Partial<Record<Equipment, number>> = { barbell: 20, smith: 20, ez_bar: 10 };

/** Barre habituelle du matériel ; null si l'exo ne se charge pas avec une barre. */
export const defaultBar = (e: Equipment | null): number | null => (e ? (DEFAULT_BAR[e] ?? null) : null);

export interface PlateLoad {
  /** Disques d'UN côté, du plus lourd au plus léger. */
  side: number[];
  /** Total réellement obtenu, barre comprise (≤ poids demandé). */
  total: number;
  /** Ce qui manque pour atteindre le poids demandé (0 = pile). */
  missing: number;
}

const g = (kg: number): number => Math.round(kg * 1000);

/** null si le poids demandé est invalide ou plus léger que la barre. */
export function plateLoad(totalKg: number, barKg: number, plates: readonly number[] = PLATES): PlateLoad | null {
  if (!Number.isFinite(totalKg) || !Number.isFinite(barKg) || barKg < 0 || totalKg > 1000 || totalKg <= 0 || totalKg < barKg) return null;
  let rest = Math.floor((g(totalKg) - g(barKg)) / 2);
  const side: number[] = [];
  for (const p of [...plates].sort((a, b) => b - a)) {
    while (p > 0 && rest >= g(p)) {
      side.push(p);
      rest -= g(p);
    }
  }
  const total = g(barKg) + 2 * side.reduce((n, p) => n + g(p), 0);
  return { side, total: total / 1000, missing: (g(totalKg) - total) / 1000 };
}
