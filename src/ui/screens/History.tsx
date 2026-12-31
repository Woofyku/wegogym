import { dec, t, tn } from '../../i18n';
import { useMemo, useState } from 'react';
import { muscleLabel, setPrefix } from '../../domain/format';
import { compareWithPrevious, sessionRecap, weekDetail, weeklySeries } from '../../domain/insights';
import { compareSessions, weekStartOf } from '../../domain/stats';
import { addDays } from '../../domain/planning';
import { clock, exerciseSeconds } from '../../domain/stopwatch';
import type { Session, SetEntry } from '../../domain/types';
import { CloudReminder } from '../Cloud';
import { WeekBars } from '../Chart';
import { BackButton, ConfirmSheet, Empty, ExerciseImage, RepsWeight, Sheet, visibleNote } from '../components';
import { Icon } from '../icons';
import { PastWorkoutSheet } from '../PastWorkout';
import { PartnersSheet, ShareSheet, TogetherCard, withNames } from '../Friends';
import { Plate, PlateOf } from '../PlaylistTag';
import { RankUpCard } from '../Rank';
import { back, go, href } from '../router';
import { useStore } from '../store';
import { dayLabel, dayMonth, longDay, signed, todayISO, weekRange } from '../lib/time';

const tons = (kg: number): string => `${dec((kg / 1000).toFixed(1))} t`;
type Metric = 'volume' | 'sessions' | 'sets';
const WEEKLY = { volume: 'Weekly volume', sessions: 'Weekly sessions', sets: 'Weekly sets' } as const;
const TAB = { volume: 'Volume|tab', sessions: 'Sessions|tab', sets: 'Sets|tab' } as const;

