import type { ExercisePlayer, PlayerOptions } from '../../player';

/** Violet des muscles, le même que sur les vignettes livrées avec l'appli. */
const accent = (): string => getComputedStyle(document.documentElement).getPropertyValue('--muscle').trim() || '#5b2bff';

export const can3D = (): boolean => 'WebGL2RenderingContext' in window;

/** Seule porte d'entrée du lecteur 3D : chargé à part, il ne lit que les fichiers de l'appli. */
export async function openPlayer(canvas: HTMLCanvasElement, options: Omit<PlayerOptions, 'data' | 'accent'>): Promise<ExercisePlayer> {
  const { ExercisePlayer } = await import('../../player');
  return new ExercisePlayer(canvas, { ...options, data: `${import.meta.env.BASE_URL}models`, accent: accent() });
}
