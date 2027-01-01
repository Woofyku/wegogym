import { dec, t, tn } from '../i18n';
import { useMemo, useState, type ReactNode } from 'react';
import { bodyStat } from '../domain/body';
import { dayNumber } from '../domain/chart';
import { consistency, weekStreak } from '../domain/consistency';
import type { HomeSummary } from '../domain/insights';
import { weeklyKm } from '../domain/runs';
import { ExerciseImage } from './components';
import { Icon, type IconName } from './icons';
import { dayMonth, dayOfMonth, monthOnly, todayISO, weekdayInitials, weekdayName } from './lib/time';
import { LiveModel } from './Model3D';
import { PlateOf } from './PlaylistTag';
import { RaceGoalRow } from './RaceGoal';
import { href } from './router';
import { RunSheet } from './Run';
import { useStore } from './store';

/** Une ligne de l'accueil : ce que c'est, un aperçu, la valeur ; parfois un bouton pour ajouter tout de suite. */
export function HomeLine({ icon, label, to, value, children, action }: { icon: IconName; label: string; to: string; value: string; children?: ReactNode; action?: { icon: IconName; label: string; disabled?: boolean; go: () => void } }) {
  return (
    <div className="line-row">
      <a className="line" href={to}>
        <Icon name={icon} size={20} />
        <span className="grow">{label}</span>
        {children}
        {value && <span className="value">{value}</span>}
        {!action && <Icon name="chevron" size={16} />}
      </a>
      {action && <button type="button" className="icon-btn" aria-label={action.label} disabled={action.disabled} onClick={action.go}><Icon name={action.icon} size={20} /></button>}
    </div>
  );
}

/** Course : les kilomètres de la semaine, à côté des sept semaines d'avant. */
export function HomeRun({ runs }: { runs: HomeSummary['runs'] }) {
  const { data } = useStore();
  const [adding, setAdding] = useState(false);
  const weeks = useMemo(() => weeklyKm(data.runs, todayISO()), [data.runs]);
  const max = Math.max(...weeks.map((w) => w.km));
  const [done, target] = [runs?.done ?? 0, runs?.target ?? 2];
  const km = weeks.at(-1)!.km;
  return (
    <section aria-label={t('Running')}>
      <HomeLine icon="run" label={t('Running')} to={href('runs')} value={km > 0 ? t('{0} km', km) : `${done}/${target}`} action={{ icon: 'plus', label: t('Log a run'), go: () => setAdding(true) }}>
        {max > 0 && <span className="line-weeks" aria-hidden="true">{weeks.map((w) => <i key={w.weekStart} style={{ height: `${Math.max(8, (w.km / max) * 100)}%` }} />)}</span>}
      </HomeLine>
      <RaceGoalRow href={href('runs')} />
      {adding && <RunSheet run={null} onClose={() => setAdding(false)} />}
    </section>
  );
}

/** Poids du corps : la dernière mesure, et la courbe des trois derniers mois. */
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
    return pts.map((e) => [3 + ((dayNumber(e.date) - from) / Math.max(1, end - from)) * 74, 4 + (max === min ? 0.5 : (max - e.weightKg!) / (max - min)) * 20] as const);
  }, [data.body]);
  return (
    <HomeLine icon="scale" label={t('Body weight')} to={href('body')} value={weight ? `${dec(weight.value)} ${t('kg')}` : t('Add')}>
      {line && (
        <svg className="line-curve" viewBox="0 0 80 28" aria-hidden="true">
          <path d={`M${line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join('L')}`} />
          <circle cx={line.at(-1)![0]} cy={line.at(-1)![1]} r="3" />
        </svg>
      )}
    </HomeLine>
  );
}

export interface WeekDay { date: string; state: 'done' | 'today' | 'upcoming' | 'missed' | 'free'; /** Ce qui est prévu ou fait ce jour-là. */ names: string }

/** La semaine, un disque par jour : coché quand c'est fait, cerclé quand une séance est prévue. */
export function WeekStrip({ days, today }: { days: readonly WeekDay[]; today: string }) {
  const initials = weekdayInitials();
  return (
    <ul className="week-strip">
      {days.map((d, i) => (
        <li key={d.date} className={`${d.state}${d.date === today ? ' now' : ''}`}>
          <span aria-hidden="true">{initials[i]}</span>
          <i role="img" aria-label={[weekdayName(d.date), d.state === 'free' ? t('Rest') : t(`${d.state}|day`), d.names].filter(Boolean).join(', ')}>{d.state === 'done' ? <Icon name="check" size={18} stroke={3} /> : dayOfMonth(d.date)}</i>
        </li>
      ))}
    </ul>
  );
}

/** Régularité : douze semaines, une case par jour, plus vive quand la séance est plus longue. */
export function HomeConsistency({ done, target }: { done: number; target: number | null }) {
  const { data, history } = useStore();
  const today = todayISO();
  const { weeks, active } = useMemo(() => consistency(history, data.runs, today), [history, data.runs, today]);
  const streak = useMemo(() => weekStreak(history, data.runs, today), [history, data.runs, today]);
  const initials = weekdayInitials();
  return (
    <section className="home-week" aria-label={t('Consistency')}>
      <h2 className="section-title"><span><a href={href('year')}>{t('Consistency')}<Icon name="chevron" size={16} /></a></span></h2>
      <div className="card">
        <div className="heat" role="img" aria-label={t('{0} active days in {1} weeks', active, weeks.length)}>
          <span className="names">{initials.map((l, i) => <i key={i}>{l}</i>)}</span>
          {weeks.map((w, i) => {
            const first = w.days.find((d) => d.date.endsWith('-01'));
            const month = first ?? (i === 0 ? w.days[0]! : null);
            // le premier mois laisse la place au suivant s'il le touche
            const crowded = i === 0 && !first && weeks.slice(1, 3).some((x) => x.days.some((d) => d.date.endsWith('-01')));
            return (
              <span key={w.start}>
                {w.days.map((d) => <i key={d.date} className={`${d.level === null ? 'later' : `l${d.level}`}${d.date === today ? ' now' : ''}`} />)}
                <small>{month && !crowded && monthOnly(month.date)}</small>
              </span>
            );
          })}
        </div>
        <div className="row between heat-foot">
          <span><Icon name="flame" size={18} />{tn(streak, '{0} week in a row', '{0} weeks in a row')}</span>
          {target !== null && <span className="muted">{t('{0} of {1} this week', done, target)}</span>}
        </div>
      </div>
    </section>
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
      <section className="home-last" aria-label={t('Last workout')}>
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
