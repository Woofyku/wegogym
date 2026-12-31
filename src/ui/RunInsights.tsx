import { dec, t, tn } from '../i18n';
import { useMemo } from 'react';
import { legDays, legsEffect, pacingSummary, raceTimes } from '../domain/run-insights';
import type { Run } from '../domain/types';
import { clock } from '../domain/stopwatch';
import { dayMonth, todayISO } from './lib/time';
import { duration } from './Run';
import { useStore } from './store';

/** Temps sur 5 et 10 km : ce qu'on peut viser, et ce qui a été fait. */
export function RaceTimes({ runs, onOpen }: { runs: readonly Run[]; onOpen: (r: Run) => void }) {
  const times = useMemo(() => raceTimes(runs, todayISO()), [runs]);
  if (times.length === 0) return null;
  return (
    <>
      <h2 className="section-title">{t('Estimated times')}</h2>
      <section className="card flush divided" aria-label={t('Estimated times')}>
        {times.map(({ km, estimate, best }) => (
          <button key={km} type="button" className="list-row" onClick={() => onOpen((estimate ?? best)!.run)}>
            <span className="meta"><span className="name">{t('{0} km', km)}</span>{best && <><br /><span className="sub">{t('Best run: {0}, {1}', duration(best.seconds / 60), dayMonth(best.run.date))}</span></>}</span>
            <span className="wt" style={{ fontSize: 20 }}>{estimate ? duration(estimate.seconds / 60) : '–'}</span>
          </button>
        ))}
      </section>
    </>
  );
}

/** Gestion de l'effort sur les dernières courses, et effet d'une séance jambes la veille. */
export function RunHabits({ runs }: { runs: readonly Run[] }) {
  const { data, history } = useStore();
  const pace = useMemo(() => pacingSummary(runs), [runs]);
  const legs = useMemo(() => legsEffect(runs, legDays(history, data.exercises), todayISO()), [runs, history, data.exercises]);
  if (!pace && !legs) return null;
  const gap = legs ? legs.after - legs.rested : 0;
  return (
    <>
      {pace && (
        <section className="card" aria-label={t('Even pace')}>
          <div className="row between" style={{ marginBottom: 10 }}><h2 className="sep-title">{t('Even pace')}</h2><span className="muted small">{tn(pace.steady + pace.fade + pace.strong, '{0} run', '{0} runs')}</span></div>
          <div className="stat3" style={{ textAlign: 'left' }}>
            <div><b>{pace.steady}</b><span>{t('steady')}</span></div>
            <div><b>{pace.fade}</b><span>{t('started too fast')}</span></div>
            <div><b>{pace.strong}</b><span>{t('finished stronger')}</span></div>
          </div>
        </section>
      )}
      {legs && (
        <section className="card row between" aria-label={t('The day after legs')}>
          <span><b>{t('The day after legs')}</b><br /><span className="muted small">{t('{0} instead of {1} /km', clock(legs.after), clock(legs.rested))} · {tn(legs.runs, '{0} run', '{0} runs')}</span></span>
          <b style={{ textAlign: 'right' }}>{gap === 0 ? t('no change') : gap > 0 ? t('{0} s slower', dec(gap)) : t('{0} s faster', dec(-gap))}</b>
        </section>
      )}
    </>
  );
}
