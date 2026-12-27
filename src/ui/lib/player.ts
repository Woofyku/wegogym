import type { ExercisePlayer, PlayerOptions } from '../../player';

export const can3D = (): boolean => 'WebGL2RenderingContext' in window;

/** Seule porte d'entrée du lecteur 3D : chargé à part, il ne lit que les fichiers de l'appli. */
export async function openPlayer(canvas: HTMLCanvasElement, options: Omit<PlayerOptions, 'data'>): Promise<ExercisePlayer> {
  const { ExercisePlayer } = await import('../../player');
  return new ExercisePlayer(canvas, { ...options, data: `${import.meta.env.BASE_URL}models` });
}
