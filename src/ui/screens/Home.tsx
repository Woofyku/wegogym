import { dec, t, tn } from '../../i18n';
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { formatWeight, muscleLabel } from '../../domain/format';
import { goalProgress, goalSteps } from '../../domain/goals';
import { homeSummary } from '../../domain/insights';
import { addDays, setTemplateDay, setWeekDays, trainingDays } from '../../domain/planning';
import { backupDue } from '../../domain/backup-reminder';
import type { HomeBlock } from '../../domain/home-layout';
import { isLightWeek } from '../../domain/light-week';
import { weekStreak } from '../../domain/consistency';
import type { Heat } from '../../domain/body-heat';
import { monthOf, shiftMonth } from '../../domain/month';
import { plateaus } from '../../domain/plateau';
import { currentExercise } from '../../domain/session-builder';
import { playlistMuscles } from '../../domain/playlist-editor';
import type { Exercise, Muscle, Playlist, Session } from '../../domain/types';
import { weekReview, weekToReview } from '../../domain/week-review';
import { CancelWorkout } from '../CancelWorkout';
import { Empty, exerciseModel, Segments, Sheet } from '../components';
import { HomeMeals } from '../Meal';
import { LiveModel } from '../Model3D';
import { HomeBalance, HomeMuscles } from '../Muscles';
import { MyAvatar } from '../Avatar';
import { HomeRank } from '../Rank';
import { Plate } from '../PlaylistTag';
import { Icon } from '../icons';
import { PlateauRow } from '../Plateau';
import { LightWeekCard } from '../LightWeek';
import { HomeBody, HomeConsistency, HomeLast, HomeRun, WeekStrip, type WeekDay } from '../HomeBlocks';
import { FlatBody } from '../FlatBody';
import { Ring } from '../Ring';
import { ShortWorkoutSheet } from '../ShortWorkout';
import { useBackup } from '../lib/backup-file';
import { titleSize } from '../lib/fit';
import { useStartWorkout } from '../lib/start';
import { go, href } from '../router';
import { CloudReminder } from '../Cloud';
import { clientId } from '../lib/google';
import { useStore } from '../store';
import { weekdayInitials, dayOfMonth, longDay, monthName, nowISO, todayISO, weekdayShort, weekRange } from '../lib/time';

/** Les muscles de la séance à l'affiche, les plus travaillés d'abord. */
function heroMuscles(session: Session | null, list: Playlist | undefined, exercises: readonly Exercise[]): Muscle[] {
  if (!session) return list ? playlistMuscles(list, exercises) : [];
  const byId = new Map(exercises.map((e) => [e.id, e.muscle]));
  const count = new Map<Muscle, number>();
  for (const e of session.exercises) { const m = byId.get(e.exerciseId); if (m) count.set(m, (count.get(m) ?? 0) + 1); }
  return [...count].sort((a, b) => b[1] - a[1]).map(([m]) => m);
}

