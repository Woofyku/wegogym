/**
 * Lecture d'une course dans un fichier GPX (Strava, montre…). On en tire des chiffres, jamais le trajet :
 * les positions ne sont ni gardées ni renvoyées. Fichier non fiable : null si rien d'utilisable, jamais d'exception.
 */
import type { RunDetail } from './types';

export interface GpxRun {
  distanceKm: number;
  /** Temps en mouvement. */
  durationMin: number;
  detail: RunDetail;
  /** false si le fichier dit que ce n'est pas une course (vélo, marche…). */
  isRun: boolean;
}

/** En dessous, on considère que la personne est arrêtée (m/s). */
const MOVING = 0.6;
/** Au-dessus, c'est une erreur du GPS (m/s). */
const IMPOSSIBLE = 12;
/** Le dénivelé ne compte une montée qu'à partir de cette hauteur : l'altitude du GPS tremble. */
const CLIMB = 3;

const NAMES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
// eslint-disable-next-line no-control-regex
const HIDDEN = /[\u0000-\u001F\u007F\u202A-\u202E\u2066-\u2069]/g;
/** Nom d'activité affichable : sans balise CDATA, entités ni caractère caché. */
export const cleanName = (s: string | undefined): string | null =>
  (s ?? '').replace(/^\s*<!\[CDATA\[([\s\S]*?)\]\]>\s*$/, '$1').replace(/&(amp|lt|gt|quot|apos);/g, (_, e: string) => NAMES[e]!).replace(HIDDEN, ' ').trim().slice(0, 100).trim() || null;

const rad = (d: number): number => (d * Math.PI) / 180;
function metres(a: Point, b: Point): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * 6371008.8 * Math.asin(Math.min(1, Math.sqrt(h)));
}

interface Point {
  lat: number;
  lon: number;
  at: number;
  ele: number | null;
}

const mean = (l: readonly number[]): number | null => (l.length ? Math.round(l.reduce((n, x) => n + x, 0) / l.length) : null);
/** Les capteurs comptent un seul pied : on affiche les pas des deux. */
export const stepsPerMin = (c: number | null): number | null => (c === null || !(c >= 40 && c <= 300) ? null : Math.round(c < 120 ? c * 2 : c));

export function parseGpx(xml: string): GpxRun | null {
  const points: Point[] = [];
  const hr: number[] = [];
  const cad: number[] = [];
  for (const m of xml.matchAll(/<trkpt\b([^>]*)>([\s\S]*?)<\/trkpt>/g)) {
    const attr = (k: string): number => Number(new RegExp(`\\b${k}\\s*=\\s*["']([-+\\d.eE]+)["']`).exec(m[1]!)?.[1] ?? NaN);
    const tag = (k: string): string | undefined => new RegExp(`<(?:\\w+:)?${k}>\\s*([^<]*?)\\s*</`).exec(m[2]!)?.[1];
    const p: Point = { lat: attr('lat'), lon: attr('lon'), at: Date.parse(tag('time') ?? ''), ele: tag('ele') ? Number(tag('ele')) : null };
    if (![p.lat, p.lon, p.at].every(Number.isFinite) || Math.abs(p.lat) > 90 || Math.abs(p.lon) > 180) continue;
    if (p.ele !== null && !Number.isFinite(p.ele)) p.ele = null;
    if (points.length && p.at <= points.at(-1)!.at) continue;
    points.push(p);
    const h = Number(tag('hr'));
    if (h >= 30 && h <= 250) hr.push(h);
    const c = Number(tag('cad'));
    if (c > 0 && c <= 300) cad.push(c);
  }
  if (points.length < 2) return null;

  let dist = 0;
  let time = 0;
  let kmStart = 0;
  const splits: number[] = [];
  let low = points[0]!.ele;
  let up = 0;
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1]!;
    const b = points[i]!;
    const d = metres(a, b);
    const dt = (b.at - a.at) / 1000;
    const v = d / dt;
    if (v >= MOVING && v <= IMPOSSIBLE) {
      // un kilomètre se termine rarement pile sur un point : on partage le temps en proportion
      let left = d;
      while (dist + left >= (splits.length + 1) * 1000) {
        const need = (splits.length + 1) * 1000 - dist;
        dist += need;
        time += (need / d) * dt;
        left -= need;
        splits.push(Math.round(time - kmStart));
        kmStart = time;
      }
      dist += left;
      time += (left / d) * dt;
    }
    if (b.ele !== null) {
      if (low === null || b.ele < low) low = b.ele;
      else if (b.ele - low >= CLIMB) {
        up += b.ele - low;
        low = b.ele;
      }
    }
  }
  if (dist < 10 || time < 1) return null;
  const type = /<type>\s*([^<]*?)\s*<\/type>/.exec(xml)?.[1]?.toLowerCase() ?? '';
  return {
    distanceKm: Math.round(dist / 10) / 100,
    durationMin: Math.round((time / 60) * 100) / 100,
    isRun: type === '' || type === '9' || isRunType(type),
    detail: {
      startedAt: new Date(points[0]!.at).toISOString(),
      name: cleanName(/<trk>[\s\S]*?<name>([\s\S]*?)<\/name>/.exec(xml)?.[1]),
      elevationM: points.some((p) => p.ele !== null) ? Math.round(up) : null,
      avgHr: mean(hr),
      maxHr: hr.length ? hr.reduce((a, b) => Math.max(a, b)) : null,
      cadence: stepsPerMin(mean(cad)),
      calories: null,
      splits,
    },
  };
}

/** « Run », « Trail Run », « Course à pied », « running »… mais ni vélo, ni ski, ni fauteuil. */
export const isRunType = (type: string): boolean => /\brun|running|course|trail/i.test(type) && !/ski|bike|ride|v[ée]lo|cycl|fauteuil|wheelchair|walk|marche|hik|rando/i.test(type);
