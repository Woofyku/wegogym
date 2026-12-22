/**
 * Modèle du graphique d'un exercice : la charge max de chaque séance sur l'échelle de poids de la machine
 * (4,5 · 9 · 14 · 18…), avec repères de mois, marqueur à chaque nouvel échelon franchi et ligne d'objectif.
 * Coordonnées normalisées (0 à 1, y vers le haut) : l'écran les convertit en pixels. Fonction pure.
 */
import { addDays } from './planning';
import { nextStep } from './weights';

export interface ChartPointInput {
  sessionId: string;
  date: string | null;
  weight: number | null;
}

export interface ChartPoint {
  sessionId: string;
  date: string | null;
  weight: number;
  x: number;
  y: number;
  /** Nouvel échelon : charge supérieure à toutes les précédentes. */
  isNew: boolean;
}

export interface ChartModel {
  levels: number[];
  /** Une étiquette de niveau sur n (le graphique reste lisible avec beaucoup d'échelons). */
  labelEvery: number;
  min: number;
  max: number;
  points: ChartPoint[];
  months: { x: number; label: string; date: string }[];
  goal: { kg: number; y: number } | null;
  /** Dernier échelon de la machine quand il dépasse le haut du graphique (« les échelons vont jusqu'à 91 kg »). */
  ladderTop: number | null;
  /** x = date réelle (au moins 2 séances datées) ; sinon x = ordre des séances. */
  timeBased: boolean;
}

const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
const TOL = 0.05;
const MAX_LEVELS = 9;

const dayNumber = (iso: string): number => Math.round(Date.parse(`${iso}T00:00:00Z`) / 86_400_000);

/** Niveaux d'un graphique sans échelle (poids libre) : 4 repères arrondis. */
function freeLevels(lo: number, hi: number): number[] {
  const span = Math.max(hi - lo, 1);
  const raw = span / 3;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = ([1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw) ?? raw);
  const start = Math.floor(lo / step) * step;
  const out: number[] = [];
  for (let v = start; v < hi + step - 1e-9 && out.length < 8; v += step) out.push(Math.round(v * 100) / 100);
  return out;
}

export function stepChartModel(input: { points: readonly ChartPointInput[]; steps: readonly number[] | null; goalKg: number | null }): ChartModel | null {
  const withW = input.points.filter((p): p is ChartPointInput & { weight: number } => p.weight !== null && Number.isFinite(p.weight));
  if (withW.length === 0) return null;
  const dated = withW.filter((p) => p.date !== null) as (ChartPointInput & { weight: number; date: string })[];
  const timeBased = dated.length >= 2;
  const used = timeBased ? dated : withW;

  const wMin = Math.min(...used.map((p) => p.weight));
  const wMax = Math.max(...used.map((p) => p.weight));
  const top = Math.max(wMax, input.goalKg ?? 0);

  let levels: number[];
  let ladderTop: number | null = null;
  if (input.steps && input.steps.length > 0) {
    const steps = input.steps;
    const below = [...steps].filter((s) => s <= wMin + TOL).at(-1) ?? steps[0]!;
    // un échelon de marge au-dessus du plus haut point ou de l'objectif
    const above = steps.find((s) => s >= top - TOL) ?? steps.at(-1)!;
    let lo = below;
    let hi = above;
    levels = steps.filter((s) => s >= lo - TOL && s <= hi + TOL);
    while (levels.length > MAX_LEVELS && lo < wMin - TOL) {
      lo = levels[1]!;
      levels = levels.slice(1);
    }
    if (nextStep(steps, hi) !== null) ladderTop = steps.at(-1)!;
    // les poids hors échelle (saisie libre) restent dans le cadre
    if (wMin < levels[0]! - TOL) levels = [wMin, ...levels];
    if (top > levels.at(-1)! + TOL) levels = [...levels, top];
  } else {
    levels = freeLevels(wMin, top);
  }
  if (levels.length === 1) levels = [levels[0]! - 1, levels[0]!];
  const min = levels[0]!;
  const max = levels.at(-1)!;
  const yOf = (w: number): number => (max === min ? 0.5 : (w - min) / (max - min));

  let first = 0;
  let span = 1;
  if (timeBased) {
    first = dayNumber(used[0]!.date!);
    span = Math.max(1, dayNumber(used.at(-1)!.date!) - first);
  }
  let runningMax = -Infinity;
  const points: ChartPoint[] = used.map((p, i) => {
    const x = timeBased ? (dayNumber(p.date!) - first) / span : used.length === 1 ? 0.5 : i / (used.length - 1);
    const isNew = i > 0 && p.weight > runningMax + TOL;
    runningMax = Math.max(runningMax, p.weight);
    return { sessionId: p.sessionId, date: p.date, weight: p.weight, x, y: yOf(p.weight), isNew };
  });

  const months: ChartModel['months'] = [];
  if (timeBased) {
    const startISO = used[0]!.date!;
    const endISO = used.at(-1)!.date!;
    // premier jour de chaque mois strictement après le début, jusqu'à la fin
    let d = `${startISO.slice(0, 7)}-01`;
    if (d <= startISO) d = addMonth(d);
    while (d <= endISO) {
      months.push({ x: (dayNumber(d) - first) / span, label: MONTHS[Number(d.slice(5, 7)) - 1]!, date: d });
      d = addMonth(d);
    }
    if (months.length === 0 || months[0]!.x > 0.15) months.unshift({ x: 0, label: MONTHS[Number(startISO.slice(5, 7)) - 1]!, date: startISO });
  }

  return {
    levels,
    labelEvery: Math.ceil(levels.length / 6),
    min,
    max,
    points,
    months,
    goal: input.goalKg !== null ? { kg: input.goalKg, y: yOf(input.goalKg) } : null,
    ladderTop,
    timeBased,
  };
}

function addMonth(firstOfMonth: string): string {
  // addDays suffit : on saute 32 jours puis on revient au 1er
  return `${addDays(firstOfMonth, 32).slice(0, 7)}-01`;
}
