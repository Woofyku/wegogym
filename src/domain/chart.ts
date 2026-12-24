/** Calculs communs aux courbes : repères de dates, graduations, tendance. Fonctions pures. */

const DAY = 86_400_000;
export const dayNumber = (iso: string): number => Math.round(Date.parse(`${iso}T00:00:00Z`) / DAY);

export interface DateTick {
  /** 0 à 1 entre la première et la dernière date. */
  x: number;
  date: string;
  /** jour : « 27 oct. » ; mois : « nov. » ; an : « 2027 ». */
  kind: 'day' | 'month' | 'year';
}

/** Repères sous une courbe : le premier et le dernier jour si elle est courte, sinon des débuts de mois (6 au plus). */
export function dateTicks(start: string, end: string): DateTick[] {
  const a = dayNumber(start);
  const span = dayNumber(end) - a;
  if (!(span > 0)) return [{ x: 0, date: start, kind: 'day' }];
  const firsts: string[] = [];
  let y = Number(start.slice(0, 4));
  let m = Number(start.slice(5, 7)) + (start.endsWith('-01') ? 0 : 1);
  for (;;) {
    if (m > 12) { m = 1; y++; }
    const d = `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-01`;
    if (d > end) break;
    firsts.push(d);
    m++;
  }
  if (firsts.length < 3) return [{ x: 0, date: start, kind: 'day' }, { x: 1, date: end, kind: 'day' }];
  const month = (d: string): number => Number(d.slice(5, 7)) - 1;
  const fits = (n: number) => firsts.filter((d) => month(d) % n === 0);
  let kept = [1, 2, 3, 6, 12].map(fits).find((l) => l.length <= 6) ?? fits(12);
  if (kept.length > 6) kept = kept.filter((_, i) => i % Math.ceil(kept.length / 6) === 0);
  return kept.map((d) => ({ x: (dayNumber(d) - a) / span, date: d, kind: month(d) === 0 ? 'year' : 'month' }));
}

/** Graduations rondes qui encadrent les valeurs, avec le plus petit pas qui en donne 4 intervalles au plus. */
export function niceLevels(values: readonly number[], steps: readonly number[]): number[] {
  const min = Math.min(...values);
  const max = Math.max(...values);
  const bounds = (s: number): [number, number] => {
    const lo = Math.floor(min / s + 1e-9);
    return [lo, Math.max(lo + 1, Math.ceil(max / s - 1e-9))];
  };
  const step = steps.find((s) => { const [lo, hi] = bounds(s); return hi - lo <= 4; }) ?? steps.at(-1)!;
  const [lo, hi] = bounds(step);
  return Array.from({ length: hi - lo + 1 }, (_, i) => Math.round((lo + i) * step * 100) / 100);
}

const MIN_TREND = 8;
const SAMPLES = 48;

/** Tendance d'une mesure qui varie d'un jour à l'autre : moyenne pondérée par la distance en jours. Rien sous 8 points. */
export function trendLine(points: readonly { date: string; value: number }[]): { x: number; value: number }[] {
  if (points.length < MIN_TREND) return [];
  const days = points.map((p) => dayNumber(p.date));
  const a = Math.min(...days);
  const span = Math.max(...days) - a;
  if (span < 1) return [];
  const width = Math.max(4, span / 14);
  return Array.from({ length: SAMPLES + 1 }, (_, i) => {
    const x = i / SAMPLES;
    let sum = 0;
    let weight = 0;
    points.forEach((p, k) => {
      const d = (days[k]! - a - x * span) / width;
      const w = Math.exp(-(d * d) / 2);
      sum += w * p.value;
      weight += w;
    });
    return { x, value: Math.round((sum / weight) * 1000) / 1000 };
  });
}

/** Le point le plus proche du doigt ; à égalité (deux séances le même jour), le plus récent. */
export function nearestIndex(xs: readonly number[], x: number): number {
  let best = 0;
  xs.forEach((v, i) => { if (Math.abs(v - x) <= Math.abs(xs[best]! - x)) best = i; });
  return best;
}
