import type { RankMuscle } from '../domain/rank';

/** La géométrie des badges d'un muscle, livrée avec l'appli : lue une seule fois ; un échec se retente à la visite suivante. */
const files = new Map<RankMuscle, Promise<ArrayBuffer>>();

export function badgeFile(muscle: RankMuscle): Promise<ArrayBuffer> {
  const known = files.get(muscle);
  if (known) return known;
  const file = fetch(`${import.meta.env.BASE_URL}badges/${muscle}.bin`).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.arrayBuffer();
  }).catch((e: unknown) => {
    files.delete(muscle);
    throw e;
  });
  files.set(muscle, file);
  return file;
}
