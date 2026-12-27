import { dec, t, tn } from '../../i18n';
import { useMemo } from 'react';
import { muscleLabel } from '../../domain/format';
import { addDays } from '../../domain/planning';
import { weeklyMuscleFrequency } from '../../domain/insights';
import { weekStartOf } from '../../domain/stats';
import { weekReview, type WeekTip } from '../../domain/week-review';
import { BackButton, Empty } from '../components';
import { Icon } from '../icons';
import { MealFactRows, MealWeekRows } from '../Meal';
import { MusclesMap } from '../Muscles';
import { plateauTip } from '../Plateau';
import { href } from '../router';
import { useStore } from '../store';
import { signed, todayISO, weekRange } from '../lib/time';

function tipText(tip: WeekTip, nameOf: (id: string) => string): string {
  switch (tip.kind) {
    case 'sessions':
      return tn(tip.missing, 'Get all your workouts in: {0} was missing', 'Get all your workouts in: {0} were missing');
    case 'muscle':
      return t('Work the muscle you left out: {0}', muscleLabel(tip.muscle));
    case 'protein':
      return t('Protein at every meal: {0} of {1} this week', tip.done, tip.total);
    case 'veg':
      return t('Vegetables more often: {0} of {1} meals this week', tip.done, tip.total);
    case 'plateau':
      return t('{0}: {1}', nameOf(tip.plateau.exerciseId), plateauTip(tip.plateau.tip, nameOf));
    case 'creatine':
      return t('Creatine every day: {0} of 7 this week', tip.days);
    case 'runs':
      return tn(tip.missing, 'Go for {0} more run', 'Go for {0} more runs');
    case 'none':
      return t('Nothing to fix. Keep going.');
  }
}

const DATE = /^\d{4}-\d{2}-\d{2}$/;

/** Bilan d'une semaine (`#/week/<lundi>`), à lire en un écran. */
export function Week({ start }: { start: string | undefined }) {
  const { data, history } = useStore();
  const today = todayISO();
  const now = weekStartOf(today);
  const asked = start && DATE.test(start) && !Number.isNaN(Date.parse(start)) ? weekStartOf(start) : now;
  const key = asked > now ? now : asked;
  const first = useMemo(() => {
    const dates = [...history.flatMap((s) => (s.date ? [s.date] : [])), ...data.meals.map((m) => m.date), ...data.runs.map((r) => r.date)].sort();
    return weekStartOf(dates[0] ?? today);
  }, [history, data.meals, data.runs, today]);
  const r = useMemo(() => weekReview({ ...data, sessions: history, weekStart: key, today }), [data, history, key, today]);
  const nameOf = (id: string): string => data.exercises.find((e) => e.id === id)?.name ?? '';
  const body = r.bodyWeight;
  const frequency = useMemo(() => weeklyMuscleFrequency(history, data.exercises, key), [history, data.exercises, key]);

  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <BackButton to={href()} />
        </div>
        <div className="row between">
          <h1 className="page-title">{weekRange(key, addDays(key, 6))}</h1>
          <span className="row" style={{ gap: 8 }}>
            {key > first && <a className="icon-btn" href={href('week', addDays(key, -7))} aria-label={t('Previous week')}><Icon name="back" /></a>}
            {key < now && <a className="icon-btn" href={href('week', addDays(key, 7))} aria-label={t('Next week')}><Icon name="chevron" /></a>}
          </span>
        </div>
        {!r.empty && (
          <div className="stat3" style={{ textAlign: 'left' }} aria-label={t('Totals')} role="group">
            <div><b>{r.sessions}{r.quota && <small>/{r.quota.target}</small>}</b><span>{r.sessions === 1 ? t('workout') : t('workouts')}</span></div>
            <div><b>{r.sets}</b><span>{t('sets')}</span></div>
            <div><b>{dec((r.volume / 1000).toFixed(1))} t</b><span>{t('volume')}{r.vsPrevious?.volumePct != null && r.days === 7 && ` (${signed(r.vsPrevious.volumePct)}%)`}</span></div>
          </div>
        )}
      </header>

      {r.empty && <Empty>{t('Nothing logged this week.')}</Empty>}
      {r.tip && (
        <section className="card week-tip" aria-label={t('For next week')}>
          <span className="eyebrow">{t('For next week')}</span>
          <b>{tipText(r.tip, nameOf)}</b>
        </section>
      )}
      {r.progress.length > 0 && (
        <section className="card stack" aria-label={t('Progress')}>
          <h2 className="sep-title">{t('Heavier than ever')}</h2>
          {r.progress.map((p) => (
            <a key={p.exerciseId} className="row between" href={href('exercises', p.exerciseId)} style={{ textDecoration: 'none', color: 'inherit', fontWeight: 600 }}>
              <span>{nameOf(p.exerciseId)}</span>
              <span style={{ whiteSpace: 'nowrap' }}><span className="muted small">{dec(p.from)} → </span><span className="wt">{dec(p.to)}</span> <span className="muted small">{t('kg')}</span></span>
            </a>
          ))}
        </section>
      )}
      {r.muscles.length > 0 && (
        <section className="card" aria-label={t('Sets per muscle')}>
          <h2 className="sep-title" style={{ marginBottom: 6 }}>{t('Sets per muscle')}</h2>
          <MusclesMap worked={frequency} />
          {r.muscles.map((m) => <div key={m.muscle} className="hbar"><span>{muscleLabel(m.muscle)}</span><i style={{ width: `${(m.sets / r.muscles[0]!.sets) * 100}%` }} /><span>{m.sets}</span></div>)}
          {r.forgotten.length > 0 && r.days === 7 && (
            <div className="stack" style={{ marginTop: 14 }}>
              <h3 className="eyebrow" style={{ margin: 0 }}>{t('Left out')}</h3>
              <div className="chips">{r.forgotten.map((m) => <span key={m} className="chip">{muscleLabel(m)}</span>)}</div>
            </div>
          )}
        </section>
      )}
      {(r.meals.total > 0 || r.creatine !== null || r.whey > 0) && (
        <section className="card flush divided" aria-label={t('Meals')}>
          {r.meals.total > 0 && <MealWeekRows total={r.meals.total} byTag={r.meals.byTag} />}
          <MealFactRows facts={r.facts} />
          {r.creatine !== null && <div className="row between fact"><span>{t('Creatine')}</span><b>{r.creatine}/{r.days}</b></div>}
          {r.whey > 0 && <div className="row between fact"><span>{t('Whey shake')}</span><b>{r.whey}</b></div>}
        </section>
      )}
      {(r.runs > 0 || r.runTarget !== null || body) && (
        <section className="card flush divided" aria-label={t('Also this week')}>
          {(r.runs > 0 || r.runTarget !== null) && <div className="row between fact"><span>{t('Running')}</span><b>{r.runs}{r.runTarget !== null && `/${r.runTarget}`}{r.km > 0 && ' · ' + t('{0} km', r.km)}</b></div>}
          {body && <div className="row between fact"><span>{t('Body weight')}</span><b>{body.from !== null && `${dec(body.from)} → `}{dec(body.to)} {t('kg')}</b></div>}
        </section>
      )}
    </div>
  );
}
