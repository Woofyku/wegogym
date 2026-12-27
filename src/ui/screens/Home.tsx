import { dec, t, tn } from '../../i18n';
import { Fragment, useMemo, useState, useSyncExternalStore, type ReactNode } from 'react';
import { formatWeight } from '../../domain/format';
import { goalProgress, goalSteps } from '../../domain/goals';
import { homeSummary, workoutPlates } from '../../domain/insights';
import { addDays, setTemplateDay, setWeekDays, trainingDays } from '../../domain/planning';
import { backupDue } from '../../domain/backup-reminder';
import type { HomeBlock } from '../../domain/home-layout';
import { isLightWeek } from '../../domain/light-week';
import { monthOf, shiftMonth } from '../../domain/month';
import { plateaus } from '../../domain/plateau';
import { currentExercise } from '../../domain/session-builder';
import { playlistMuscles, playlistOf } from '../../domain/playlist-editor';
import type { Exercise, Muscle } from '../../domain/types';
import { weekReview, weekToReview } from '../../domain/week-review';
import { CancelWorkout } from '../CancelWorkout';
import { Empty, Segments, Sheet, stance } from '../components';
import { GymMenu } from '../GymMenu';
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
import { useStartWorkout } from '../lib/start';
import { fitPoster } from '../lib/poster';
import { go, href } from '../router';
import { CloudReminder } from '../Cloud';
import { clientId } from '../lib/google';
import { useStore } from '../store';
import { weekdayInitials, dayNear, dayOfMonth, fullDay, monthName, nowISO, todayISO, weekRange } from '../lib/time';

const STUCK_SHOWN = 3;
const ROWS: ReadonlySet<HomeBlock> = new Set(['meals', 'run', 'body', 'muscles', 'balance']);
/** Plaques de la pile, « + N exos » compris. */
const PILE = 6;

/** Hauteur de l'écran, suivie quand il tourne ou que la barre du navigateur se replie. */
const useTall = (): number => useSyncExternalStore(
  (change) => { window.addEventListener('resize', change); return () => window.removeEventListener('resize', change); },
  () => window.innerHeight,
);

