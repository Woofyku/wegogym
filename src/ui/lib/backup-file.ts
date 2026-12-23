import { t, tn } from '../../i18n';
import { useStore } from '../store';
import { nowISO, todayISO } from './time';

export function download(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}

/** Télécharge la sauvegarde complète et retient la date, pour le rappel. */
export function useBackup(): () => Promise<void> {
  const { repo, saveSettings, toast } = useStore();
  return async () => {
    const at = nowISO();
    const { json, skippedPhotos } = await repo.exportAll();
    download(new Blob([json], { type: 'application/json' }), `wegogym-backup-${todayISO()}.json`);
    await saveSettings({ backup: { lastAt: at, snoozedAt: null } });
    toast(skippedPhotos > 0 ? tn(skippedPhotos, 'Backup downloaded, without the oldest meal photo', 'Backup downloaded, without the {0} oldest meal photos') : t('Backup downloaded'));
  };
}

/** Demande au téléphone de ne jamais effacer nos données quand il manque de place. */
export async function protectStorage(): Promise<boolean> {
  try {
    return (await navigator.storage?.persisted?.()) || (await navigator.storage?.persist?.()) || false;
  } catch {
    return false;
  }
}
