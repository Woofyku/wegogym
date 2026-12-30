import type { RankMuscle } from '../domain/rank';
import { badgeModel, dropOldBadges } from './url';

/** La géométrie des badges d'un muscle, livrée avec l'appli : lue une seule fois ; un échec se retente à la visite suivante. */
const files = new Map<RankMuscle, Promise<ArrayBuffer>>();

export function badgeFile(muscle: RankMuscle): Promise<ArrayBuffer> {
  const known = files.get(muscle);
  if (known) return known;
  const file = fetch(badgeModel(muscle)).then((r) => {
    if (!r.ok) throw new Error(String(r.status));
    return r.arrayBuffer();
  }).catch((e: unknown) => {
    files.delete(muscle);
    throw e;
  });
  if (!files.size) void dropOldBadges().catch(() => undefined);
  files.set(muscle, file);
  return file;
}
