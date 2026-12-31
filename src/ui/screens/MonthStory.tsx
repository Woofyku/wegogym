import { dec, lang, t, tn } from '../../i18n';
import { useCallback, useEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { daysIn, muscleHeat } from '../../domain/body-heat';
import { formatWeight, muscleLabel } from '../../domain/format';
import { isMonthKey, monthReview } from '../../domain/month';
import { gradesGained, monthStory, type StoryPage } from '../../domain/month-story';
import { ExerciseImage } from '../components';
import { FlatBody } from '../FlatBody';
import { Icon } from '../icons';
import { gradeName, muscleName, RankBadge } from '../Rank';
import { swap } from '../router';
import { useStore } from '../store';
import { paintStatusBar } from '../lib/settings';
import { useShareMonth } from '../lib/share-month';
import { monthName, todayISO } from '../lib/time';

const calm = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Un appui plus long met en pause au lieu de tourner la page. */
const TAP = 250;

/** Un nombre qui monte jusqu'à sa valeur. */
function Count({ to }: { to: number }) {
  const [n, setN] = useState(() => (calm() ? to : 0));
  useEffect(() => {
    if (calm()) return;
    let frame = 0;
    const from = performance.now();
    const step = (now: number): void => {
      const x = Math.min(1, Math.max(0, (now - from) / 900));
      setN(x < 1 ? Math.round(to * (1 - (1 - x) ** 3)) : to);
      if (x < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [to]);
  return <>{dec(n)}</>;
}

const LOOK: Record<StoryPage['kind'], string> = { workouts: 'night', muscles: 'sand', record: 'accent', grade: 'night', runs: 'sand', end: 'night' };

/** Le mois en plein écran, page par page. Toucher à droite avance, à gauche revient, laisser le doigt met en pause. */
export function MonthStory({ month }: { month: string }) {
  const { data, history } = useStore();
  const valid = isMonthKey(month);
  const r = useMemo(() => monthReview({ month: valid ? month : '2000-01', sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, body: data.body }), [month, valid, history, data]);
  const scale = data.profile?.scale ?? null;
  const pages = useMemo(() => monthStory(r, scale ? gradesGained(r.month, { sessions: history, exercises: data.exercises, body: data.body, scale }) : []), [r, scale, history, data.exercises, data.body]);
  const { share, busy } = useShareMonth(r);
  const [at, setAt] = useState(0);
  const [held, setHeld] = useState(false);
  const down = useRef(0);
  const stage = useRef<HTMLElement>(null);
  const close = useCallback(() => (valid ? swap('month', month) : swap('month')), [valid, month]);
  const turn = useCallback((by: number) => setAt((i) => Math.min(pages.length - 1, Math.max(0, i + by))), [pages.length]);

  useEffect(() => {
    if (pages.length === 0) close();
  }, [pages.length, close]);
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') close();
      else if (e.key === 'ArrowRight') turn(1);
      else if (e.key === 'ArrowLeft') turn(-1);
      else if (e.key === 'p') setHeld((h) => !h);
    };
    window.addEventListener('keydown', key);
    return () => window.removeEventListener('keydown', key);
  }, [close, turn]);

  const page = pages[at];
  const look = page && LOOK[page.kind];
  // l'heure et la batterie sont posées sur la couleur de la page
  useEffect(() => {
    if (stage.current) paintStatusBar(getComputedStyle(stage.current).getPropertyValue('--fond').trim());
    return () => paintStatusBar();
  }, [look]);
  if (!page) return null;
  const word = monthName(r.month).replace(/ \d{4}$/, '');
  const name = lang() === 'fr' ? word.toLowerCase() : word;
  const exo = page.kind === 'record' ? data.exercises.find((e) => e.id === page.exerciseId) : undefined;
  const view: Record<StoryPage['kind'], () => ReactNode> = {
    workouts: () => page.kind === 'workouts' && (
      <>
        <div className="pic discs" aria-hidden="true">{Array.from({ length: Math.min(31, page.sessions) }, (_, i) => <i key={i} style={{ '--i': i } as CSSProperties} />)}</div>
        <b className="huge"><Count to={page.sessions} /></b>
        <p>{page.sessions === 1 ? t('workout in {0}', name) : t('workouts in {0}', name)}{page.more > 0 && <small>{t('{0} more than the month before', page.more)}</small>}</p>
      </>
    ),
    muscles: () => page.kind === 'muscles' && (
      <>
        <div className="pic"><FlatBody heat={muscleHeat(r.muscles, daysIn(r.month, todayISO()))} label={r.muscles.map((m) => muscleLabel(m.muscle)).join(', ')} /></div>
        <b className="huge"><Count to={page.sets} /></b>
        <p>{t('sets')}{page.top && <small>{t('Mostly {0}', muscleLabel(page.top).toLowerCase())}</small>}</p>
      </>
    ),
    record: () => page.kind === 'record' && (
      <>
        <div className="pic">{exo && <ExerciseImage ex={exo} className="poster" />}</div>
        <b className="huge"><Count to={page.to} /> <span>{t('kg')}</span></b>
        <p>{exo?.name}<small>{t('Your best was {0} kg', formatWeight(page.from))}</small></p>
      </>
    ),
    grade: () => page.kind === 'grade' && (
      <>
        <div className="pic"><RankBadge muscle={page.muscle} step={page.step} size={280} /></div>
        <b className="title">{muscleName(page.muscle)}</b>
        <p>{gradeName(page.step)}</p>
      </>
    ),
    runs: () => page.kind === 'runs' && (
      <>
        <div className="pic"><svg className="track" viewBox="0 0 280 180" aria-hidden="true"><rect x="14" y="14" width="252" height="152" rx="76" /><rect className="lap" x="14" y="14" width="252" height="152" rx="76" pathLength="1" /></svg></div>
        <b className="huge">{page.km > 0 ? <><Count to={Math.round(page.km * 10) / 10} /> <span>km</span></> : <Count to={page.runs} />}</b>
        <p>{tn(page.runs, '{0} run', '{0} runs')}</p>
      </>
    ),
    end: () => (
      <>
        <b className="title">{monthName(r.month)}</b>
        <div className="sum">
          {r.sessions > 0 && <span><b>{r.sessions}</b> {r.sessions === 1 ? t('workout') : t('workouts')}</span>}
          {r.sets > 0 && <span><b>{r.sets}</b> {t('sets')}</span>}
          {r.volume > 0 && <span><b>{dec((r.volume / 1000).toFixed(1))}</b> {t('tonnes')}</span>}
        </div>
        {r.sessions > 0 && <button type="button" className="btn big" disabled={busy} onClick={() => void share()}><Icon name="share" size={20} /> {t('Share this month')}</button>}
        <button type="button" className="btn big ghost" onClick={() => setAt(0)}><Icon name="again" size={20} /> {t('Play again')}</button>
      </>
    ),
  };
  const last = at === pages.length - 1;
  const tap = (by: number) => ({
    onPointerDown: () => { down.current = performance.now(); setHeld(true); },
    onPointerUp: () => setHeld(false),
    onPointerLeave: () => setHeld(false),
    onPointerCancel: () => setHeld(false),
    onClick: (e: { detail: number }) => { if (e.detail === 0 || performance.now() - down.current < TAP) turn(by); },
  });
  return (
    <section ref={stage} className={`story ${look}${held ? ' held' : ''}`} aria-label={t('{0} in review', monthName(r.month))} onContextMenu={(e) => e.preventDefault()}>
      <div className="ticks" aria-hidden="true">
        {pages.map((_, i) => <i key={i} className={i < at || (i === at && last) ? 'full' : i === at ? 'now' : ''} onAnimationEnd={() => turn(1)} />)}
      </div>
      <button type="button" className="icon-btn plain" aria-label={t('Close')} onClick={close}><Icon name="close" /></button>
      <div className="page" key={at} aria-live="polite">{view[page.kind]()}</div>
      <button type="button" className="turn before" aria-label={t('Previous page')} disabled={at === 0} {...tap(-1)} />
      {!last && <button type="button" className="turn after" aria-label={t('Next page')} {...tap(1)} />}
    </section>
  );
}
