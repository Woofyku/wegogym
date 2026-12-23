import { photoTakenAt } from '../../domain/media';
import { shrinkPhoto } from './photo';

const DAY = 86_400_000;

export interface Shot {
  bytes: Uint8Array;
  /** Quand la photo a été prise, si elle vient de la galerie et date de moins d'une semaine. */
  at: Date;
}

/** Photo prête pour une fiche repas. `old` : elle existait déjà, on retrouve quand elle a été prise. */
export async function readShot(file: File, old: boolean): Promise<Shot> {
  const bytes = await shrinkPhoto(file);
  if (!old) return { bytes, at: new Date() };
  const at = photoTakenAt(new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer())) ?? new Date(file.lastModified);
  const age = Date.now() - at.getTime();
  return { bytes, at: age > 0 && age < 7 * DAY ? at : new Date() };
}
