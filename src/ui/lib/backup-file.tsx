import { useState, type ReactNode } from 'react';
import { t, tn } from '../../i18n';
import { Sheet } from '../components';
import { Icon } from '../icons';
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

/** Chrome refuse de partager un .json : le même contenu part alors en .txt, que la restauration relit aussi. */
const TYPES = [['application/json', 'json'], ['text/plain', 'txt']] as const;
const fileOf = (json: string, [type, ext]: (typeof TYPES)[number]): File => new File([json], `wegogym-backup-${todayISO()}.${ext}`, { type });

function shareType(): (typeof TYPES)[number] | undefined {
  try {
    return TYPES.find((x) => navigator.canShare?.({ files: [fileOf('{}', x)] }));
  } catch {
    return undefined;
  }
}

interface Ready {
  file: File;
  at: string;
  skipped: number;
}

export interface Backup {
  /** Le téléphone sait-il envoyer un fichier à une autre appli ? */
  canSend: boolean;
  busy: boolean;
  /** Ouvre le menu de partage (Drive, iCloud, mail…) ; à défaut, télécharge le fichier. */
  send: () => Promise<void>;
  save: () => Promise<void>;
  /** À afficher dans l'écran : ne sert que si le téléphone exige un second toucher. */
  sheet: ReactNode;
}

/** Sauvegarde complète, envoyée ou téléchargée ; la date est retenue pour le rappel. */
export function useBackup(): Backup {
  const { repo, saveSettings, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const [ready, setReady] = useState<Ready | null>(null);
  const type = shareType();

  const done = async (r: Ready, sent: boolean) => {
    setReady(null);
    await saveSettings({ backup: { lastAt: r.at, snoozedAt: null } });
    const head = t(sent ? 'Backup sent' : 'Backup downloaded');
    toast(r.skipped > 0 ? `${head}, ${tn(r.skipped, 'without the oldest meal photo', 'without the {0} oldest meal photos')}` : head);
  };
  const write = async (r: Ready) => {
    download(r.file, r.file.name);
    await done(r, false);
  };
  const share = async (r: Ready, again: boolean) => {
    try {
      await navigator.share({ files: [r.file] });
    } catch (e) {
      const name = e instanceof DOMException ? e.name : '';
      if (name === 'AbortError') return setReady(null); // menu refermé : rien n'est sauvegardé, le rappel reste
      // préparer le fichier a pris trop longtemps : le téléphone veut un nouveau toucher
      if (name === 'NotAllowedError' && !again) return setReady(r);
      return write(r);
    }
    await done(r, true);
  };
  const run = async (how: 'send' | 'save') => {
    setBusy(true);
    try {
      const at = nowISO();
      const { json, skippedPhotos } = await repo.exportAll();
      const r: Ready = { file: fileOf(json, (how === 'send' && type) || TYPES[0]), at, skipped: skippedPhotos };
      await (how === 'send' && type ? share(r, false) : write(r));
    } finally {
      setBusy(false);
    }
  };
  return {
    canSend: type !== undefined,
    busy,
    send: () => run('send'),
    save: () => run('save'),
    sheet: ready && (
      <Sheet title={t('Your backup is ready')} onClose={() => setReady(null)}>
        <button type="button" className="btn primary big" onClick={() => void share(ready, true)}><Icon name="share" size={20} /> {t('Send it')}</button>
      </Sheet>
    ),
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
