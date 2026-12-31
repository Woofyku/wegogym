import { useState } from 'react';
import { t } from '../../i18n';
import type { MonthReview } from '../../domain/month';
import { useStore } from '../store';
import { download } from './backup-file';
import { monthImage } from './month-image';

/** Partage l'image du mois ; le téléphone la garde si le partage n'est pas possible. */
export function useShareMonth(r: MonthReview): { share: () => Promise<void>; busy: boolean } {
  const { data, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const share = async (): Promise<void> => {
    setBusy(true);
    try {
      const blob = await monthImage(r, (id) => data.exercises.find((e) => e.id === id)?.name ?? '', data.settings.palette);
      if (!blob) return toast(t('This phone cannot create the image.'), true);
      const file = new File([blob], `wegogym-${r.month}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch((e: unknown) => {
          // fermer la feuille de partage n'est pas une erreur
          if (!(e instanceof DOMException && e.name === 'AbortError')) download(blob, file.name);
        });
      } else {
        download(blob, file.name);
        toast(t('Image downloaded'));
      }
    } finally {
      setBusy(false);
    }
  };
  return { share, busy };
}
