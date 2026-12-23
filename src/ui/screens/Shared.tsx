import { useEffect, useRef } from 'react';
import { t } from '../../i18n';
import { readShot, type Shot } from '../lib/shot';
import { giveRunFile, giveShots, takeShared } from '../lib/shared';
import { useStore } from '../store';

/** Arrivée de « Partager → WE GO GYM » : une photo ouvre une fiche repas, un fichier Strava ouvre l'import des courses. */
export function Shared() {
  const { toast } = useStore();
  const once = useRef(false);
  useEffect(() => {
    if (once.current) return;
    once.current = true;
    void (async () => {
      const files = await takeShared().catch(() => []);
      const photos = files.filter((f) => f.type.startsWith('image/'));
      const other = files.find((f) => !f.type.startsWith('image/'));
      if (photos.length === 0 && other) {
        giveRunFile(other);
        return window.location.replace('#/runs');
      }
      const shots = (await Promise.all(photos.map((f) => readShot(f, true).catch(() => null)))).filter((s): s is Shot => s !== null);
      if (shots.length < Math.max(1, photos.length)) toast(t('This photo could not be read.'), true);
      giveShots(shots);
      window.location.replace('#/meals');
    })();
  }, [toast]);
  return <div className="loading" role="status">WE GO GYM</div>;
}
