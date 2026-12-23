import { dec, t, tn } from '../../i18n';
import { Fragment, useMemo, useState, type ReactNode } from 'react';
import { formatWeight, muscleLabel } from '../../domain/format';
import { goalProgress, goalSteps } from '../../domain/goals';
import { homeSummary } from '../../domain/insights';
import { addDays, setTemplateDay, setWeekDays, setWeeklyRuns, trainingDays } from '../../domain/planning';
import { newRun } from '../../domain/runs';
import { backupDue } from '../../domain/backup-reminder';
import { bodyStat } from '../../domain/body';
import type { HomeBlock } from '../../domain/home-layout';
import { monthOf, shiftMonth } from '../../domain/month';
import { plateaus } from '../../domain/plateau';
import { currentExercise } from '../../domain/session-builder';
import { playlistMuscles } from '../../domain/playlist-editor';
import type { Exercise, Muscle } from '../../domain/types';
import { weekReview, weekToReview } from '../../domain/week-review';
import { Empty, ExerciseImage, RepsWeight, Segments, Sheet } from '../components';
import { HomeMeals } from '../Meal';
import { Icon, Mark } from '../icons';
import { PlateauRow } from '../Plateau';
import { useBackup } from '../lib/backup-file';
import { useStartWorkout } from '../lib/start';
import { go, href } from '../router';
import { useStore } from '../store';
import { weekdayInitials, dayMonth, dayOfMonth, monthName, nowISO, signed, todayISO, uid, weekRange, weekdayShort } from '../lib/time';

const STUCK_SHOWN = 3;

