import { useMemo, useState } from 'react';
import { formatWeight, muscleLabel } from '../../domain/format';
import { goalProgress, goalSteps } from '../../domain/goals';
import { homeSummary } from '../../domain/insights';
import { addDays, setTemplateDay, setWeekDays, setWeeklyRuns, trainingDays } from '../../domain/planning';
import { newRun } from '../../domain/runs';
import { startSession, carryOverNotes } from '../../domain/session-builder';
import { playlistMuscles } from '../../domain/playlist-editor';
import type { Exercise, Muscle } from '../../domain/types';
import { Empty, ExerciseImage, RepsWeight, Segments, Sheet } from '../components';
import { Icon } from '../icons';
import { go, href } from '../router';
import { useStore } from '../store';
import { WEEKDAY_INITIAL, dayLabel, dayOfMonth, nowISO, todayISO, uid, weekRange } from '../lib/time';

export function Home() {
  const store = useStore();
  const { data, history, active, repo, reload, toast } = store;
  const today = todayISO();
  const [sheet, setSheet] = useState<'days' | 'run' | 'start' | null>(null);

  const summary = useMemo(
    () => homeSummary({ plan: data.plan, sessions: history, exercises: data.exercises, playlists: data.playlists, runs: data.runs, today }),
    [data, history, today],
  );
  const byId = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);

  const start = async (playlistId: string) => {
    const playlist = data.playlists.find((p) => p.id === playlistId);
    if (!playlist) return;
    if (active) {
      go('workout', active.id);
      return;
    }
    let s = startSession({ playlist, exercises: data.exercises, history, date: today, id: uid('ses'), now: nowISO() });
    // la note « à revoir » de la dernière fois est reprise sur l'exo concerné
    const carry = carryOverNotes(history, playlist.id, s.exercises.map((e) => e.exerciseId));
    s = { ...s, exercises: s.exercises.map((e) => ({ ...e, nextTime: carry.exercises[e.exerciseId] ?? null })) };
    if (s.exercises.length === 0) {
      toast('This playlist has no exercises yet.', true);
      return;
    }
    await store.commitSession(s);
    go('workout', s.id);
  };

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
    ? { eyebrow: 'In progress', title: active.title, sub: `${active.exercises.length} exercises`, cta: 'Resume workout', playlistId: active.playlistId }
    : summary.next
      ? {
          eyebrow: summary.next.isToday ? `Today · ${dayLabel(today)}` : `Next · ${dayLabel(summary.next.date)}`,
          title: summary.next.playlistName,
          sub: `${data.playlists.find((p) => p.id === summary.next!.playlistId)?.slots.length ?? 0} exercises`,
          cta: 'Start workout',
          playlistId: summary.next.playlistId,
        }
      : null;

  const week = summary.week;
  const quota = summary.quota;

  return (
    <div className="screen">
      <div className="topbar">
        <div className="brand"><i /> WE GO GYM</div>
        <a className="icon-btn" href={href('settings')} aria-label="Settings"><Icon name="sliders" /></a>
      </div>

      <section className="card hero" aria-label="Next workout">
        {hero ? (
          <>
            <span className="eyebrow">{hero.eyebrow}</span>
            <h2>{hero.title}</h2>
            <span className="muted small">{hero.sub}</span>
            <button type="button" className="btn primary big" onClick={() => (active ? go('workout', active.id) : hero.playlistId && void start(hero.playlistId))}>
              <Icon name="play" size={18} /> {hero.cta}
            </button>
            {!active && data.playlists.length > 1 && (
              <button type="button" className="link" style={{ alignSelf: 'center' }} onClick={() => setSheet('start')}>Choose another workout</button>
            )}
          </>
        ) : (
          <>
            <span className="eyebrow">{dayLabel(today)}</span>
            <h2>Ready when you are</h2>
            <span className="muted small">{data.playlists.length === 0 ? 'Import your notebooks or create a playlist to begin.' : 'Nothing planned. Pick a workout.'}</span>
            {data.playlists.length > 0 ? (
              <button type="button" className="btn primary big" onClick={() => setSheet('start')}><Icon name="play" size={18} /> Start a workout</button>
            ) : (
              <a className="btn primary big" href={href('import')}><Icon name="upload" size={18} /> Import my notebooks</a>
            )}
          </>
        )}
      </section>

      {summary.nextPreview.length > 0 && (
        <>
          <h2 className="section-title">
            First exercises
            {summary.next && <a href={href('playlists', summary.next.playlistId)}>See all {data.playlists.find((p) => p.id === summary.next!.playlistId)?.slots.length}</a>}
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
                      {it.lastSets.length === 0 ? <span className="muted">New exercise</span> : (<><span className="eyebrow" style={{ alignSelf: 'center' }}>Last</span>{it.lastSets.map((s, i) => <span key={i}><RepsWeight s={s} /></span>)}</>)}
                    </div>
                  </div>
                  {it.suggestion?.action === 'increase' && it.suggestion.weight !== null ? (
                    <div className="up" aria-label={`Increase to ${it.suggestion.weight} kilograms`}>▲ INCREASE<b>{formatWeight(it.suggestion.weight)} <small style={{ fontSize: 12 }}>kg</small></b></div>
                  ) : it.suggestion?.action === 'add_reps' && it.suggestion.reps !== null ? (
                    <div className="muted small" style={{ textAlign: 'right' }}>Aim {it.suggestion.reps} reps</div>
                  ) : null}
                </a>
              );
            })}
          </div>
        </>
      )}

      <h2 className="section-title">This week <span className="muted small" style={{ fontWeight: 500, fontFamily: 'var(--sans)' }}>{weekRange(summary.weekStart, addDays(summary.weekStart, 6))}</span></h2>
      <section className="card" aria-label="This week">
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
                <span>{WEEKDAY_INITIAL[d.weekday]}</span>
                <b>{dayOfMonth(d.date)}</b>
                <span className={`dot-state ${state}`} role="img" aria-label={`${state}${name ? `, ${name}` : ''}`}>
                  {state === 'done' && <Icon name="check" size={16} stroke={3} />}
                  {state === 'today' && <i style={{ width: 8, height: 8, borderRadius: 4, background: 'var(--brick)', display: 'block' }} />}
                  {state === 'none' && '–'}
                </span>
                <span style={{ fontSize: 11, minHeight: 14, maxWidth: 46, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name ?? ''}</span>
              </div>
            );
          })}
        </div>
        {quota && (
          <>
            <hr style={{ border: 0, borderTop: '1px solid var(--line)', margin: '12px 0' }} />
            <div className="row between">
              <span><b>{quota.done}</b> of {quota.target} sessions</span>
              <button type="button" className="link" onClick={() => setSheet('days')}>Edit days</button>
            </div>
            <div style={{ marginTop: 8 }}><Segments total={quota.target} on={Math.min(quota.done, quota.target)} label={`${quota.done} of ${quota.target} sessions done`} thick /></div>
          </>
        )}
        {!quota && (
          <div className="row between" style={{ marginTop: 10 }}>
            <span className="muted small">No training days chosen.</span>
            <button type="button" className="link" onClick={() => setSheet('days')}>Choose days</button>
          </div>
        )}
      </section>

      <h2 className="section-title">Muscles this week</h2>
      <section className="card flush divided" aria-label="Muscles this week">
        <div className="freq">
          <span>Running</span>
          <span className="row" style={{ gap: 10 }}>
            <span className="pips" role="img" aria-label={`${summary.runs?.done ?? 0} of ${summary.runs?.target ?? 2} runs`}>
              {Array.from({ length: Math.max(summary.runs?.target ?? 2, summary.runs?.done ?? 0) }, (_, i) => <i key={i} className={i < (summary.runs?.done ?? 0) ? 'on' : ''} />)}
            </span>
            <button type="button" className="icon-btn" style={{ width: 36, height: 36, color: 'var(--brick)', borderColor: 'var(--brick)' }} aria-label="Log a run" onClick={() => setSheet('run')}><Icon name="plus" size={18} /></button>
          </span>
        </div>
        {worked.map((m) => (
          <div key={m.muscle} className="freq">
            <span>{muscleLabel(m.muscle)}</span>
            <span className="pips" role="img" aria-label={`${m.sessions} session${m.sessions === 1 ? '' : 's'}`}>{Array.from({ length: Math.max(4, m.sessions) }, (_, i) => <i key={i} className={i < m.sessions ? 'on' : ''} />)}</span>
          </div>
        ))}
        {waiting.map((m) => (
          <div key={m} className="freq zero">
            <span>{muscleLabel(m)}</span>
            <span className="pips" role="img" aria-label="not yet this week">{Array.from({ length: 4 }, (_, i) => <i key={i} />)}</span>
          </div>
        ))}
      </section>

      {goals.length > 0 && (
        <>
          <h2 className="section-title">Goals</h2>
          <section className="card flush divided" aria-label="Goals">
            {goals.map((ex) => <GoalRow key={ex.id} ex={ex} sessions={history} />)}
          </section>
        </>
      )}

      {summary.lastSession && (
        <a className="card row between" href={href('history', summary.lastSession.id)} style={{ textDecoration: 'none', color: 'inherit' }}>
          <span><span className="eyebrow">Last workout</span><br /><b>{summary.lastSession.title}</b> <span className="muted small">· {summary.lastSession.recap.workSets} sets · {summary.lastSession.recap.volume / 1000} t</span></span>
          <Icon name="chevron" />
        </a>
      )}

      {data.exercises.length > 0 && history.length === 0 && data.playlists.length === 0 && (
        <Empty>No history yet. <a className="link" href={href('import')}>Import your notebooks</a></Empty>
      )}

      {sheet === 'days' && <DaysSheet weekStart={summary.weekStart} onClose={() => setSheet(null)} />}
      {sheet === 'run' && <RunSheet onClose={() => setSheet(null)} onSaved={async () => { await reload(); }} repoSave={(r) => repo.saveRun(r)} savePlan={async (n) => { const r = setWeeklyRuns(data.plan, n); if (r.ok) await repo.savePlan(r.plan); }} target={data.plan.weeklyRuns} />}
      {sheet === 'start' && (
        <Sheet title="Start a workout" onClose={() => setSheet(null)}>
          <div className="stack">
            {data.playlists.map((p) => (
              <button key={p.id} type="button" className="opt" onClick={() => { setSheet(null); void start(p.id); }}>
                <Icon name="play" size={16} /> {p.name} <span className="muted small" style={{ marginLeft: 'auto' }}>{p.slots.length} exercises</span>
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
        <span><span className="wt">{formatWeight(prog.bestKg ?? 0)}</span> <span className="muted small">/ {formatWeight(prog.goalKg)} kg</span></span>
      </div>
      {steps ? (
        <Segments total={steps.steps.length} on={steps.done} label={`${steps.done} of ${steps.steps.length} steps to ${prog.goalKg} kilograms`} />
      ) : (
        <div className="bar" role="img" aria-label={`${prog.pct}% of the goal`}><i style={{ width: `${prog.pct}%` }} /></div>
      )}
      {steps && <div className="seg-labels"><span>{steps.steps[0]}</span><span>{prog.reached ? 'Goal reached' : nextKg ? `Next step ${nextKg} kg` : ''}</span><span>{prog.goalKg}</span></div>}
    </a>
  );
}

function DaysSheet({ weekStart, onClose }: { weekStart: string; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [days, setDays] = useState<number[]>(trainingDays(data.plan, weekStart) ?? []);
  const [repeat, setRepeat] = useState(true); // par défaut, les mêmes jours chaque semaine
  // quelle playlist ce jour-là (gabarit de semaine, répété chaque semaine)
  const [lists, setLists] = useState<Record<number, string>>(() => Object.fromEntries(data.plan.template.map((ids, i) => [i, ids[0] ?? ''])));
  const L = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  const NAMES = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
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
    <Sheet title="Training days" onClose={onClose}>
      <div className="days" role="group" aria-label="Training days">
        {L.map((l, i) => (
          <button key={i} type="button" aria-pressed={days.includes(i)} aria-label={NAMES[i]} onClick={() => setDays((d) => (d.includes(i) ? d.filter((x) => x !== i) : [...d, i].sort()))}>{l}</button>
        ))}
      </div>
      {days.length > 0 && data.playlists.length > 0 && (
        <div className="stack">
          <span className="eyebrow">Workout of the day</span>
          {days.map((i) => (
            <label key={i} className="row between">
              <span style={{ fontWeight: 600 }}>{NAMES[i]}</span>
              <select className="input" style={{ width: '60%' }} aria-label={`Workout on ${NAMES[i]}`} value={lists[i] ?? ''} onChange={(e) => setLists((x) => ({ ...x, [i]: e.target.value }))}>
                <option value="">None</option>
                {data.playlists.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </label>
          ))}
        </div>
      )}
      <label className="toggle"><span>Repeat every week</span><input type="checkbox" checked={repeat} onChange={(e) => setRepeat(e.target.checked)} /></label>
      <button type="button" className="btn primary big" onClick={save}>Save</button>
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
    toast('Run saved');
  };
  return (
    <Sheet title="Log a run" onClose={onClose}>
      <label className="field"><span>Date</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>Distance (km)</span><input className="input num" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} aria-label="Distance in kilometres" /></label>
        <label className="field" style={{ flex: 1 }}><span>Time (min)</span><input className="input num" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} aria-label="Duration in minutes" /></label>
      </div>
      <label className="field"><span>Runs per week</span>
        <select className="input" value={perWeek} onChange={(e) => setPerWeek(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select>
      </label>
      <button type="button" className="btn primary big" onClick={save}>Save</button>
    </Sheet>
  );
}
