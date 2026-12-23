import type { Repo } from '../../data/repo';
import type { BackupState } from '../../domain/backup-reminder';

/** Réglages de l'appareil (table `meta`). Ils ne font pas partie de la sauvegarde : chaque téléphone a les siens. */
export interface Settings {
  /** Chrono de repos : durée en secondes, null = coupé. */
  restSeconds: number | null;
  /** Poids de barre choisis par matériel (calcul des disques). */
  bars: Record<string, number>;
  backup: BackupState;
}

export const REST_CHOICES: readonly number[] = [60, 90, 120, 180, 240];

const KEYS: Record<keyof Settings, string> = { restSeconds: 'restSeconds', bars: 'bars', backup: 'backup' };

export async function loadSettings(repo: Repo): Promise<Settings> {
  const [rest, bars, backup] = await Promise.all([repo.getSetting<unknown>(KEYS.restSeconds, null), repo.getSetting<Record<string, number>>(KEYS.bars, {}), repo.getSetting<BackupState>(KEYS.backup, { lastAt: null, snoozedAt: null })]);
  return { restSeconds: typeof rest === 'number' && rest >= 10 && rest <= 900 ? rest : null, bars, backup };
}

export async function storeSettings(repo: Repo, patch: Partial<Settings>): Promise<void> {
  for (const k of Object.keys(patch) as (keyof Settings)[]) await repo.setSetting(KEYS[k], patch[k]);
}
