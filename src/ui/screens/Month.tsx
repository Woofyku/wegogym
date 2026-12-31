import { dec, t, tn } from '../../i18n';
import { useEffect, useMemo, useRef } from 'react';
import { daysIn, muscleHeat } from '../../domain/body-heat';
import { muscleLabel } from '../../domain/format';
import { activeMonths, isMonthKey, monthOf, monthReview } from '../../domain/month';
import { BackButton, Empty } from '../components';
import { FlatBody } from '../FlatBody';
import { Icon } from '../icons';
import { href, swap } from '../router';
import { useStore } from '../store';
import { useShareMonth } from '../lib/share-month';
import { monthName, monthShort, signed, todayISO } from '../lib/time';

export function Month({ month }: { month: string | undefined }) {
  const { data, history } = useStore();
  const today = todayISO();
  const now = monthOf(today);
  const months = useMemo(() => activeMonths(history, data.runs).filter((m) => m <= now), [history, data.runs, now]);
  const key = month && isMonthKey(month) && month <= now ? month : (months[0] ?? now);
  const r = useMemo(() => monthReview({ month: key, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, body: data.body }), [key, history, data]);
  const nameOf = (id: string): string => data.exercises.find((e) => e.id === id)?.name ?? '';
  const { share, busy } = useShareMonth(r);
  // tous les mois où il s'est passé quelque chose, et celui qu'on regarde
  const strip = [...new Set([...months, key])].sort();
  const row = useRef<HTMLElement>(null);
  useEffect(() => { row.current?.querySelector('[aria-current]')?.scrollIntoView?.({ block: 'nearest', inline: 'center' }); }, [key]);
  const said = r.muscles.map((m) => `${muscleLabel(m.muscle)}, ${m.sets} ${t('sets')}`).join('. ');

  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <BackButton to={href('history')} />
          {r.sessions > 0 && <button type="button" className="icon-btn" disabled={busy} aria-label={t('Share this month')} onClick={() => void share()}><Icon name="share" /></button>}
        </div>
        <h1 className="page-title">{monthName(key)}</h1>
        <nav className="chips scroll months" aria-label={t('Months')} ref={row}>
          {strip.map((m) => <a key={m} className={`chip${m === key ? ' on' : ''}`} href={href('month', m)} aria-current={m === key ? 'page' : undefined} aria-label={monthName(m)} onClick={(e) => { e.preventDefault(); swap('month', m); }}>{monthShort(m)}</a>)}
        </nav>
        <div className="stat3" style={{ textAlign: 'left' }} aria-label={t('Totals')} role="group">
          <div><b>{r.sessions}</b><span>{r.sessions === 1 ? t('workout') : t('workouts')}{r.vsPrevious && ` (${signed(r.vsPrevious.sessions)})`}</span></div>
          <div><b>{r.sets}</b><span>{t('sets')}</span></div>
          <div><b>{dec((r.volume / 1000).toFixed(1))} t</b><span>{t('volume')}{r.vsPrevious?.volumePct != null && ` (${signed(r.vsPrevious.volumePct)}%)`}</span></div>
        </div>
      </header>

      {r.sessions === 0 && r.runs === 0 ? (
        <Empty>{t('No workout this month.')}</Empty>
      ) : (
        <>
          {r.muscles.length > 0 && <section className="month-body" aria-label={t('Muscles')}><FlatBody heat={muscleHeat(r.muscles, daysIn(key, today))} label={said} /></section>}
          <a className="btn primary big" href={href('month', key, 'story')}><Icon name="play" size={18} /> {t('Play this month')}</a>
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
          {r.bestLift && (
            <section className="card row between" aria-label={t('Best estimated 1RM')}>
              <span><span className="eyebrow">{t('Best estimated 1RM')}</span><br /><b>{nameOf(r.bestLift.exerciseId)}</b></span>
              <span style={{ whiteSpace: 'nowrap' }}><span className="wt" style={{ fontSize: 24 }}>{dec(r.bestLift.oneRepMax)}</span> <span className="muted small">{t('kg')}</span></span>
            </section>
          )}
          {r.muscles.length > 0 && (
            <section className="card" aria-label={t('Sets per muscle')}>
              <h2 className="sep-title" style={{ marginBottom: 6 }}>{t('Sets per muscle')}</h2>
              {r.muscles.map((m) => <div key={m.muscle} className="hbar"><span>{muscleLabel(m.muscle)}</span><i style={{ width: `${(m.sets / r.muscles[0]!.sets) * 100}%` }} /><span>{m.sets}</span></div>)}
            </section>
          )}
          {r.forgotten.length > 0 && (
            <section className="card stack" aria-label={t('Not trained this month')}>
              <h2 className="sep-title">{t('Not trained this month')}</h2>
              <div className="chips">{r.forgotten.map((m) => <span key={m} className="chip">{muscleLabel(m)}</span>)}</div>
            </section>
          )}
          {(r.runs > 0 || r.bodyWeight || r.minutes > 0) && (
            <section className="card flush divided" aria-label={t('Also this month')}>
              {r.minutes > 0 && <div className="row between"><span>{t('Time in the gym')}</span><b>{Math.floor(r.minutes / 60)} h {String(r.minutes % 60).padStart(2, '0')}</b></div>}
              {r.runs > 0 && <div className="row between"><span>{t('Running')}</span><b>{tn(r.runs, '{0} run', '{0} runs')}{r.km > 0 && ' · ' + t('{0} km', r.km)}</b></div>}
              {r.bodyWeight && <div className="row between"><span>{t('Body weight')}</span><b>{dec(r.bodyWeight.from)} → {dec(r.bodyWeight.to)} {t('kg')}</b></div>}
            </section>
          )}
        </>
      )}
    </div>
  );
}
