/** Mesure le temps d'exécution (ms). PERF_FACTOR=3 assouplit les seuils sur une machine lente. */
export const FACTOR = Number(process.env.PERF_FACTOR ?? '1') || 1;

export async function time<T>(fn: () => T | Promise<T>): Promise<{ ms: number; value: T }> {
  const t0 = performance.now();
  const value = await fn();
  return { ms: performance.now() - t0, value };
}

export const budget = (ms: number): number => ms * FACTOR;