const STUCK_SHOWN = 3;
const ROWS: ReadonlySet<HomeBlock> = new Set(['meals', 'run', 'body', 'muscles', 'balance']);
export function Home() {
  const store = useStore();
  const { data, history, local, active, saveSettings } = store;
  const today = todayISO();
  const [sheet, setSheet] = useState<'days' | 'start' | 'short' | 'cancel' | null>(null);

  const summary = useMemo(() => homeSummary({ plan: data.plan, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, today }), [data, history, today]);
  const byId = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);

  const start = useStartWorkout();
  const backup = useBackup();
  // branché à Drive : c'est son rappel à lui qui compte
  const unsaved = data.settings.drive && clientId() ? null : backupDue(data.sessions, data.meals, data.settings.backup, nowISO());
  const allStuck = useMemo(() => plateaus({ ...data, sessions: history, today }), [data, history, today]);
  const light = isLightWeek(data.plan, today);
  // en semaine légère on ne cherche pas à progresser
  const stuck = light ? [] : allStuck.slice(0, STUCK_SHOWN);
  const nameOf = (id: string): string => byId.get(id)?.name ?? '';
  // le dimanche, la semaine qui se termine ; le lundi, celle d'hier
  const reviewWeek = weekToReview(today, summary.weekStart);
  const weekDone = reviewWeek !== null && !weekReview({ ...data, sessions: history, weekStart: reviewWeek, today }).empty ? reviewWeek : null;
  // les premiers jours du mois : le bilan du mois d'avant
  const lastMonth = shiftMonth(monthOf(today), -1);
  const review = dayOfMonth(today) <= 7 && history.some((x) => x.date?.startsWith(lastMonth));

  const goals = local.exercises.filter((e) => e.goalKg !== null);
  const worked = summary.muscleFrequency;
  const workedSet = new Set(worked.map((m) => m.muscle));
  // muscles prévus cette semaine (playlists au planning) mais pas encore travaillés : affichés en gris
  const planned = new Set<Muscle>();
  for (const d of summary.week.days) for (const p of d.planned) {
    const pl = data.playlists.find((x) => x.id === p.playlistId);
    if (pl) for (const m of playlistMuscles(pl, data.exercises)) planned.add(m);
  }
  const waiting = [...planned].filter((m) => !workedSet.has(m));

  // la séance à l'affiche : celle en cours, ou la prochaine prévue
  const list = active ? undefined : data.playlists.find((p) => p.id === summary.next?.playlistId);
  // séance du jour terminée, rien d'autre prévu aujourd'hui : on le dit, et on n'insiste pas
  const doneToday = active || summary.next?.isToday ? undefined : history.filter((s) => s.date === today).at(-1);
  const title = active?.title ?? doneToday?.title ?? list?.name;
  const when = active ? t('In progress') : doneToday ? t('Done for today') : !list || !summary.next ? '' : summary.next.isToday ? t('Today') : `${weekdayShort(summary.next.date)} ${dayOfMonth(summary.next.date)}`;
  // la figure fait le premier exo qui a un dessin, ou celui en cours
  const drawn = (ids: readonly (string | undefined)[]) => ids.flatMap((id) => byId.get(id ?? '') ?? []).find((e, _, all) => exerciseModel(e) !== null || e.imageId !== null || all.length === 1);
  const heroEx = active
    ? byId.get(active.exercises[currentExercise(active)]?.exerciseId ?? '')
    : drawn(doneToday ? doneToday.exercises.filter((e) => e.sets.length > 0).map((e) => e.exerciseId) : ((list ?? data.playlists[0])?.slots ?? []).map((x) => x.exerciseIds.find((id) => byId.has(id))));

  const week = summary.week;
  const quota = summary.quota;
  const open = trainingDays(data.plan, summary.weekStart) ?? [];
  const days: WeekDay[] = week.days.map((d) => {
    const done = history.filter((s) => s.date === d.date);
    const planned = d.planned.flatMap((p) => data.playlists.find((x) => x.id === p.playlistId)?.name ?? []);
    const state = done.length > 0 ? 'done' : planned.length === 0 && !open.includes(d.weekday) ? 'free' : d.date === today ? 'today' : d.date < today ? 'missed' : 'upcoming';
    return { date: d.date, state, names: (done.length > 0 ? done.map((s) => s.title) : planned).join(', ') };
  });
  const streak = useMemo(() => weekStreak(history, data.runs, today), [history, data.runs, today]);
  const shownMuscles = heroMuscles(doneToday ?? active ?? null, list, data.exercises);

  const blocks: Record<HomeBlock, ReactNode> = {
    stuck: (
      <>
        {stuck.length > 0 && <h2 className="section-title">{t('Stuck exercises')}</h2>}
        <LightWeekCard plateaus={allStuck} />
        {stuck.length > 0 && <div className="lines">{stuck.map((p) => <PlateauRow key={p.exerciseId} plateau={p} nameOf={nameOf} />)}</div>}
      </>
    ),
    week: (
      <section className="home-week" aria-label={t('This week')}>
        <h2 className="section-title"><span><a href={href('week', summary.weekStart)} aria-label={t('Review')}>{t('This week')}<Icon name="chevron" size={16} /></a></span><button type="button" className="link" onClick={() => setSheet('days')}>{quota ? t('Edit days') : t('Choose days')}</button></h2>
        <div className="card week-card">
          <WeekStrip days={days} today={today} />
          <div className="week-figures">
            <div><b>{dec((summary.volumeThisWeek / 1000).toFixed(1))}<small>t</small></b><span>{t('Volume')}</span></div>
            <div><b>{summary.setsThisWeek}</b><span>{t('Sets')}</span></div>
            <div><b>{summary.recordsThisWeek}</b><span>{t('Records')}</span></div>
            {quota && <Ring size={72} width={7} part={quota.done / Math.max(1, quota.target)} label={t('{0} of {1} this week', quota.done, quota.target)}><b>{quota.done}/{quota.target}</b><span>{t('days')}</span></Ring>}
          </div>
        </div>
      </section>
    ),
    consistency: history.length > 0 && <HomeConsistency done={quota?.done ?? 0} target={quota?.target ?? null} />,
    rank: <HomeRank />,
    meals: <HomeMeals />,
    muscles: <HomeMuscles worked={worked} waiting={waiting} week={summary.weekStart} />,
    balance: <HomeBalance />,
    run: <HomeRun runs={summary.runs} />,
    goals: goals.length > 0 && (
        <>
          <h2 className="section-title">{t('Goals')}</h2>
          <section className="lines" aria-label={t('Goals')}>
            {goals.map((ex) => <GoalRow key={ex.id} ex={ex} sessions={local.sessions} />)}
          </section>
        </>
      ),
    body: <HomeBody />,
    last: summary.lastSession && <HomeLast last={summary.lastSession} />,
  };

  // les blocs d'une ligne qui se suivent forment une seule liste
  const groups = data.settings.home.order.filter((id) => !data.settings.home.hidden.includes(id)).reduce<HomeBlock[][]>((all, id) => {
    const last = all.at(-1);
    if (last && ROWS.has(id) && ROWS.has(last[0]!)) last.push(id);
    else all.push([id]);
    return all;
  }, []);

  return (
    <div className="screen home">
      <header className="top hero">
        <div className="topbar">
          <span className="home-day">{longDay(today)}</span>
          <span className="row top-links">
            {streak > 0 && <a className="streak" href={href('year')} aria-label={tn(streak, '{0} week in a row', '{0} weeks in a row')}><Icon name="flame" size={18} />{streak}</a>}
            <a className="icon-btn" href={href('profile')} aria-label={t('My profile')}><MyAvatar size={36} /></a>
            <a className="icon-btn" href={href('settings')} aria-label={t('Settings')}><Icon name="sliders" /></a>
          </span>
        </div>
        <section className="next-up" aria-label={t('Next workout')}>
          <div className="stage">
            {title && <span className="when"><span className="day">{doneToday && <i><Icon name="check" size={12} stroke={3.5} /></i>}{when}</span><span className="size">{t('{0} exercises', (active ?? doneToday)?.exercises.length ?? list!.slots.length)}</span></span>}
            <h1 className={title ? '' : 'long'} style={title ? ({ '--fit': `${titleSize(title, 320, 104)}px` } as CSSProperties) : undefined}>{title ?? t('Ready when you are')}</h1>
            {heroEx && (
              <div className="show">
                {shownMuscles.length > 0 && <FlatBody heat={Object.fromEntries(shownMuscles.map((m, i) => [m, i < 3 ? 1 : 0.5])) as Heat} label={shownMuscles.map(muscleLabel).join(', ')} />}
                <LiveModel key={heroEx.id} ex={heroEx} />
              </div>
            )}
          </div>
          {active ? (
            <button type="button" className="btn primary big" onClick={() => go('workout', active.id)}><Icon name="play" size={18} /> {t('Resume workout')}</button>
          ) : doneToday ? (
            <button type="button" className="btn big" onClick={() => setSheet('start')}>{t('Train again')}</button>
          ) : list ? (
            <button type="button" className="btn primary big" onClick={() => void start(list.id)}><Icon name="play" size={18} /> {t('Start workout')}</button>
          ) : data.playlists.length > 0 ? (
            <button type="button" className="btn primary big" onClick={() => setSheet('start')}><Icon name="play" size={18} /> {t('Start a workout')}</button>
          ) : (
            <a className="btn primary big" href={href('import')}><Icon name="upload" size={18} /> {t('Import my notebooks')}</a>
          )}
          {(active || (list && !doneToday)) && (
            <div className="hero-links">
              {active && <button type="button" onClick={() => setSheet('cancel')}>{t('Cancel workout')}</button>}
              {list && list.slots.length > 1 && <button type="button" onClick={() => setSheet('short')}>{t('Short workout')}</button>}
              {list && <button type="button" onClick={() => setSheet('start')}>{t('Choose another workout')}</button>}
            </div>
          )}
        </section>
      </header>

      <CloudReminder />
      {unsaved && (
        <section className="card reminder" aria-label={t('Backup reminder')}>
          <span className="row"><span style={{ color: 'var(--ac)', display: 'flex' }}><Icon name="shield" size={24} /></span><b>{[unsaved.workouts > 0 && tn(unsaved.workouts, '{0} workout', '{0} workouts'), unsaved.meals > 0 && tn(unsaved.meals, '{0} meal', '{0} meals')].filter(Boolean).join(` ${t('and')} `)} {t('not backed up yet')}</b></span>
          <div className="row">
            <button type="button" className="btn primary" disabled={backup.busy} onClick={() => void backup.send()}>{t('Save a backup')}</button>
            <button type="button" className="btn" onClick={() => void saveSettings({ backup: { ...data.settings.backup, snoozedAt: nowISO() } })}>{t('Later')}</button>
          </div>
        </section>
      )}
      {weekDone && (
        <a className="card row between" href={href('week', weekDone)} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span><span className="eyebrow">{t('Week in review')}</span><br /><b>{weekRange(weekDone, addDays(weekDone, 6))}</b></span>
          <Icon name="chevron" />
        </a>
      )}
      {review && (
        <a className="card row between" href={href('month', lastMonth, 'story')} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span><span className="eyebrow">{t('Month in review')}</span><br /><b>{monthName(lastMonth)}</b></span>
          <Icon name="play" />
        </a>
      )}

      {groups.map((ids) => (ROWS.has(ids[0]!) ? <div key={ids[0]} className="rows">{ids.map((id) => <Fragment key={id}>{blocks[id]}</Fragment>)}</div> : <Fragment key={ids[0]}>{blocks[ids[0]!]}</Fragment>))}
      <a className="btn big ghost" href={href('home')}><Icon name="pencil" size={18} /> {t('Edit my home screen')}</a>

      {data.exercises.length > 0 && history.length === 0 && data.playlists.length === 0 && (
        <Empty>{t('No history yet.')} <a className="link" href={href('import')}>{t('Import your notebooks')}</a></Empty>
      )}

      {backup.sheet}
      {sheet === 'days' && <DaysSheet weekStart={summary.weekStart} onClose={() => setSheet(null)} />}
      {sheet === 'cancel' && active && <CancelWorkout session={active} onClose={() => setSheet(null)} onDone={() => setSheet(null)} />}
      {sheet === 'short' && list && <ShortWorkoutSheet playlist={list} onClose={() => setSheet(null)} />}
      {sheet === 'start' && (
        <Sheet title={t('Start a workout')} onClose={() => setSheet(null)}>
          <div className="stack">
            <a className="opt" href={href('muscles')}><Icon name="body" size={18} /> {t('Pick my muscles')}</a>
            {data.playlists.map((p) => (
              <button key={p.id} type="button" className="opt" onClick={() => { setSheet(null); void start(p.id); }}>
                {p.color ? <Plate color={p.color} /> : <Icon name="play" size={16} />} {p.name} <span className="muted small" style={{ marginLeft: 'auto' }}>{p.slots.length} {t('exercises')}</span>
              </button>
            ))}
          </div>
        </Sheet>
      )}
    </div>
  );
}

