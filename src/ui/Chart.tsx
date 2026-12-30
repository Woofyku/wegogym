import { dec, t } from '../i18n';
import type { KeyboardEvent, PointerEvent, ReactNode } from 'react';
import { nearestIndex, type DateTick } from '../domain/chart';
import { stepChartModel } from '../domain/step-chart';
import type { ExerciseSeries } from '../domain/insights';
import { dayMonth, tickText } from './lib/time';

const W = 340;
const TOP = 20;
const BOTTOM = 24;
const RIGHT = 12;

/** Un point de la courbe, coordonnées de 0 à 1 (y vers le haut). `say` : sa valeur, pour un lecteur d'écran. */
export interface PlotPoint { id: string; x: number; y: number; say: string }
interface XY { x: number; y: number }

/**
 * La courbe de toute l'appli : une ligne à l’encre, l'objectif en pointillés, le point choisi mis en avant.
 * On glisse le doigt (ou les flèches du clavier) pour lire chaque point.
 */
export function Plot({ label, points, line, dots, levels, ticks, goal, notes = [], selected, onSelect, left = 40, height = 180, legend }: {
  label: string;
  points: readonly PlotPoint[];
  line: readonly XY[];
  /** Points dessinés en plus de la ligne. */
  dots: readonly XY[];
  levels: readonly { y: number; text: string }[];
  ticks: readonly DateTick[];
  goal?: { y: number; text: string } | null;
  /** Valeurs écrites sur la courbe. */
  notes?: readonly (XY & { text: string })[];
  selected: string | null;
  onSelect: (id: string) => void;
  left?: number;
  height?: number;
  legend?: ReactNode;
}) {
  const iw = W - left - RIGHT;
  const base = height - BOTTOM;
  const X = (x: number): number => left + x * iw;
  const Y = (y: number): number => TOP + (1 - y) * (base - TOP);
  const last = points.length - 1;
  const found = points.findIndex((p) => p.id === selected);
  const at = found < 0 ? last : found;
  const cur = points[at]!;
  const pick = (i: number): void => { const p = points[i]; if (p && p.id !== selected) onSelect(p.id); };
  const point = (e: PointerEvent<SVGSVGElement>): void => {
    if (e.type === 'pointermove' && e.pointerType !== 'mouse' && e.buttons === 0) return;
    const box = e.currentTarget.getBoundingClientRect();
    if (box.width > 0) pick(nearestIndex(points.map((p) => p.x), (((e.clientX - box.left) / box.width) * W - left) / iw));
  };
  const key = (e: KeyboardEvent): void => {
    const to = { ArrowLeft: at - 1, ArrowDown: at - 1, ArrowRight: at + 1, ArrowUp: at + 1, Home: 0, End: last }[e.key];
    if (to === undefined) return;
    e.preventDefault();
    pick(Math.max(0, Math.min(last, to)));
  };
  const path = line.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join('');
  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${height}`} role="slider" tabIndex={0} aria-label={label} aria-valuemin={1} aria-valuemax={points.length} aria-valuenow={at + 1} aria-valuetext={cur.say} onPointerDown={point} onPointerMove={point} onKeyDown={key}>
        {levels.map((l) => (
          <g key={l.y}>
            <line className="grid" x1={left} x2={W - RIGHT} y1={Y(l.y)} y2={Y(l.y)} />
            {l.text && <text x={left - 8} y={Y(l.y) + 4} textAnchor="end">{l.text}</text>}
          </g>
        ))}
        {ticks.map((k) => <text key={k.date} x={X(k.x)} y={height - 5} textAnchor={k.x < 0.06 ? 'start' : k.x > 0.94 ? 'end' : 'middle'}>{tickText(k)}</text>)}
        {goal && (
          <g>
            <line className="goal" x1={left} x2={W - RIGHT} y1={Y(goal.y)} y2={Y(goal.y)} />
            <text className="note" x={W - RIGHT} y={Y(goal.y) - 6} textAnchor="end">{goal.text}</text>
          </g>
        )}
        {dots.map((p, i) => <circle key={i} className="dot" cx={X(p.x)} cy={Y(p.y)} r={dots.length > 30 ? 2 : 2.6} />)}
        <path className="line" d={path} />
        {notes.map((n, i) => <text key={i} className="note" x={Math.max(left + 10, Math.min(W - RIGHT - 10, X(n.x)))} y={Y(n.y) - 9} textAnchor="middle">{n.text}</text>)}
        {at !== last && <line className="cursor" x1={X(cur.x)} x2={X(cur.x)} y1={TOP} y2={base} />}
        <circle className="now" cx={X(cur.x)} cy={Y(cur.y)} r="5.5" />
      </svg>
      {legend && <figcaption className="legend">{legend}</figcaption>}
    </figure>
  );
}

/** Repères d'une légende, à l'image de ce qui est dessiné. */
export const LineKey = ({ children }: { children: ReactNode }) => <span><i className="key-line" />{children}</span>;
export const DotKey = ({ children }: { children: ReactNode }) => <span><i className="key-dot" />{children}</span>;

/** Poids d'un exercice : le record monte en escalier sur les paliers de la machine, les séances plus légères sont des points dessous. */
export function LadderChart({ series, steps, goalKg, selected, onSelect }: { series: ExerciseSeries; steps: readonly number[] | null; goalKg: number | null; selected: string | null; onSelect: (sessionId: string) => void }) {
  const model = stepChartModel({ points: series.points.map((p) => ({ sessionId: p.sessionId, date: p.date, weight: p.topWeight })), steps, goalKg });
  if (!model) return <p className="muted small" style={{ margin: 0 }}>{t('No weights logged yet.')}</p>;
  const pts = model.points;
  const yOf = (w: number): number => (model.max === model.min ? 0.5 : (w - model.min) / (model.max - model.min));
  const from = [pts.length, pts[0]!.weight, pts.at(-1)!.weight];
  const line: XY[] = [pts[0]!];
  const lighter: XY[] = [];
  const records = [pts[0]!];
  for (const p of pts.slice(1)) {
    const top = records.at(-1)!;
    if (p.isNew) { line.push({ x: p.x, y: top.y }, p); records.push(p); }
    else if (p.weight < top.weight - 0.05) lighter.push(p);
  }
  line.push({ x: pts.at(-1)!.x, y: records.at(-1)!.y });
  // on écrit le dernier record, puis les précédents tant qu'il y a la place ; jamais sur le texte de l'objectif
  const notes: (XY & { text: string })[] = [];
  for (const r of records.slice(1).reverse()) {
    const onGoal = model.goal !== null && Math.abs(model.goal.y - r.y) < 0.14 && r.x > 0.6;
    if (!onGoal && notes.every((n) => n.x - r.x > 0.13)) notes.push({ x: r.x, y: r.y, text: dec(r.weight) });
  }
  return (
    <Plot
      label={goalKg ? t('Top weight per workout, {0} workouts, from {1} to {2} kilograms, goal {3} kilograms.', ...from, goalKg) : t('Top weight per workout, {0} workouts, from {1} to {2} kilograms.', ...from)}
      points={pts.map((p) => ({ id: p.sessionId, x: p.x, y: p.y, say: t('{0}: {1} kilograms', p.date ? dayMonth(p.date) : t('Notebook'), p.weight) }))}
      line={line} dots={lighter} notes={notes}
      levels={model.levels.map((w, i) => ({ y: yOf(w), text: i % model.labelEvery === 0 ? dec(w) : '' }))}
      ticks={model.ticks} goal={model.goal && { y: model.goal.y, text: t('Goal {0}|chart', `${dec(model.goal.kg)} ${t('kg')}`) }}
      selected={selected} onSelect={onSelect} height={200}
      legend={(lighter.length > 0 || model.ladderTop !== null) && (
        <>
          {lighter.length > 0 && <><LineKey>{t('record|chart')}</LineKey><DotKey>{t('lighter workout|chart')}</DotKey></>}
          {model.ladderTop !== null && <span>{t('▲ steps go on to')} {dec(model.ladderTop)} {t('kg')}</span>}
        </>
      )}
    />
  );
}

/** Une barre par semaine : sa valeur au-dessus, une date de début sur deux dessous. */
export function WeekBars({ weeks, current, onPick }: { weeks: readonly { start: string; value: number; text: string; say: string }[]; current: string; onPick: (start: string) => void }) {
  const max = Math.max(1, ...weeks.map((w) => w.value));
  return (
    <div className="bars">
      {weeks.map((w, i) => (
        <button key={w.start} type="button" className={w.start === current ? 'cur' : ''} aria-label={w.say} onClick={() => onPick(w.start)}>
          <span className="col"><b>{w.value > 0 ? w.text : ''}</b>{w.value > 0 && <i style={{ height: `${Math.max(3, (w.value / max) * 100)}%` }} />}</span>
          <small>{(weeks.length - 1 - i) % 2 === 0 ? dayMonth(w.start) : ''}</small>
        </button>
      ))}
    </div>
  );
}