/** Le nom de la séance prend toute la largeur ; un nom court passe derrière la figure, un nom long reste au-dessus d'elle. */
function fitName(name: string): { size: number; lines: number; behind: boolean } {
  const em = (c: string): number => (/[MWmw]/.test(c) ? 0.86 : /[A-Z]/.test(c) ? 0.62 : /[iljtfrI]/.test(c) ? 0.32 : /[\s/&'.-]/.test(c) ? 0.32 : 0.55);
  const wide = (word: string): number => [...word].reduce((n, c) => n + em(c), 0);
  const words = name.split(/\s+/).filter(Boolean);
  const size = Math.round(Math.max(40, Math.min(name.length <= 6 ? 132 : 76, 340 / Math.max(1, ...words.map(wide)))));
  let [lines, at] = [1, 0];
  for (const w of words) {
    const n = wide(w) * size;
    if (at > 0 && at + 0.3 * size + n > 354) [lines, at] = [lines + 1, n];
    else at += (at > 0 ? 0.3 * size : 0) + n;
  }
  return { size, lines, behind: lines === 1 && at < 270 };
}

export function Home() {
  const store = useStore();
  const { data, history, local, active, saveSettings } = store;
  const tall = useTall();
  const today = todayISO();
  const [sheet, setSheet] = useState<'days' | 'start' | 'short' | 'cancel' | null>(null);

  const [picked, setPicked] = useState<string | null>(null);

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

  // la séance à l'affiche : celle en cours, celle qu'on vient de choisir, ou la prochaine prévue
  const listId = active ? null : (picked ?? summary.next?.playlistId);
  const list = data.playlists.find((p) => p.id === listId);
  const next = !active && !picked && summary.next && !summary.next.isToday ? summary.next : null;
  const title = active?.title ?? list?.name ?? t('Ready?');
  const plates = useMemo(() => {
    const ids = active ? active.exercises.map((e) => e.exerciseId) : (list?.slots ?? []).flatMap((s) => s.exerciseIds.find((id) => byId.has(id)) ?? []);
    return workoutPlates(ids, local);
  }, [active, list, byId, local]);
  const now = active ? currentExercise(active) : 0;
  const heroEx = byId.get(plates[now]?.exerciseId ?? data.playlists[0]?.slots[0]?.exerciseIds[0] ?? '');
  const fit = fitName(title);
  const [headAt, feetAt] = heroEx && heroEx.imageId === null ? stance(heroEx) : [0, 1];
  const titleTall = fit.lines * fit.size * 0.85;
  const { figure, rows } = fitPoster(tall, 6 + (fit.behind ? 0 : titleTall) + (active || next ? 34 : 0) + 8, feetAt - headAt, plates.length || data.playlists.length, PILE);
  // un nom court passe derrière la tête ; un nom long reste lisible au-dessus d'elle
  const lift = Math.round((fit.behind ? 8 - titleTall : 8) - headAt * figure);
  // on garde l'exo en cours en vue
  const room = plates.length > rows ? rows - 1 : rows;
  const from = active ? Math.max(0, Math.min(now, plates.length - room)) : 0;
  const shown = plates.slice(from, from + room);

  const week = summary.week;
  const quota = summary.quota;
  const discs: WeekDisc[] = week.days.flatMap((d) => {
    const day = d.date === today ? t('today|day') : dayNear(d.date);
    const done = history.filter((s) => s.date === d.date);
    const planned = d.planned.map((p, i) => {
      const pl = data.playlists.find((x) => x.id === p.playlistId);
      return { key: `${d.date}-${i}`, name: pl?.name ?? '', day, color: pl?.color ?? null, state: p.status };
    });
    const extra = week.extra.filter((s) => s.date === d.date).map((s) => ({ key: s.id, name: s.title, day, color: playlistOf(s, data.playlists)?.color ?? null, state: 'done' as const }));
    const open = planned.length + extra.length === 0 && done.length === 0 && trainingDays(data.plan, summary.weekStart)?.includes(d.weekday);
    return [...planned, ...extra, ...(open ? [{ key: d.date, name: '', day, color: null, state: d.date === today ? ('today' as const) : d.date < today ? ('missed' as const) : ('upcoming' as const) }] : [])];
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
      <section className="scene" aria-label={t('Next workout')}>
        <div className="topbar">
          <span className="brand"><Mark /> {fullDay(today)}</span>
          <span className="row top-links">
            <a className="icon-btn" href={href('profile')} aria-label={t('My profile')}><MyAvatar size={36} /></a>
            <a className="icon-btn" href={href('settings')} aria-label={t('Settings')}><Icon name="sliders" /></a>
          </span>
        </div>
        <h1 className="huge" style={{ fontSize: fit.size }}>{title}</h1>
        {(active || next) && <span className="when">{active ? t('In progress') : dayNear(next!.date)}</span>}
        <div className="stand" style={{ height: figure, marginTop: lift, marginBottom: -Math.round((1 - feetAt) * figure) - 3 }}>{heroEx && <LiveModel key={heroEx.id} ex={heroEx} />}</div>
        <ol className="pile">
          <li className="cap" aria-hidden="true" />
          {shown.map((p, i) => {
            const at = from + i;
            const sets = active?.exercises[at]?.sets.filter((x) => x.kind === 'work' && (x.reps !== null || x.weight !== null)).length ?? 0;
            const up = p.up && !light && !active;
            return (
              <li key={`${p.exerciseId}-${at}`} className={`slab-row${active && at < now ? ' pale' : ''}`}>
                <a className="slab-main" href={active ? href('workout', active.id) : href('exercises', p.exerciseId)}>
                  <span className="name">{p.name}</span>
                  {active && sets > 0 ? <span className="sub">{tn(sets, '{0} set', '{0} sets')}</span> : p.sets > 0 && <span className="sub">{p.sets}{p.reps !== null && ` × ${p.reps}`}</span>}
                  {p.weight !== null && <b className="kg">{up && <span role="img" aria-label={t('Increase to {0} kilograms', p.weight)}><Icon name="up" size={16} stroke={2.5} /></span>}{formatWeight(p.weight)}</b>}
                </a>
                {at === now && <span className="pin" aria-hidden="true"><i /></span>}
              </li>
            );
          })}
          {plates.length > shown.length && <li className="slab-row pale"><a className="slab-main" href={active ? href('workout', active.id) : href('playlists', list!.id)}><span className="name">{t('{0} more exercises', plates.length - shown.length)}</span><Icon name="chevron" size={18} /></a></li>}
          {!active && !list && data.playlists.map((p) => (
            <li key={p.id} className="slab-row"><button type="button" className="slab-main" onClick={() => setPicked(p.id)}><Plate color={p.color} /><span className="name">{p.name}</span><span className="sub">{t('{0} exercises', p.slots.length)}</span></button></li>
          ))}
        </ol>
      </section>

      <div className="go">
        {active ? (
          <button type="button" className="btn primary big" onClick={() => go('workout', active.id)}><Icon name="play" size={18} /> {t('Resume workout')}</button>
        ) : list ? (
          <button type="button" className="btn primary big" onClick={() => void start(list.id)}><Icon name="play" size={18} /> {t('Start workout')}</button>
        ) : data.playlists.length === 0 && (
          <a className="btn primary big" href={href('import')}><Icon name="upload" size={18} /> {t('Import my notebooks')}</a>
        )}
        <div className="go-links">
          {active && <button type="button" onClick={() => setSheet('cancel')}>{t('Cancel workout')}</button>}
          {list && list.slots.length > 1 && <button type="button" onClick={() => setSheet('short')}>{t('Short workout')}</button>}
          {list && data.playlists.length > 1 && <button type="button" onClick={() => setSheet('start')}>{t('Other workout')}</button>}
          {data.playlists.length > 0 && <GymMenu />}
        </div>
      </div>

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
        <a className="card row between" href={href('month', lastMonth)} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span><span className="eyebrow">{t('Month in review')}</span><br /><b>{monthName(lastMonth)}</b></span>
          <Icon name="chevron" />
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
        <Sheet title={t('Other workout')} onClose={() => setSheet(null)}>
          <div className="stack">
            {data.playlists.map((p) => (
              <button key={p.id} type="button" className="opt" aria-pressed={p.id === list?.id} onClick={() => { setSheet(null); setPicked(p.id); }}>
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