export function Home() {
  const store = useStore();
  const { data, history, active, repo, reload, saveSettings } = store;
  const today = todayISO();
  const [sheet, setSheet] = useState<'days' | 'run' | 'start' | null>(null);

  const summary = useMemo(
    () => homeSummary({ plan: data.plan, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, today }),
    [data, history, today],
  );
  const byId = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);

  const start = useStartWorkout();
  const backup = useBackup();
  const unsaved = backupDue(data.sessions, data.meals, data.settings.backup, nowISO());
  const weight = bodyStat(data.body, 'weight');
  const stuck = useMemo(() => plateaus({ ...data, sessions: history, today }).slice(0, STUCK_SHOWN), [data, history, today]);
  const nameOf = (id: string): string => byId.get(id)?.name ?? '';
  // le dimanche, la semaine qui se termine ; le lundi, celle d'hier
  const reviewWeek = weekToReview(today, summary.weekStart);
  const weekDone = reviewWeek !== null && !weekReview({ ...data, sessions: history, weekStart: reviewWeek, today }).empty ? reviewWeek : null;
  // les premiers jours du mois : le bilan du mois d'avant
  const lastMonth = shiftMonth(monthOf(today), -1);
  const review = dayOfMonth(today) <= 7 && history.some((x) => x.date?.startsWith(lastMonth));

  const goals = data.exercises.filter((e) => e.goalKg !== null);
  const worked = summary.muscleFrequency;
  const workedSet = new Set(worked.map((m) => m.muscle));
  // muscles prévus cette semaine (playlists au planning) mais pas encore travaillés : affichés en gris
  const planned = new Set<Muscle>();
  for (const d of summary.week.days) for (const p of d.planned) {
    const pl = data.playlists.find((x) => x.id === p.playlistId);
    if (pl) for (const m of playlistMuscles(pl, data.exercises)) planned.add(m);
  }
  const waiting = [...planned].filter((m) => !workedSet.has(m));
  const hero = active
    ? { eyebrow: t('In progress'), title: active.title, sub: t('{0} exercises', active.exercises.length), cta: t('Resume workout'), playlistId: active.playlistId }
    : summary.next
      ? {
          eyebrow: summary.next.isToday ? t('Today, {0} {1}', weekdayShort(today), dayOfMonth(today)) : `${weekdayShort(summary.next.date)} ${dayOfMonth(summary.next.date)}`,
          title: summary.next.playlistName,
          sub: t('{0} exercises', data.playlists.find((p) => p.id === summary.next!.playlistId)?.slots.length ?? 0),
          cta: t('Start workout'),
          playlistId: summary.next.playlistId,
        }
      : null;

  // le modèle 3D du premier exo (ou de celui en cours) habille l'en-tête
  const heroId = active ? active.exercises[currentExercise(active)]?.exerciseId : (summary.nextPreview[0]?.exerciseId ?? data.playlists[0]?.slots[0]?.exerciseIds[0]);
  const heroEx = heroId ? byId.get(heroId) : undefined;

  const week = summary.week;
  const quota = summary.quota;

  const blocks: Record<HomeBlock, ReactNode> = {
    first: summary.nextPreview.length > 0 && (
        <>
          <h2 className="section-title">
            {t('First exercises')}
            {summary.next && <a href={href('playlists', summary.next.playlistId)}>{t('See all')} {data.playlists.find((p) => p.id === summary.next!.playlistId)?.slots.length}</a>}
          </h2>
          <div className="card flush divided">
            {summary.nextPreview.map((it) => {
              const ex = byId.get(it.exerciseId);
              if (!ex) return null;
              return (
                <a key={it.exerciseId} className="next-item" href={href('exercises', it.exerciseId)} style={{ padding: '10px 14px' }}>
                  <ExerciseImage ex={ex} />
                  <div className="meta">
                    <div className="name">{it.name}</div>
                    <div className="last">
                      {it.lastSets.length === 0 ? <span className="muted">{t('New exercise')}</span> : it.lastSets.map((s, i) => <RepsWeight key={i} s={s} />)}
                    </div>
                  </div>
                  {it.suggestion?.action === 'increase' && it.suggestion.weight !== null ? (
                    <div className="up" aria-label={t('Increase to {0} kilograms', it.suggestion.weight)}><Icon name="up" size={14} stroke={2.5} /><b>{formatWeight(it.suggestion.weight)}</b> {t('kg')}</div>
                  ) : it.suggestion?.action === 'add_reps' && it.suggestion.reps !== null ? (
                    <div className="muted small" style={{ textAlign: 'right' }}>{t('Aim')} {it.suggestion.reps} {t('reps')}</div>
                  ) : null}
                </a>
              );
            })}
          </div>
        </>
      ),
    stuck: stuck.length > 0 && (
      <>
        <h2 className="section-title">{t('Stuck exercises')}</h2>
        <div className="card flush divided">{stuck.map((p) => <PlateauRow key={p.exerciseId} plateau={p} nameOf={nameOf} />)}</div>
      </>
    ),
    week: (
      <>
      <h2 className="section-title"><span>{t('This week')} <span className="muted small" style={{ fontWeight: 500 }}>{weekRange(summary.weekStart, addDays(summary.weekStart, 6))}</span></span><a href={href('week', summary.weekStart)}>{t('Review')}</a></h2>
      <section className="card" aria-label={t('This week')}>
        <div className="week">
          {week.days.map((d) => {
            const first = d.planned[0];
            const trained = history.some((s) => s.date === d.date);
            const status = first?.status ?? (trained ? 'done' : d.date === today ? 'today' : null);
            const chosen = trainingDays(data.plan, summary.weekStart)?.includes(d.weekday);
            const name = first ? data.playlists.find((p) => p.id === first.playlistId)?.name : undefined;
            const state = status === 'done' ? 'done' : status === 'today' ? 'today' : chosen || status === 'upcoming' ? 'upcoming' : status === 'missed' ? 'missed' : 'none';
            return (
              <div key={d.date} className={`d${d.date === today ? ' today' : ''}`}>
                <span>{weekdayInitials()[d.weekday]}</span>
                <span className={`dot-state ${state}`} role="img" aria-label={`${dayOfMonth(d.date)}: ${t(`${state}|day`)}${name ? `, ${name}` : ''}`}>{dayOfMonth(d.date)}</span>
                {week.days.some((x) => x.planned.length > 0) && <span className="plan-name">{name ?? ''}</span>}
              </div>
            );
          })}
        </div>
        {quota && (
          <>
            <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />
            <div className="row between">
              <span><b>{quota.done}</b> {t('of')} {quota.target} {t('sessions')}</span>
              <button type="button" className="link" onClick={() => setSheet('days')}>{t('Edit days')}</button>
            </div>
            <div style={{ marginTop: 8 }}><Segments total={quota.target} on={Math.min(quota.done, quota.target)} label={t('{0} of {1} sessions done', quota.done, quota.target)} thick /></div>
          </>
        )}
        {!quota && (
          <div className="row between" style={{ marginTop: 10 }}>
            <span className="muted small">{t('No training days chosen.')}</span>
            <button type="button" className="link" onClick={() => setSheet('days')}>{t('Choose days')}</button>
          </div>
        )}
      </section>
      </>
    ),
    meals: <HomeMeals />,
    muscles: worked.length + waiting.length > 0 && (
      <>
      <h2 className="section-title">{t('Muscles')}</h2>
      <section className="card flush divided" aria-label={t('Muscles this week')}>
        {worked.map((m) => (
          <div key={m.muscle} className="freq">
            <span>{muscleLabel(m.muscle)}</span>
            <span className="pips" role="img" aria-label={tn(m.sessions, '{0} session', '{0} sessions')}>{Array.from({ length: Math.max(4, m.sessions) }, (_, i) => <i key={i} className={i < m.sessions ? 'on' : ''} />)}</span>
          </div>
        ))}
        {waiting.map((m) => (
          <div key={m} className="freq zero">
            <span>{muscleLabel(m)}</span>
            <span className="pips" role="img" aria-label={t('not yet this week')}>{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</span>
          </div>
        ))}
      </section>
      </>
    ),
    run: (
      <section className="card flush" aria-label={t('Running')}>
        <div className="freq">
          <span>{t('Running')}</span>
          <span className="row" style={{ gap: 10 }}>
            <span className="pips" role="img" aria-label={t('{0} of {1} runs', summary.runs?.done ?? 0, summary.runs?.target ?? 2)}>
              {Array.from({ length: Math.max(summary.runs?.target ?? 2, summary.runs?.done ?? 0) }, (_, i) => <i key={i} className={i < (summary.runs?.done ?? 0) ? 'on' : ''} />)}
            </span>
            <button type="button" className="icon-btn" style={{ width: 36, height: 36, color: 'var(--ac)', borderColor: 'var(--ac)' }} aria-label={t('Log a run')} onClick={() => setSheet('run')}><Icon name="plus" size={18} /></button>
          </span>
        </div>
      </section>
    ),
    goals: goals.length > 0 && (
        <>
          <h2 className="section-title">{t('Goals')}</h2>
          <section className="card flush divided" aria-label={t('Goals')}>
            {goals.map((ex) => <GoalRow key={ex.id} ex={ex} sessions={history} />)}
          </section>
        </>
      ),
    body: (
      <a className="card row between" href={href('body')} style={{ textDecoration: 'none', color: 'inherit' }}>
        <span><span className="eyebrow">{t('Body weight')}</span><br />{weight ? <><span className="wt" style={{ fontSize: 20 }}>{dec(weight.value)}</span> <span className="muted small">{t('kg')}{weight.change !== null && ' · ' + t('{0} since {1}', signed(weight.change), dayMonth(weight.since!))}</span></> : <b>{t('Add my weight')}</b>}</span>
        <Icon name="chevron" />
      </a>
    ),
    last: summary.lastSession && (
        <a className="card row between" href={href('history', summary.lastSession.id)} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span><span className="eyebrow">{t('Last workout')}</span><br /><b>{summary.lastSession.title}</b> <span className="muted small">· {summary.lastSession.recap.workSets} {t('sets')} · {dec((summary.lastSession.recap.volume / 1000).toFixed(1))} t</span></span>
          <Icon name="chevron" />
        </a>
      ),
  };

  return (
    <div className="screen">
      <header className="top hero">
        <div className="topbar">
          <div className="brand"><Mark /> WE GO GYM</div>
          <a className="icon-btn" href={href('settings')} aria-label={t('Settings')}><Icon name="sliders" /></a>
        </div>
        <section className="next-up" aria-label={t('Next workout')}>
          {heroEx && <ExerciseImage ex={heroEx} className="model3d" />}
          {hero ? (
            <>
              <span className="day">{hero.eyebrow}</span>
              <h2 className={hero.title.length > 9 ? 'long' : ''}>{hero.title}</h2>
              <span className="muted">{hero.sub}</span>
              <button type="button" className="btn primary big" onClick={() => (active ? go('workout', active.id) : hero.playlistId && void start(hero.playlistId))}>
                <Icon name="play" size={18} /> {hero.cta}
              </button>
              {!active && data.playlists.length > 1 && (
                <button type="button" className="link" onClick={() => setSheet('start')}>{t('Choose another workout')}</button>
              )}
            </>
          ) : (
            <>
              <span className="day">{weekdayShort(today)} {dayOfMonth(today)}</span>
              <h2 className="long">{t('Ready when you are')}</h2>
              <span className="muted">{data.playlists.length === 0 ? t('Import your notebooks or create a playlist to begin.') : t('Nothing planned.')}</span>
              {data.playlists.length > 0 ? (
                <button type="button" className="btn primary big" onClick={() => setSheet('start')}><Icon name="play" size={18} /> {t('Start a workout')}</button>
              ) : (
                <a className="btn primary big" href={href('import')}><Icon name="upload" size={18} /> {t('Import my notebooks')}</a>
              )}
            </>
          )}
        </section>
      </header>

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

      {data.settings.home.order.map((id) => !data.settings.home.hidden.includes(id) && <Fragment key={id}>{blocks[id]}</Fragment>)}
      <a className="btn big ghost" href={href('home')}><Icon name="pencil" size={18} /> {t('Edit my home screen')}</a>

      {data.exercises.length > 0 && history.length === 0 && data.playlists.length === 0 && (
        <Empty>{t('No history yet.')} <a className="link" href={href('import')}>{t('Import your notebooks')}</a></Empty>
      )}

      {backup.sheet}
      {sheet === 'days' && <DaysSheet weekStart={summary.weekStart} onClose={() => setSheet(null)} />}
      {sheet === 'run' && <RunSheet onClose={() => setSheet(null)} onSaved={async () => { await reload(); }} repoSave={(r) => repo.saveRun(r)} savePlan={async (n) => { const r = setWeeklyRuns(data.plan, n); if (r.ok) await repo.savePlan(r.plan); }} target={data.plan.weeklyRuns} />}
      {sheet === 'start' && (
        <Sheet title={t('Start a workout')} onClose={() => setSheet(null)}>
          <div className="stack">
            {data.playlists.map((p) => (
              <button key={p.id} type="button" className="opt" onClick={() => { setSheet(null); void start(p.id); }}>
                <Icon name="play" size={16} /> {p.name} <span className="muted small" style={{ marginLeft: 'auto' }}>{p.slots.length} {t('exercises')}</span>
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

function RunSheet({ onClose, onSaved, repoSave, savePlan, target }: { onClose: () => void; onSaved: () => Promise<void>; repoSave: (r: import('../../domain/types').Run) => Promise<void>; savePlan: (n: number | null) => Promise<void>; target: number | null }) {
  const { toast } = useStore();
  const [km, setKm] = useState('');
  const [min, setMin] = useState('');
  const [date, setDate] = useState(todayISO());
  const [perWeek, setPerWeek] = useState(String(target ?? 2));
  const num = (t: string): number | null => (t.trim() === '' ? null : Number(t.replace(',', '.')));
  const save = async () => {
    const r = newRun(uid('run'), date, { distanceKm: num(km), durationMin: num(min) });
    if (!r.ok) return toast(r.error, true);
    await repoSave(r.run);
    if (Number(perWeek) !== target) await savePlan(Number(perWeek) || null);
    await onSaved();
    onClose();
    toast(t('Run saved'));
  };
  return (
    <Sheet title={t('Log a run')} onClose={onClose}>
      <label className="field"><span>{t('Date')}</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>{t('Distance (km)')}</span><input className="input num" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} aria-label={t('Distance in kilometres')} /></label>
        <label className="field" style={{ flex: 1 }}><span>{t('Time (min)')}</span><input className="input num" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} aria-label={t('Duration in minutes')} /></label>
      </div>
      <label className="field"><span>{t('Runs per week')}</span>
        <select className="input" value={perWeek} onChange={(e) => setPerWeek(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select>
      </label>
      <button type="button" className="btn primary big" onClick={save}>{t('Save')}</button>
    </Sheet>
  );
}