export function History() {
  const { data, history } = useStore();
  const [pl, setPl] = useState<string | 'all'>('all');
  const [metric, setMetric] = useState<Metric>('volume');
  const [week, setWeek] = useState<string | null>(null);
  const [shown, setShown] = useState(25);
  const [past, setPast] = useState(false);
  const today = todayISO();
  const latest = history.reduce<string | null>((m, s) => (s.date !== null && s.date <= today && (m === null || s.date > m) ? s.date : m), null);
  const weekNow = weekStartOf(today);
  // aucune séance dans les 8 dernières semaines (vieux carnets) : le graphique se cale sur la dernière activité
  const weekEnd = latest !== null && weekStartOf(latest) < addDays(weekNow, -49) ? weekStartOf(latest) : weekNow;
  const filtered = useMemo(() => history.filter((s) => pl === 'all' || s.playlistId === pl).sort((a, b) => compareSessions(b, a)), [history, pl]);
  const weeks = useMemo(() => weeklySeries(filtered, data.exercises, weekEnd, 8), [filtered, data.exercises, weekEnd]);
  const value = (w: (typeof weeks)[number]): number => (metric === 'volume' ? w.volume : metric === 'sessions' ? w.sessions : w.sets);
  const cur = weeks.at(-1)!;
  const recaps = useMemo(() => new Map(filtered.slice(0, shown).map((s) => [s.id, sessionRecap(s, data.exercises, history)])), [filtered, shown, data.exercises, history]);

  return (
    <div className="screen">
      <header className="top"><div className="topbar"><h1 className="page-title" style={{ textAlign: 'left' }}>{t('History')}</h1>{history.length > 0 && <span className="row" style={{ gap: 8 }}><a className="btn sm" href={href('month')}>{t('Month')}</a><a className="btn sm" href={href('year')}>{t('Year')}</a></span>}</div></header>
      {history.length === 0 ? (
        <>
          <Empty>{t('No workout yet. Finish a workout or')} <a className="link" href={href('import')}>{t('import your notebooks')}</a>.</Empty>
          {data.playlists.length > 0 && <button type="button" className="btn big" onClick={() => setPast(true)}><Icon name="plus" size={18} /> {t('Add a past workout')}</button>}
        </>
      ) : (
        <>
          <div className="chips scroll" role="group" aria-label={t('Filter by playlist')}>
            <button type="button" className={`chip${pl === 'all' ? ' on' : ' outline'}`} aria-pressed={pl === 'all'} onClick={() => setPl('all')}>{t('All')}</button>
            {data.playlists.map((p) => <button key={p.id} type="button" className={`chip${pl === p.id ? ' on' : ' outline'}`} aria-pressed={pl === p.id} onClick={() => setPl(p.id)}><Plate color={p.color} />{p.name}</button>)}
          </div>
          <section aria-label={t('Weekly totals')}>
            <h2 className="section-title">{t(WEEKLY[metric])}</h2>
            <div className="tabs" role="tablist" style={{ marginBottom: 12 }}>
              {(['volume', 'sessions', 'sets'] as Metric[]).map((m) => <button key={m} type="button" role="tab" aria-selected={metric === m} onClick={() => setMetric(m)}>{t(TAB[m])}</button>)}
            </div>
            <WeekBars weeks={weeks.map((w) => ({ start: w.weekStart, value: value(w), text: metric === 'volume' ? tons(w.volume) : String(value(w)), say: t('Week of {0}: {1}', weekRange(w.weekStart, addDays(w.weekStart, 6)), metric === 'volume' ? tons(w.volume) : value(w)) }))} current={weekEnd} onPick={setWeek} />
            <div className="row between small muted" style={{ marginTop: 10 }}>
              <span>{weekRange(cur.weekStart, addDays(cur.weekStart, 6))} · {metric === 'volume' ? tons(cur.volume) : `${value(cur)} ${t(metric)}`}</span>
              <button type="button" className="link" onClick={() => setWeek(cur.weekStart)}>{t('Recap')}</button>
            </div>
          </section>

          <div className="section-title"><h2>{t('Workouts')}</h2>{data.playlists.length > 0 && <button type="button" className="link" onClick={() => setPast(true)}>{t('Add a past workout')}</button>}</div>
          <div className="lines">
            {filtered.slice(0, shown).map((s) => {
              const r = recaps.get(s.id)!;
              return (
                <a key={s.id} className="line" href={href('history', s.id)}>
                  <PlateOf session={s} />
                  <span className="grow">
                    <b className="name">{s.title}</b><br />
                    <span className="sub">{s.date ? longDay(s.date) : t('Notebook · no date')}</span>
                    {s.partners && <><br /><span className="sub">{withNames(s.partners.map((p) => p.name))}</span></>}
                  </span>
                  <span style={{ textAlign: 'right' }}>
                    {r.records.length > 0 && <span className="trophy" aria-label={tn(r.records.length, '{0} record', '{0} records')}><Icon name="trophy" size={16} /> </span>}
                    {r.volume > 0 && <b>{tons(r.volume)}</b>}
                    {r.vsPrevious?.volumePct != null && <div className="small muted">{r.vsPrevious.volumePct > 0 ? '+' : ''}{dec(r.vsPrevious.volumePct)}%</div>}
                  </span>
                  <Icon name="chevron" size={16} />
                </a>
              );
            })}
            {filtered.length === 0 && <Empty>{t('No workout for this playlist.')}</Empty>}
          </div>
          {filtered.length > shown && <button type="button" className="btn big" onClick={() => setShown((n) => n + 25)}>{t('Show more')}</button>}
        </>
      )}
      {past && <PastWorkoutSheet onClose={() => setPast(false)} />}
      {week && <WeekSheet weekStart={week} sessions={filtered} onClose={() => setWeek(null)} />}
    </div>
  );
}

