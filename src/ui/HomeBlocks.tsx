import { dec, t } from '../i18n';
import { useMemo, useState } from 'react';
import { bodyStat } from '../domain/body';
import { dayNumber } from '../domain/chart';
import type { HomeSummary } from '../domain/insights';
import { weeklyKm } from '../domain/runs';
import { ExerciseImage } from './components';
import { Icon } from './icons';
import { dayMonth, signed, todayISO } from './lib/time';
import { RaceGoalRow } from './RaceGoal';
import { href } from './router';
import { RunSheet } from './Run';
import { useStore } from './store';

/** Course : les kilomètres de la semaine, à côté des sept semaines d'avant. */
export function HomeRun({ runs }: { runs: HomeSummary['runs'] }) {
  const { data } = useStore();
  const [adding, setAdding] = useState(false);
  const weeks = useMemo(() => weeklyKm(data.runs, todayISO()), [data.runs]);
  const max = Math.max(...weeks.map((w) => w.km));
  const [done, target] = [runs?.done ?? 0, runs?.target ?? 2];
  return (
    <>
      <h2 className="section-title">{t('Running')}<a href={href('runs')}>{t('All my runs')}</a></h2>
      <section className="card flush home-run" aria-label={t('Running')}>
        <div className="figures">
          <span>
            <span className="big-number">{dec(weeks.at(-1)!.km)}<small>km</small></span>
            <span className="sub">{t('{0} of {1} runs', done, target)}</span>
          </span>
          <span className="weeks" aria-hidden="true">{max > 0 && weeks.map((w) => <i key={w.weekStart} style={{ height: `${Math.max(6, (w.km / max) * 100)}%` }} />)}</span>
          <button type="button" className="icon-btn" aria-label={t('Log a run')} onClick={() => setAdding(true)}><Icon name="plus" size={20} /></button>
        </div>
        <RaceGoalRow href={href('runs')} />
      </section>
      {adding && <RunSheet run={null} onClose={() => setAdding(false)} />}
    </>
  );
}

/** Poids du corps : la dernière mesure sur la courbe des trois derniers mois. */
export function HomeBody() {
  const { data } = useStore();
  const weight = bodyStat(data.body, 'weight');
  const line = useMemo(() => {
    const all = data.body.filter((e) => e.weightKg !== null).sort((a, b) => a.date.localeCompare(b.date));
    const end = all.length > 0 ? dayNumber(all.at(-1)!.date) : 0;
    const pts = all.filter((e) => end - dayNumber(e.date) <= 90);
    if (pts.length < 3) return null;
    const kg = pts.map((e) => e.weightKg!);
    const [min, max, from] = [Math.min(...kg), Math.max(...kg), dayNumber(pts[0]!.date)];
    return pts.map((e) => [6 + ((dayNumber(e.date) - from) / Math.max(1, end - from)) * 308, 8 + (max === min ? 0.5 : (max - e.weightKg!) / (max - min)) * 56] as const);
  }, [data.body]);
  return (
    <>
      <h2 className="section-title">{t('Body weight')}{weight && <a href={href('body')}>{t('Measurements')}</a>}</h2>
      {!weight && <a className="btn" href={href('body')}><Icon name="plus" size={18} /> {t('Add my weight')}</a>}
      {weight && (
        <a className="card home-body" href={href('body')}>
          <span className="figures">
            <span className="big-number">{dec(weight.value)}<small>{t('kg')}</small></span>
            {weight.change !== null && <span className="sub">{t('{0} since {1}', signed(weight.change), dayMonth(weight.since!))}</span>}
          </span>
          {line && (
            <svg viewBox="0 0 320 72" aria-hidden="true">
              <path d={`M${line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}`} />
              <circle cx={line.at(-1)![0]} cy={line.at(-1)![1]} r="5" />
            </svg>
          )}
        </a>
      )}
    </>
  );
}

/** Dernière séance : ses exos en images. */
export function HomeLast({ last }: { last: NonNullable<HomeSummary['lastSession']> }) {
  const { data, history } = useStore();
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  const done = (history.find((s) => s.id === last.id)?.exercises ?? []).filter((e) => e.sets.length > 0).flatMap((e) => byId.get(e.exerciseId) ?? []);
  return (
    <>
      <h2 className="section-title">{t('Last workout')}<span className="muted small" style={{ fontWeight: 500 }}>{dayMonth(last.date)}</span></h2>
      <a className="card home-last" href={href('history', last.id)}>
        <span className="row between"><b>{last.title}</b><span className="sub">{last.recap.workSets} {t('sets')} · {dec((last.recap.volume / 1000).toFixed(1))} t</span></span>
        {done.length > 0 && <span className="thumbs">{done.slice(0, 5).map((ex, i) => <ExerciseImage key={i} ex={ex} />)}{done.length > 5 && <b>+{done.length - 5}</b>}</span>}
      </a>
    </>
  );
}
