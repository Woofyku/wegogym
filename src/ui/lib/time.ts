/** Dates locales de l'utilisateur (jamais UTC : « aujourd'hui » est celui du téléphone). */
const p2 = (n: number): string => String(n).padStart(2, '0');

export const toISODate = (d: Date): string => `${d.getFullYear()}-${p2(d.getMonth() + 1)}-${p2(d.getDate())}`;
export const todayISO = (): string => toISODate(new Date());
export const nowISO = (): string => new Date().toISOString();

const DAY = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const parts = (iso: string): { y: number; m: number; d: number; wd: number } => {
  const [y, m, d] = iso.split('-').map(Number) as [number, number, number];
  const wd = (new Date(Date.UTC(y, m - 1, d)).getUTCDay() + 6) % 7;
  return { y, m, d, wd };
};

export const weekdayShort = (iso: string): string => DAY[parts(iso).wd]!;
/** « Mar 12 » */
export const dayMonth = (iso: string): string => `${MON[parts(iso).m - 1]} ${parts(iso).d}`;
/** « WED 18 » */
export const dayLabel = (iso: string): string => `${weekdayShort(iso).toUpperCase()} ${parts(iso).d}`;
/** « Mar 9 – 15 » ou « Feb 28 – Mar 6 » */
export function weekRange(startISO: string, endISO: string): string {
  const a = parts(startISO);
  const b = parts(endISO);
  return a.m === b.m ? `${MON[a.m - 1]} ${a.d} – ${b.d}` : `${MON[a.m - 1]} ${a.d} – ${MON[b.m - 1]} ${b.d}`;
}
export const WEEKDAY_INITIAL = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
export const dayOfMonth = (iso: string): number => parts(iso).d;

export const uid = (prefix: string): string => `${prefix}-${crypto.randomUUID()}`;

/** « MON 13 JUL » ; avec l'année (« MON 13 JUL 2025 ») quand ce n'est pas l'année en cours. */
export function longDay(iso: string, now: string = todayISO()): string {
  const base = `${weekdayShort(iso).toUpperCase()} ${parts(iso).d} ${MON[parts(iso).m - 1]!.toUpperCase()}`;
  return parts(iso).y === parts(now).y ? base : `${base} ${parts(iso).y}`;
}

const MONTH = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
/** « November 2026 » pour « 2026-11 » */
export const monthName = (key: string): string => `${MONTH[Number(key.slice(5, 7)) - 1] ?? ''} ${key.slice(0, 4)}`;

/** « +2 », « −1.3 » (vrai signe moins) */
export const signed = (n: number): string => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '0');