function WeekSheet({ weekStart, sessions, onClose }: { weekStart: string; sessions: Session[]; onClose: () => void }) {
  const { data } = useStore();
  const d = weekDetail(sessions, data.exercises, weekStart);
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  return (
    <Sheet title={weekRange(weekStart, addDays(weekStart, 6))} onClose={onClose}>
      <div className="stat3"><div><b>{d.totals.sessions}</b><span>{t('sessions')}</span></div><div><b>{d.totals.sets}</b><span>{t('sets')}</span></div><div><b>{tons(d.totals.volume)}</b><span>{t('volume')}</span></div></div>
      {d.sessions.length === 0 && <p className="muted" style={{ margin: 0 }}>{t('No workout this week.')}</p>}
      {d.sessions.map(({ session, recap }) => (
        <a key={session.id} href={href('history', session.id)} className="card stack" style={{ textDecoration: 'none', color: 'inherit', gap: 6 }}>
          <span className="eyebrow">{session.date ? dayLabel(session.date) : ''}</span>
          <b className="tagged" style={{ fontWeight: 600, fontSize: 20 }}><PlateOf session={session} />{session.title}</b>
          <span className="muted small">{recap.exerciseCount} {t('exercises')} · {recap.workSets} {t('sets')} · {tons(recap.volume)}</span>
          {session.exercises.slice(0, 3).map((e, i) => <span key={i} className="small row between"><span>{byId.get(e.exerciseId)?.name}</span><span>{e.sets.filter((s) => s.kind === 'work').slice(0, 2).map((s, k) => <span key={k} style={{ marginLeft: 8 }}><RepsWeight s={s} /></span>)}</span></span>)}
        </a>
      ))}
    </Sheet>
  );
}

/** « 0:42 · repos 1:30 », ce que le chrono a mesuré. */
const timesOf = (x: SetEntry): string => [x.seconds !== undefined && clock(x.seconds), x.rest !== undefined && t('rest {0}', clock(x.rest))].filter(Boolean).join(' · ');

