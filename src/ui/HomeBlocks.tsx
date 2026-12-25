import { dec, t } from '../i18n';
import { useMemo, useState } from 'react';
import { bodyStat } from '../domain/body';
import { dayNumber } from '../domain/chart';
import type { HomeSummary } from '../domain/insights';
import { weeklyKm } from '../domain/runs';
import { ExerciseImage } from './components';
import { Icon } from './icons';
import { dayMonth, signed, todayISO } from './lib/time';
import { LiveModel } from './Model3D';
import { PlateOf } from './PlaylistTag';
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
    if (pts.length < 2) return null;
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

/** Dernière séance : un de ses exos en mouvement ; toucher une vignette montre un autre exo. */
export function HomeLast({ last }: { last: NonNullable<HomeSummary['lastSession']> }) {
  const { data, history } = useStore();
  const [picked, setPicked] = useState(0);
  const session = history.find((s) => s.id === last.id);
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  const done = [...new Set((session?.exercises ?? []).filter((e) => e.sets.length > 0).map((e) => e.exerciseId))].flatMap((id) => byId.get(id) ?? []);
  const shown = done[picked] ?? done[0];
  return (
    <>
      <h2 className="section-title">{t('Last workout')}<a href={href('history', last.id)}>{t('See the workout')}</a></h2>
      <section className="card home-last" aria-label={t('Last workout')}>
        <div className="info">
          <span className="sub">{dayMonth(last.date)}</span>
          <b className="tagged">{session && <PlateOf session={session} />}{last.title}</b>
          <span className="sub">{last.recap.workSets} {t('sets')} · {dec((last.recap.volume / 1000).toFixed(1))} t</span>
          {shown && <span className="now">{shown.name}</span>}
        </div>
        {shown && <LiveModel key={shown.id} ex={shown} />}
        {done.length > 1 && (
          <div className="thumbs">
            {done.map((ex, i) => <button key={ex.id} type="button" aria-label={ex.name} aria-pressed={ex === shown} onClick={() => setPicked(i)}><ExerciseImage ex={ex} /></button>)}
          </div>
        )}
      </section>
    </>
  );
}
