import { dec, t, tn } from '../../i18n';
import { Fragment, useMemo, useState, type CSSProperties, type ReactNode } from 'react';
import { formatWeight } from '../../domain/format';
import { goalProgress, goalSteps } from '../../domain/goals';
import { homeSummary } from '../../domain/insights';
import { addDays, setTemplateDay, setWeekDays, trainingDays } from '../../domain/planning';
import { backupDue } from '../../domain/backup-reminder';
import type { HomeBlock } from '../../domain/home-layout';
import { isLightWeek } from '../../domain/light-week';
import { monthOf, shiftMonth } from '../../domain/month';
import { plateaus } from '../../domain/plateau';
import { currentExercise } from '../../domain/session-builder';
import { playlistMuscles } from '../../domain/playlist-editor';
import type { Exercise, Muscle } from '../../domain/types';
import { weekReview, weekToReview } from '../../domain/week-review';
import { CancelWorkout } from '../CancelWorkout';
import { Empty, Segments, Sheet } from '../components';
import { HomeMeals } from '../Meal';
import { LiveModel } from '../Model3D';
import { HomeBalance, HomeMuscles } from '../Muscles';
import { MyAvatar } from '../Avatar';
import { HomeRank } from '../Rank';
import { Plate } from '../PlaylistTag';
import { Icon, Mark } from '../icons';
import { PlateauRow } from '../Plateau';
import { LightWeekCard } from '../LightWeek';
import { HomeBody, HomeLast, HomeRun, WeekBar, type WeekDisc } from '../HomeBlocks';
import { ShortWorkoutSheet } from '../ShortWorkout';
import { useBackup } from '../lib/backup-file';
import { titleSize } from '../lib/fit';
import { useStartWorkout } from '../lib/start';
import { go, href } from '../router';
import { CloudReminder } from '../Cloud';
import { clientId } from '../lib/google';
import { useStore } from '../store';
import { weekdayInitials, dayOfMonth, monthName, nowISO, todayISO, weekdayName, weekdayShort, weekRange } from '../lib/time';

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
  const title = active?.title ?? list?.name;
  const dated = `${weekdayShort(today)} ${dayOfMonth(today)}`;
  const when = active ? t('In progress') : !list || !summary.next ? dated : summary.next.isToday ? t('Today, {0}', dated) : `${weekdayShort(summary.next.date)} ${dayOfMonth(summary.next.date)}`;
  // la figure fait le premier exo, ou celui en cours
  const heroEx = byId.get((active ? active.exercises[currentExercise(active)]?.exerciseId : (list ?? data.playlists[0])?.slots[0]?.exerciseIds.find((id) => byId.has(id))) ?? '');

  const week = summary.week;
  const quota = summary.quota;
  // au-delà de cinq disques, « aujourd'hui » et « mercredi » n'ont plus la place
  const packed = week.days.filter((d) => d.planned.length > 0 || trainingDays(data.plan, summary.weekStart)?.includes(d.weekday)).length > 5;
  const discs: WeekDisc[] = week.days.flatMap((d) => {
    const day = packed ? weekdayShort(d.date) : d.date === today ? t('today|day') : weekdayName(d.date);
    const done = history.filter((s) => s.date === d.date);
    const planned = d.planned.map((p, i) => {
      const pl = data.playlists.find((x) => x.id === p.playlistId);
      return { key: `${d.date}-${i}`, name: pl?.name ?? '', day, num: dayOfMonth(d.date), state: p.status };
    });
    const extra = week.extra.filter((s) => s.date === d.date).map((s) => ({ key: s.id, name: s.title, day, num: dayOfMonth(d.date), state: 'done' as const }));
    const open = planned.length + extra.length === 0 && done.length === 0 && trainingDays(data.plan, summary.weekStart)?.includes(d.weekday);
    return [...planned, ...extra, ...(open ? [{ key: d.date, name: '', day, num: dayOfMonth(d.date), state: d.date === today ? ('today' as const) : d.date < today ? ('missed' as const) : ('upcoming' as const) }] : [])];
  });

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
        <h2 className="section-title"><span><a href={href('week', summary.weekStart)} aria-label={t('Review')}>{t('Week')} {quota && <small>{quota.done}/{quota.target}</small>}<Icon name="chevron" size={16} /></a></span><button type="button" className="link" onClick={() => setSheet('days')}>{quota ? t('Edit days') : t('Choose days')}</button></h2>
        <WeekBar discs={discs} />
      </section>
    ),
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
          <span className="brand"><Mark /> WE GO GYM</span>
          <span className="row top-links">
            <a className="icon-btn" href={href('profile')} aria-label={t('My profile')}><MyAvatar size={36} /></a>
            <a className="icon-btn" href={href('settings')} aria-label={t('Settings')}><Icon name="sliders" /></a>
          </span>
        </div>
        <section className="next-up" aria-label={t('Next workout')}>
          <div className="stage">
            <span className="when"><span className="day">{when}</span>{title && <span className="size">{t('{0} exercises', active ? active.exercises.length : list!.slots.length)}</span>}</span>
            <h1 className={title ? '' : 'long'} style={title ? ({ '--fit': `${titleSize(title, 320, 104)}px` } as CSSProperties) : undefined}>{title ?? t('Ready when you are')}</h1>
            {heroEx && <LiveModel key={heroEx.id} ex={heroEx} />}
          </div>
          {active ? (
            <button type="button" className="btn primary big" onClick={() => go('workout', active.id)}><Icon name="play" size={18} /> {t('Resume workout')}</button>
          ) : list ? (
            <button type="button" className="btn primary big" onClick={() => void start(list.id)}><Icon name="play" size={18} /> {t('Start workout')}</button>
          ) : data.playlists.length > 0 ? (
            <button type="button" className="btn primary big" onClick={() => setSheet('start')}><Icon name="play" size={18} /> {t('Start a workout')}</button>
          ) : (
            <a className="btn primary big" href={href('import')}><Icon name="upload" size={18} /> {t('Import my notebooks')}</a>
          )}
          {(active || list) && (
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