export function SessionDetail({ id }: { id: string }) {
  const { data, history, repo, reload, toast } = useStore();
  const s = data.sessions.find((x) => x.id === id);
  const [del, setDel] = useState(false);
  const [sheet, setSheet] = useState<'partners' | 'share' | null>(null);
  if (!s) return <div className="screen"><h1 className="page-title">{t('Workout not found')}</h1><a className="btn primary" href={href('history')}>{t('Back to history')}</a></div>;
  const r = sessionRecap(s, data.exercises, history);
  const versus = compareWithPrevious(s, history, data.playlists);
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  return (
    <div className="screen">
      <header className="top">
      <div className="topbar"><BackButton to={href('history')} /><span className="row" style={{ gap: 8 }}>{s.endedAt !== null || s.source === 'import' ? <a className="icon-btn" href={href('history', s.id, 'edit')} aria-label={t('Edit workout')}><Icon name="pencil" size={18} /></a> : null}<button type="button" className="icon-btn" aria-label={t('Delete workout')} onClick={() => setDel(true)}><Icon name="trash" size={18} /></button></span></div>
      <h1 className="page-title tagged"><PlateOf session={s} />{s.title}</h1>
      <span className="muted" style={{ marginTop: -6 }}>{[s.date ? longDay(s.date) : t('Notebook'), data.settings.gyms.list.find((g) => g.id === s.gym)?.name].filter(Boolean).join(' · ')}</span>
      <section className="stat3" style={{ textAlign: 'left' }} aria-label={t('Recap')}>
        <div><b>{r.durationMin ?? '–'}</b><span>{t('min')}</span></div>
        <div><b>{r.workSets}</b><span>{t('sets')}</span></div>
        <div><b>{tons(r.volume)}</b><span>{t('volume')}</span></div>
      </section>
      </header>
      {s.source === 'app' && s.endedAt !== null && (data.settings.drive?.lastAt ?? '') < s.endedAt && <CloudReminder />}
      <TogetherCard session={s} onEdit={() => setSheet('partners')} />
      <div className="row pair">
        {!s.partners && <button type="button" className="btn" onClick={() => setSheet('partners')}><Icon name="users" size={18} /> {t('With someone')}</button>}
        <button type="button" className="btn" onClick={() => setSheet('share')}><Icon name="share" size={18} /> {t('Share|workout')}</button>
      </div>
      <RankUpCard session={s} />
      {versus && (
        <section className="card stack versus" aria-label={t('Compared with last time')}>
          <span className="sep-title">{t('Compared with last time')} <a href={href('history', versus.previous.id)}>{versus.previous.date ? dayMonth(versus.previous.date) : t('Notebook')}</a></span>
          {versus.changes.map((c, i) => (
            <div key={i} className="row between">
              <span className="meta">{byId.get(c.exerciseId)?.name}<br /><RepsWeight s={c.now} /></span>
              <span className={`delta ${c.trend}`}>{c.by ? <>{c.by.value > 0 && <Icon name="up" size={14} stroke={2.5} />}{signed(c.by.value)} {c.by.unit === 'kg' ? t('kg') : tn(Math.abs(c.by.value), 'rep', 'reps')}</> : c.trend === 'new' ? t('Not done last time') : t('Same')}</span>
            </div>
          ))}
        </section>
      )}
      {r.vsPrevious && r.vsPrevious.volumePct !== null && <p className="muted small" style={{ margin: 0 }}>{r.vsPrevious.volumePct >= 0 ? '+' : ''}{dec(r.vsPrevious.volumePct)}% {t('volume vs')} {dayMonth(r.vsPrevious.date)}</p>}
      {r.muscles.length > 0 && <div className="chips">{r.muscles.map((m) => <span key={m.muscle} className="chip">{muscleLabel(m.muscle)} · {m.sets}</span>)}</div>}
      {r.records.length > 0 && (
        <section className="card stack" aria-label={t('Records')}>
          <span className="sep-title">{t('Records')}</span>
          {r.records.filter((x) => x.kind === 'weight').map((x) => <div key={x.exerciseId} className="row"><span className="trophy"><Icon name="trophy" size={18} /></span><span>{byId.get(x.exerciseId)?.name}: <span className="wt">{dec(x.value)}</span> {t('kg')} <span className="muted small">{t('(was')} {dec(x.previous)})</span></span></div>)}
        </section>
      )}
      <div className="lines done-lines">
        {s.exercises.map((e, i) => {
          const ex = byId.get(e.exerciseId);
          return (
            <section key={i} className="line" aria-label={ex?.name}>
              {ex && <ExerciseImage ex={ex} />}
              <div className="grow">
                <a href={href('exercises', e.exerciseId)}>{ex?.name}</a>{e.setup && <span className="sub"> {e.setup}</span>}
                {exerciseSeconds(e.sets) !== null && <span className="sub took"><Icon name="timer" size={14} /> {clock(exerciseSeconds(e.sets)!)}</span>}
                <div className="done-sets">
                  {e.sets.map((x, k) => <span key={k}>{setPrefix(x) && <span className="sub">{setPrefix(x)} </span>}<RepsWeight s={x} />{visibleNote(x.note) && <span className="sub"> {visibleNote(x.note)}</span>}{timesOf(x) && <span className="sub times">{timesOf(x)}</span>}</span>)}
                </div>
                {e.nextTime && <span className="sub next-note"><Icon name="note" size={14} /> {e.nextTime}</span>}
              </div>
            </section>
          );
        })}
      </div>
      {s.notes.map((n, i) => <p key={i} className="card muted" style={{ margin: 0 }}>{n}</p>)}
      {del && <ConfirmSheet title={t('Delete this workout?')} text={t('It disappears from your history and your statistics.')} confirm={t('Delete workout')} onClose={() => setDel(false)} onConfirm={async () => { await repo.deleteSession(s.id); await reload(); toast(t('Workout deleted')); go('history'); }} />}
      {sheet === 'partners' && <PartnersSheet session={s} onClose={() => setSheet(null)} />}
      {sheet === 'share' && <ShareSheet session={s} onClose={() => setSheet(null)} />}
      <button type="button" className="btn big ghost" onClick={() => back(['history'])}>{t('Close')}</button>
    </div>
  );
}
