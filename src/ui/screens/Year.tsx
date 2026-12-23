import { useMemo } from 'react';
import { dec, t, tn } from '../../i18n';
import { activeYears, yearView, type YearDay } from '../../domain/year';
import { BackButton } from '../components';
import { Icon } from '../icons';
import { href } from '../router';
import { useStore } from '../store';
import { monthName, todayISO } from '../lib/time';

const kind = (d: YearDay, today: string): string => [d.sessions > 0 && 'gym', d.runs > 0 && 'run', d.date === today && 'today', d.date > today && 'later'].filter(Boolean).join(' ');

/** L'année d'un coup d'œil : une case par jour ; toucher un mois ouvre son bilan. */
export function Year({ year }: { year: string | undefined }) {
  const { data, history } = useStore();
  const today = todayISO();
  const now = today.slice(0, 4);
  const first = useMemo(() => activeYears(history, data.runs).at(-1) ?? now, [history, data.runs, now]);
  const key = year && /^\d{4}$/.test(year) && year <= now ? year : now;
  const v = useMemo(() => yearView(key, history, data.runs), [key, history, data.runs]);
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <BackButton to={href('history')} />
          <span className="row" style={{ gap: 8 }}>
            {key > first && <a className="icon-btn" href={href('year', String(Number(key) - 1))} aria-label={t('Previous year')}><Icon name="back" /></a>}
            {key < now && <a className="icon-btn" href={href('year', String(Number(key) + 1))} aria-label={t('Next year')}><Icon name="chevron" /></a>}
          </span>
        </div>
        <h1 className="page-title">{key}</h1>
        <div className="stat3" style={{ textAlign: 'left' }} role="group" aria-label={t('Totals')}>
          <div><b>{v.sessions}</b><span><i className="yd gym" />{v.sessions === 1 ? t('workout') : t('workouts')}</span></div>
          <div><b>{v.runs}</b><span><i className="yd run" />{tn(v.runs, 'run|count', 'runs|count')}</span></div>
          <div><b>{v.bestStreak}</b><span>{tn(v.bestStreak, 'week in a row', 'weeks in a row')}</span></div>
        </div>
        {v.km > 0 && <span className="muted">{t('{0} km run', dec(v.km))}</span>}
      </header>
      <div className="year">
        {v.months.map((m) => {
          const name = monthName(m.key).replace(/ \d{4}$/, '');
          const days = (
            <>
              <b>{name}</b>
              <span className="days" aria-hidden="true">
                {Array.from({ length: m.offset }, (_, i) => <i key={`v${i}`} />)}
                {m.days.map((d) => <i key={d.date} className={`yd ${kind(d, today)}`} />)}
              </span>
            </>
          );
          const said = `${name}: ${tn(m.sessions, '{0} session', '{0} sessions')}, ${tn(m.runs, '{0} run', '{0} runs')}`;
          return m.sessions + m.runs > 0 ? <a key={m.key} href={href('month', m.key)} aria-label={said}>{days}</a> : <div key={m.key}>{days}</div>;
        })}
      </div>
    </div>
  );
}
