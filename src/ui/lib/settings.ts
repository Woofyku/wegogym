import { looksLikeKey } from '../../data/claude';
import { friendToken } from '../../data/backup';
import type { Repo } from '../../data/repo';
import { FRIENDS_MAX } from '../../domain/friends';
import { AI_MODELS, type AiModel } from '../../domain/meal-ai';
import { isLang, phoneLang, setLang, type Lang } from '../../i18n';
import { readDrive, type DriveState } from '../../domain/cloud';
import type { BackupState } from '../../domain/backup-reminder';
import { readGyms, type Gyms } from '../../domain/gyms';
import { readLayout, type HomeLayout } from '../../domain/home-layout';
import { readOutfit, type Outfit } from '../../domain/outfit';
import { lookOf, readPalette, TOKENS, type Palette } from '../../domain/palette';

/** Réglages de l'appareil (table `meta`). Ils ne font pas partie de la sauvegarde : chaque téléphone a les siens. */
export interface Settings {
  /** Chrono de repos : durée en secondes, null = coupé. */
  restSeconds: number | null;
  /** Poids de barre choisis par matériel (calcul des disques). */
  bars: Record<string, number>;
  backup: BackupState;
  language: Lang;
  theme: Theme;
  /** Thème de couleurs. */
  palette: Palette;
  /** Analyse des photos de repas. La clé reste sur ce téléphone : ni sauvegarde, ni dépôt. */
  ai: { key: string | null; on: boolean; model: AiModel };
  /** Blocs de l'accueil, dans l'ordre choisi. */
  home: HomeLayout;
  /** Dernier « Pas maintenant » à la semaine légère. */
  lightSnoozedAt: string | null;
  /** Sauvegarde dans le Google Drive ; null = pas branchée. */
  drive: DriveState | null;
  /** Tenue du mannequin 3D. */
  outfit: Outfit;
  /** Clés des amis retirés, tant que le serveur d'amis ne le sait pas. */
  friendsDropped: string[];
  /** Les salles, et celle où l'on est. La liste, elle, part avec la sauvegarde. */
  gyms: Gyms;
}

export type Theme = 'light' | 'dark' | 'auto';
export const THEMES: readonly Theme[] = ['light', 'dark', 'auto'];
const isTheme = (x: unknown): x is Theme => THEMES.includes(x as Theme);

export const REST_CHOICES: readonly number[] = [60, 90, 120, 180, 240];

const KEYS: Record<keyof Settings, string> = { restSeconds: 'restSeconds', bars: 'bars', backup: 'backup', language: 'language', theme: 'theme', palette: 'palette', ai: 'ai', home: 'home', lightSnoozedAt: 'lightSnoozedAt', drive: 'drive', outfit: 'outfit', friendsDropped: 'friendsDropped', gyms: 'gyms' };

function readAi(x: unknown): Settings['ai'] {
  const a = (typeof x === 'object' && x !== null ? x : {}) as Partial<Settings['ai']>;
  const key = typeof a.key === 'string' && looksLikeKey(a.key) ? a.key : null;
  return { key, on: key !== null && a.on === true, model: AI_MODELS.includes(a.model as AiModel) ? (a.model as AiModel) : 'claude-sonnet-5-6' };
}

export async function loadSettings(repo: Repo): Promise<Settings> {
  const [rest, bars, backup, language, theme, palette, ai, home, light, drive, outfit, dropped, gyms] = await Promise.all([repo.getSetting<unknown>(KEYS.restSeconds, null), repo.getSetting<Record<string, number>>(KEYS.bars, {}), repo.getSetting<BackupState>(KEYS.backup, { lastAt: null, snoozedAt: null }), repo.getSetting<unknown>(KEYS.language, null), repo.getSetting<unknown>(KEYS.theme, null), repo.getSetting<unknown>(KEYS.palette, null), repo.getSetting<unknown>(KEYS.ai, null), repo.getSetting<unknown>(KEYS.home, null), repo.getSetting<unknown>(KEYS.lightSnoozedAt, null), repo.getSetting<unknown>(KEYS.drive, null), repo.getSetting<unknown>(KEYS.outfit, null), repo.getSetting<unknown>(KEYS.friendsDropped, null), repo.getSetting<unknown>(KEYS.gyms, null)]);
  return { restSeconds: typeof rest === 'number' && rest >= 10 && rest <= 900 ? rest : null, bars, backup, language: isLang(language) ? language : phoneLang(navigator.language), theme: isTheme(theme) ? theme : 'light', palette: readPalette(palette), ai: readAi(ai), home: readLayout(home), lightSnoozedAt: typeof light === 'string' && !Number.isNaN(Date.parse(light)) ? light : null, drive: readDrive(drive), outfit: readOutfit(outfit), friendsDropped: Array.isArray(dropped) ? dropped.filter((k): k is string => friendToken.safeParse(k).success).slice(-FRIENDS_MAX) : [], gyms: readGyms(gyms) };
}

export async function storeSettings(repo: Repo, patch: Partial<Settings>): Promise<void> {
  for (const k of Object.keys(patch) as (keyof Settings)[]) await repo.setSetting(KEYS[k], patch[k]);
}

/** Copie lisible tout de suite au démarrage (la base met un instant à s'ouvrir) : évite un éclair blanc la nuit. */
const HINT = 'wegogym-look';

/** Midnight est dans la feuille de styles ; tout autre thème pose ses couleurs par-dessus, de jour, de nuit et pour le haut de l'accueil. */
function paint(palette: Palette): void {
  const { style, dataset } = document.documentElement;
  if ((dataset.palette ?? 'midnight') === palette) return;
  dataset.palette = palette;
  const { light, dark, top } = lookOf(palette);
  const all: [string, string][] = [...TOKENS.flatMap((k): [string, string][] => [[`--l-${k}`, light[k]], [`--d-${k}`, dark[k]]]), ['--t-soft', top.soft], ['--t-ac', top.ac], ['--t-mark', top.mark], ['--t-scrim', 'rgb(10 11 14 / 0.6)']];
  for (const [name, color] of all) {
    if (palette === 'midnight') style.removeProperty(name);
    else style.setProperty(name, color);
  }
}

/** Langue et apparence valent pour toute la page : on les pose avant de dessiner l'écran. */
export function applyLook({ language, theme, palette }: Pick<Settings, 'language' | 'theme' | 'palette'>): void {
  setLang(language);
  document.documentElement.lang = language;
  document.documentElement.dataset.theme = theme;
  paint(palette);
  try {
    localStorage.setItem(HINT, `${language} ${theme} ${palette}`);
  } catch {
    // navigation privée : tant pis pour l'éclair
  }
}

/** À appeler avant le premier affichage. */
export function applyLastLook(): void {
  let saved: string[] = [];
  try {
    saved = (localStorage.getItem(HINT) ?? '').split(' ');
  } catch {
    // stockage refusé : valeurs par défaut
  }
  applyLook({ language: isLang(saved[0]) ? saved[0] : phoneLang(navigator.language), theme: isTheme(saved[1]) ? saved[1] : 'light', palette: readPalette(saved[2]) });
}

/** La barre d'état du téléphone prend la couleur du haut de l'écran. */
export function paintStatusBar(scene: boolean): void {
  const color = getComputedStyle(document.documentElement).getPropertyValue(scene ? '--thumb' : '--bg').trim();
  if (color) document.querySelector('meta[name="theme-color"]')?.setAttribute('content', color);
}
