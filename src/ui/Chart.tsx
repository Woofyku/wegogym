import { dec, t } from '../i18n';
import { stepChartModel, type ChartModel } from '../domain/step-chart';
import type { ExerciseSeries } from '../domain/insights';

const W = 340;
const H = 190;
const PAD = { l: 34, r: 12, t: 14, b: 22 };

export function LadderChart({ series, steps, goalKg, selected, onSelect, model: given }: { series: ExerciseSeries; steps: readonly number[] | null; goalKg: number | null; selected: string | null; onSelect: (sessionId: string) => void; model?: ChartModel | null }) {
  const model = given ?? stepChartModel({ points: series.points.map((p) => ({ sessionId: p.sessionId, date: p.date, weight: p.topWeight })), steps, goalKg });
  if (!model) return <p className="muted small" style={{ margin: 0 }}>{t('No weights logged yet.')}</p>;
  const iw = W - PAD.l - PAD.r;
  const ih = H - PAD.t - PAD.b;
  const X = (x: number): number => PAD.l + x * iw;
  const Y = (y: number): number => PAD.t + (1 - y) * ih;
  const yOf = (w: number): number => (model.max === model.min ? 0.5 : (w - model.min) / (model.max - model.min));
  const line = model.points.map((p, i) => `${i === 0 ? 'M' : 'L'}${X(p.x).toFixed(1)},${Y(p.y).toFixed(1)}`).join(' ');
  const from = [model.points.length, model.points[0]!.weight, model.points.at(-1)!.weight];
  const desc = goalKg ? t('Top weight per workout, {0} workouts, from {1} to {2} kilograms, goal {3} kilograms.', ...from, goalKg) : t('Top weight per workout, {0} workouts, from {1} to {2} kilograms.', ...from);
  return (
    <figure style={{ margin: 0 }}>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={desc}>
        {model.levels.map((w, i) => (
          <g key={w}>
            <line className="grid" x1={PAD.l} x2={W - PAD.r} y1={Y(yOf(w))} y2={Y(yOf(w))} />
            {i % model.labelEvery === 0 && <text x={PAD.l - 6} y={Y(yOf(w)) + 4} textAnchor="end">{dec(w)}</text>}
          </g>
        ))}
        {model.months.map((m) => (
          <g key={m.date}>
            <line className="grid" x1={X(m.x)} x2={X(m.x)} y1={PAD.t} y2={H - PAD.b} strokeDasharray="2 4" />
            <text x={X(m.x)} y={H - 6} textAnchor={m.x < 0.08 ? 'start' : 'middle'}>{m.label}</text>
          </g>
        ))}
        {model.goal && (
          <g>
            <line className="goal" x1={PAD.l} x2={W - PAD.r} y1={Y(model.goal.y)} y2={Y(model.goal.y)} />
            <text className="wl" x={W - PAD.r} y={Y(model.goal.y) - 5} textAnchor="end">{t('GOAL')} {dec(model.goal.kg)}</text>
          </g>
        )}
        <path className="line" d={line} />
        {model.points.map((p) => (
          <g key={p.sessionId}>
            {p.isNew ? <rect className="new" x={X(p.x) - 5} y={Y(p.y) - 5} width="10" height="10" rx="2" /> : <circle className="pt" cx={X(p.x)} cy={Y(p.y)} r="3.2" />}
            {p.isNew && <text className="wl" x={X(p.x)} y={Y(p.y) - 10} textAnchor="middle">{dec(p.weight)}</text>}
            {selected === p.sessionId && <circle className="sel" cx={X(p.x)} cy={Y(p.y)} r="9" />}
            <circle cx={X(p.x)} cy={Y(p.y)} r="14" fill="transparent" tabIndex={0} role="button" aria-label={t('{0}: {1} kilograms', p.date ?? t('Notebook'), p.weight)} onClick={() => onSelect(p.sessionId)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onSelect(p.sessionId)} style={{ cursor: 'pointer' }} />
          </g>
        ))}
      </svg>
      <figcaption className="legend">
        <span><i style={{ background: 'var(--ac)', borderRadius: 2 }} />{t('new step')}</span>
        <span><i style={{ background: 'var(--ink)', borderRadius: 5 }} />{t('workout')}</span>
        {model.ladderTop !== null && <span>{t('▲ steps go on to')} {model.ladderTop} {t('kg')}</span>}
      </figcaption>
    </figure>
  );
}
