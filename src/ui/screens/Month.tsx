import { dec, t, tn } from '../../i18n';
import { useMemo, useState } from 'react';
import { muscleLabel } from '../../domain/format';
import { activeMonths, isMonthKey, monthOf, monthReview, shiftMonth } from '../../domain/month';
import { BackButton, Empty } from '../components';
import { Icon } from '../icons';
import { href } from '../router';
import { useStore } from '../store';
import { download } from '../lib/backup-file';
import { monthImage } from '../lib/month-image';
import { monthName, signed, todayISO } from '../lib/time';

export function Month({ month }: { month: string | undefined }) {
  const { data, history, toast } = useStore();
  const now = monthOf(todayISO());
  const months = useMemo(() => activeMonths(history, data.runs).filter((m) => m <= now), [history, data.runs, now]);
  const key = month && isMonthKey(month) && month <= now ? month : (months[0] ?? now);
  const r = useMemo(() => monthReview({ month: key, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, body: data.body }), [key, history, data]);
  const [busy, setBusy] = useState(false);
  const nameOf = (id: string): string => data.exercises.find((e) => e.id === id)?.name ?? '';
  const first = months.at(-1) ?? now;

  const share = async () => {
    setBusy(true);
    try {
      const blob = await monthImage(r, nameOf, data.settings.palette);
      if (!blob) return toast(t('This phone cannot create the image.'), true);
      const file = new File([blob], `wegogym-${key}.png`, { type: 'image/png' });
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file] }).catch((e: unknown) => {
          // fermer la feuille de partage n'est pas une erreur
          if (!(e instanceof DOMException && e.name === 'AbortError')) download(blob, file.name);
        });
      } else {
        download(blob, file.name);
        toast(t('Image downloaded'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <BackButton to={href('history')} />
        </div>
        <div className="row between">
          <h1 className="page-title">{monthName(key)}</h1>
          <span className="row" style={{ gap: 8 }}>
            {key > first && <a className="icon-btn" href={href('month', shiftMonth(key, -1))} aria-label={t('Previous month')}><Icon name="back" /></a>}
            {key < now && <a className="icon-btn" href={href('month', shiftMonth(key, 1))} aria-label={t('Next month')}><Icon name="chevron" /></a>}
          </span>
        </div>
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
          <button type="button" className="btn primary big" disabled={busy} onClick={() => void share()}><Icon name="share" size={20} /> {t('Share this month')}</button>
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
