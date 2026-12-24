import { dec, lang } from '../../i18n';

/** Dates locales de l'utilisateur (jamais UTC : « aujourd'hui » est celui du téléphone). */
const p2 = (n: number): string => String(n).padStart(2, '0');

export const toISODate = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
/** HH:MM, heure du téléphone. */
export const timeOf = (d: Date): string => `${p2(d.getHours())}:${p2(d.getMinutes())}`;
export const todayISO = (): string => toISODate(new Date());
export const nowISO = (): string => new Date().toISOString();

const DAYS = { fr: ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'], en: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] };
const MONTHS = {
  en: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
  fr: ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'],
};
const fr = (): boolean => lang() === 'fr';
const mon = (m: number): string => MONTHS[lang()][m - 1]!;
const parts = (iso: string): { y: number; m: number; d: number; wd: number } => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return { y, m, d, wd };
};

export const weekdayShort = (iso: string): string => DAYS[lang()][parts(iso).wd]!;
/** « Mar 12 » ; en français « 12 mars » */
export const dayMonth = (iso: string): string => {
  const { d, m } = parts(iso);
  return fr() ? `${d === 1 ? '1er' : d} ${mon(m)}` : `${mon(m)} ${d}`;
};
/** Repère sous une courbe : « 12 mars », « mars » ou « 2027 ». */
export const tickText = (tick: { date: string; kind: 'day' | 'month' | 'year' }): string => (tick.kind === 'day' ? dayMonth(tick.date) : tick.kind === 'year' ? tick.date.slice(0, 4) : mon(parts(tick.date).m));
/** « WED 18 » */
export const dayLabel = (iso: string): string => `${weekdayShort(iso).toUpperCase()} ${parts(iso).d}`;
/** « Mar 9 – 15 » ou « Feb 28 – Mar 6 » ; en français « 9 – 15 mars » */
export function weekRange(startISO: string, endISO: string): string {
  const a = parts(startISO);
  const b = parts(endISO);
  if (fr()) return a.m === b.m ? `${a.d} – ${b.d} ${mon(b.m)}` : `${a.d} ${mon(a.m)} – ${b.d} ${mon(b.m)}`;
  return a.m === b.m ? `${mon(a.m)} ${a.d} – ${b.d}` : `${mon(a.m)} ${a.d} – ${mon(b.m)} ${b.d}`;
}
export const weekdayInitials = (): string[] => (fr() ? ['L', 'M', 'M', 'J', 'V', 'S', 'D'] : ['M', 'T', 'W', 'T', 'F', 'S', 'S']);
export const dayOfMonth = (iso: string): number => parts(iso).d;

export const uid = (prefix: string): string => `${prefix}-${crypto.randomUUID()}`;

/** « MON 13 JUL » ; avec l'année (« MON 13 JUL 2025 ») quand ce n'est pas l'année en cours. */
export function longDay(iso: string, now: string = todayISO()): string {
  const base = `${weekdayShort(iso).toUpperCase()} ${parts(iso).d} ${mon(parts(iso).m).toUpperCase()}`;
  return parts(iso).y === parts(now).y ? base : `${base} ${parts(iso).y}`;
}

const FULL = {
  en: ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'],
  fr: ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'],
};
/** « November 2026 » pour « 2026-11 » */
export const monthName = (key: string): string => `${FULL[lang()][Number(key.slice(5, 7)) - 1] ?? ''} ${key.slice(0, 4)}`;

/** « +2 », « −1.3 » (vrai signe moins) */
export const signed = (n: number): string => (n > 0 ? `+${dec(n)}` : n < 0 ? `−${dec(-n)}` : '0');