function GoalRow({ ex, sessions }: { ex: Exercise; sessions: ReturnType<typeof useStore>['history'] }) {
  const steps = goalSteps(ex, sessions);
  const prog = goalProgress(ex, sessions);
  if (!prog) return null;
  const nextKg = steps ? ex.weightSteps?.find((w) => w > (prog.bestKg ?? 0) + 0.05 && w <= ex.goalKg! + 0.05) : undefined;
  return (
    <a className="goal-row" href={href('exercises', ex.id)}>
      <div className="top">
        <span>{ex.name}</span>
        <span><span className="wt">{formatWeight(prog.bestKg ?? 0)}</span> <span className="muted small">/ {formatWeight(prog.goalKg)} {t('kg')}</span></span>
      </div>
      {steps ? (
        <Segments total={steps.steps.length} on={steps.done} label={t('{0} of {1} steps to {2} kilograms', steps.done, steps.steps.length, prog.goalKg)} />
      ) : (
        <div className="bar" role="img" aria-label={t('{0}% of the goal', prog.pct)}><i style={{ width: `${prog.pct}%` }} /></div>
      )}
      {steps && <div className="seg-labels"><span>{dec(steps.steps[0]!)}</span><span>{prog.reached ? t('Goal reached') : nextKg ? t('Next step {0} kg', nextKg) : ''}</span><span>{dec(prog.goalKg)}</span></div>}
    </a>
  );
}

