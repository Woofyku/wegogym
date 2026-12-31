import { dec, t } from '../i18n';
import { splitStack } from '../domain/weights';
import type { ExerciseSeries } from '../domain/insights';
import { dayMonth } from './lib/time';

const COLUMNS = 8;
const TALL = 188;

/**
 * La charge des dernières séances, empilée : une plaque par cran de la machine, un bloc plein quand le poids est libre.
 * La dernière séance est sombre ; l'objectif est en creux, ce qui manque dans l’accent.
 */
export function PlateChart({ series, steps, goalKg }: { series: ExerciseSeries; steps: readonly number[] | null; goalKg: number | null }) {
  const points = series.points.filter((p) => p.topWeight !== null).slice(-COLUMNS);
  if (points.length === 0) return null;
  const now = points.at(-1)!.topWeight!;
  const goal = goalKg !== null && goalKg > now + 0.05 ? goalKg : null;
  const level = (kg: number): number => steps!.filter((w) => w <= kg + 0.05).length;
  const top = Math.max(...points.map((p) => p.topWeight!), goal ?? 0);
  const count = steps ? level(top) : 0;
  // assez de crans pour les compter, assez hauts pour les voir ; sinon un bloc à l'échelle
  const plates = steps !== null && count > 0 && count <= 32;
  const tall = plates ? Math.min(9, Math.floor((TALL - 2 * (count - 1)) / count)) : 0;
  const stack = (n: number, from = n) => Array.from({ length: n }, (_, i) => <i key={i} className={n - i > from ? 'miss' : ''} style={{ height: tall }} />);
  const cylinders = (kg: number) => Array.from({ length: (steps && splitStack(steps, kg)?.addOns) || 0 }, (_, i) => <i key={`c${i}`} className="cylinder" style={{ height: tall }} />);
  const block = (kg: number) => <i style={{ height: Math.max(4, (kg / top) * TALL) }} />;
  const marks = [0, Math.floor((points.length - 1) / 2), points.length - 1];
  const said = t('Weight per workout, from {0} to {1} kilograms', points[0]!.topWeight!, now) + (goal ? `. ${t('Goal')} ${dec(goal)} ${t('kg')}` : '');
  return (
    <div className={`plate-chart${plates ? '' : ' solid'}`} role="img" aria-label={said}>
      {points.map((p, i) => (
        <div key={p.sessionId} className={i === points.length - 1 ? 'now' : ''}>
          <b>{i === 0 || p.topWeight !== points[i - 1]!.topWeight ? dec(p.topWeight!) : ''}</b>
          <span className="col">{plates ? <>{cylinders(p.topWeight!)}{stack(level(p.topWeight!))}</> : block(p.topWeight!)}</span>
          <small>{marks.includes(i) && p.date ? dayMonth(p.date) : ''}</small>
        </div>
      ))}
      {goal !== null && (
        <div className="goal">
          <b>{dec(goal)}</b>
          <span className="col">{plates ? stack(level(goal), level(now)) : <><i className="miss" style={{ height: ((goal - now) / top) * TALL }} /><i style={{ height: (now / top) * TALL }} /></>}</span>
          <small />
        </div>
      )}
    </div>
  );
}
