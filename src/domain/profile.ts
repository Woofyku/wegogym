/** Mon profil : pseudo, photo, description et détails. Tout est facultatif. Fonctions pures, jamais d'exception. */
import type { Profile } from './friends';
import { isRealDate } from './runs';

export const BIO_MAX = 160;
export const GYM_MAX = 60;
export const HEIGHT_MIN = 100;
export const HEIGHT_MAX = 250;
export const SINCE_MIN = 1930;
export const BIRTH_MIN = '1900-01-01';

export const AIMS = ['strength', 'muscle', 'lose', 'fit'] as const;
export type Aim = (typeof AIMS)[number];
export const AIM_LABEL = { strength: 'Get stronger', muscle: 'Build muscle', lose: 'Lose weight', fit: 'Stay fit' } as const satisfies Record<Aim, string>;

/** Ce que le profil dit en plus du pseudo. Rien de tout ça n'est envoyé aux amis. */
export interface ProfileDetails {
  bio?: string;
  /** Image dans la table `media`. */
  photoId?: string;
  birthDate?: string;
  heightCm?: number;
  aim?: Aim;
  gym?: string;
  /** Année des débuts à la salle. */
  since?: number;
}

/** Caractères invisibles qui retournent le texte ou cassent l'affichage ; les espaces et retours à la ligne restent. */
const HIDDEN = /[\u202A-\u202E\u2066-\u2069]|(?!\s)\p{Cc}/gu;
const cut = (s: string, max: number): string => [...s].slice(0, max).join('').trim();

/** Une ligne : espaces repliés, longueur bornée. */
export const cleanLine = (s: string, max: number): string => cut(s.replace(HIDDEN, '').replace(/\s+/g, ' ').trim(), max);

/** Quelques lignes : au plus une ligne vide d'affilée. */
export const cleanBio = (s: string): string =>
  cut(s.replace(HIDDEN, '').replace(/\r\n?|[\v\f\u2028\u2029]/g, '\n').split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).join('\n').replace(/\n{3,}/g, '\n\n').trim(), BIO_MAX);

/** L'âge ce jour-là ; null si la date n'a pas de sens. */
export function ageOn(birthDate: string, today: string): number | null {
  if (!isRealDate(birthDate) || birthDate < BIRTH_MIN || birthDate > today) return null;
  return Number(today.slice(0, 4)) - Number(birthDate.slice(0, 4)) - (today.slice(5) < birthDate.slice(5) ? 1 : 0);
}

/** « 178 », « 1,78 », « 1m78 » : la taille en centimètres ; null si ce n'en est pas une. */
export function readHeight(typed: string): number | null {
  const s = typed.toLowerCase().replace(/\s|cm/g, '');
  const m = /^([12])(?:[.,]|m)(\d{1,2})?m?$/.exec(s);
  const cm = m ? Number(m[1]) * 100 + Number((m[2] ?? '0').padEnd(2, '0')) : /^\d{3}(?:[.,]\d+)?$/.test(s) ? Math.round(Number(s.replace(',', '.'))) : NaN;
  return cm >= HEIGHT_MIN && cm <= HEIGHT_MAX ? cm : null;
}

export interface DetailsInput {
  bio: string;
  birthDate: string;
  height: string;
  aim: Aim | null;
  gym: string;
  since: string;
}
export type DetailsResult = { ok: true; details: Omit<ProfileDetails, 'photoId'> } | { ok: false; error: string };

/** Le formulaire relu. Un champ vide efface ce qu'il y avait. */
export function readDetails(i: DetailsInput, today: string): DetailsResult {
  const birthDate = i.birthDate.trim() || undefined;
  if (birthDate !== undefined && ageOn(birthDate, today) === null) return { ok: false, error: 'Enter a real date of birth.' };
  const heightCm = i.height.trim() === '' ? undefined : readHeight(i.height);
  if (heightCm === null) return { ok: false, error: 'Height must be between 100 and 250 cm.' };
  const year = i.since.trim();
  const since = year === '' ? undefined : /^\d{4}$/.test(year) ? Number(year) : NaN;
  const first = birthDate ? Number(birthDate.slice(0, 4)) : SINCE_MIN;
  if (since !== undefined && !(since >= Math.max(SINCE_MIN, first) && since <= Number(today.slice(0, 4)))) return { ok: false, error: 'Enter a real year.' };
  return { ok: true, details: { bio: cleanBio(i.bio) || undefined, birthDate, heightCm, aim: i.aim ?? undefined, gym: cleanLine(i.gym, GYM_MAX) || undefined, since } };
}

/** Restauration en fusion : ce téléphone garde ce qu'il a, le fichier remplit le reste. Sans pseudo ici, personne ne me connaît encore : l'identité vient du fichier. */
export function mergeProfile(mine: Profile | null, theirs: Profile): Profile {
  if (!mine) return theirs;
  const who = mine.name === '' && mine.secret === undefined ? theirs : mine;
  const { secret: _, ...rest } = { ...theirs, ...Object.fromEntries(Object.entries(mine).filter(([, v]) => v !== undefined && v !== null && v !== '')) } as Profile;
  return { ...rest, id: who.id, ...(who.secret !== undefined && { secret: who.secret }) };
}

/* ---------------------------------------------------------------- recadrage */

/** Où regarde le cadre carré : son centre, en parts de l'image, et le grossissement (1 = tout le petit côté). */
export interface Crop {
  x: number;
  y: number;
  zoom: number;
}
export const ZOOM_MAX = 4;
export const WHOLE: Crop = { x: 0.5, y: 0.5, zoom: 1 };

const between = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Le cadre ne sort jamais de l'image. */
export function clampCrop(w: number, h: number, c: Crop): Crop {
  const zoom = between(c.zoom, 1, ZOOM_MAX);
  const half = Math.min(w, h) / zoom / 2;
  return { zoom, x: between(c.x, half / w, 1 - half / w), y: between(c.y, half / h, 1 - half / h) };
}

/** Le carré à découper, en pixels de l'image. */
export function cropBox(w: number, h: number, c: Crop): { x: number; y: number; side: number } {
  const k = clampCrop(w, h, c);
  const side = Math.min(w, h) / k.zoom;
  return { x: k.x * w - side / 2, y: k.y * h - side / 2, side };
}

/** L'image suit le doigt : `dx`, `dy` en pixels d'un cadre large de `frame`. */
export function dragCrop(w: number, h: number, c: Crop, dx: number, dy: number, frame: number): Crop {
  const k = cropBox(w, h, c).side / frame;
  return clampCrop(w, h, { ...c, x: c.x - (dx * k) / w, y: c.y - (dy * k) / h });
}