function DaysSheet({ weekStart, onClose }: { weekStart: string; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [days, setDays] = useState<number[]>(trainingDays(data.plan, weekStart) ?? []);
  const [repeat, setRepeat] = useState(true); // par défaut, les mêmes jours chaque semaine
  // quelle playlist ce jour-là (gabarit de semaine, répété chaque semaine)
  const [lists, setLists] = useState<Record<number, string>>(() => Object.fromEntries(data.plan.template.map((ids, i) => [i, ids[0] ?? ''])));
  const L = weekdayInitials();
  const NAMES = [t('Monday'), t('Tuesday'), t('Wednesday'), t('Thursday'), t('Friday'), t('Saturday'), t('Sunday')];
  const save = async () => {
    const r = setWeekDays(data.plan, weekStart, days, repeat);
    if (!r.ok) return toast(r.error, true);
    let plan = r.plan;
    for (let i = 0; i < 7; i++) {
      const ids = days.includes(i) && lists[i] ? [lists[i]!] : [];
      if (repeat) plan = setTemplateDay(plan, i, ids); // chaque semaine : le gabarit
      else plan = { ...plan, overrides: { ...plan.overrides, [addDays(weekStart, i)]: ids } }; // cette semaine seulement : des ajustements par date
    }
    await repo.savePlan(plan);
    await reload();
    onClose();
  };
  return (
    <Sheet title={t('Training days')} onClose={onClose}>
      <div className="days" role="group" aria-label={t('Training days')}>
        {L.map((l, i) => (
          <button key={i} type="button" aria-pressed={days.includes(i)} aria-label={NAMES[i]} onClick={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i].sort()))}>{l}</button>
        ))}
      </div>
      {days.length > 0 && data.playlists.length > 0 && (
        <div className="stack">
          <span className="eyebrow">{t('Workout of the day')}</span>
          {days.map((i) => (
            <label key={i} className="row between">
              <span style={{ fontWeight: 600 }}>{NAMES[i]}</span>
              <select className="input" style={{ width: '60%' }} aria-label={t('Workout on {0}', NAMES[i]!)} value={lists[i] ?? ''} onChange={(e) => setLists((x) => ({ ...x, [i]: e.target.value }))}>
                <option value="">{t('None')}</option>
                {data.playlists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      <label className="toggle"><span>{t('Repeat every week')}</span><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /></label>
      <button type="button" className="btn primary big" onClick={save}>{t('Save')}</button>
    </Sheet>
  );
}
