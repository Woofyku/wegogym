import { t, tn, type Key } from '../i18n';
import { useMemo, useState } from 'react';
import { parseRaceTime, RACE_KM, raceProgress, setRaceGoal, type RaceProgress } from '../domain/race-goal';
import type { RaceGoal } from '../domain/types';
import { Sheet } from './components';
import { Icon } from './icons';
import { clock } from './lib/rest';
import { dayMonth, todayISO } from './lib/time';
import { duration } from './Run';
import { useStore } from './store';

const NAMED: Record<number, Key> = { 21.1: 'Half marathon', 42.2: 'Marathon' };
export const raceName = (km: number): string => (NAMED[km] ? t(NAMED[km]) : t('{0} km', km));
const time = (seconds: number): string => duration(seconds / 60);
export const goalText = (g: RaceGoal): string => t('{0} in {1}', raceName(g.km), time(g.seconds));
export const gapText = (gap: number): string => (gap <= 0 ? t('Goal within reach') : t('{0} to gain', time(gap)));

export function useRaceProgress(): RaceProgress | null {
  const { data } = useStore();
  const goal = data.plan.raceGoal;
  const today = todayISO();
  return useMemo(() => (goal ? raceProgress(goal, data.runs, today) : null), [goal, data.runs, today]);
}

/** L'objectif de course et le chemin parcouru ; sinon de quoi en choisir un. */
export function RaceGoalCard() {
  const p = useRaceProgress();
  const [edit, setEdit] = useState(false);
  return (
    <>
      {!p ? (
        <button type="button" className="btn big" onClick={() => setEdit(true)}><Icon name="target" size={20} /> {t('Set a race goal')}</button>
      ) : (
        <section className="card stack" style={{ gap: 12 }} aria-label={t('Race goal')}>
          <div className="row between">
            <span>
              <h2 className="sep-title" style={{ fontSize: 18 }}>{goalText(p.goal)}</h2>
              <span className="muted small">{[p.goal.date && dayMonth(p.goal.date), p.daysLeft !== null && (p.daysLeft < 0 ? t('race over') : p.daysLeft === 0 ? t('today|race') : tn(p.daysLeft, 'in {0} day', 'in {0} days'))].filter(Boolean).join(' · ')}</span>
            </span>
            <button type="button" className="icon-btn plain" aria-label={t('Edit race goal')} onClick={() => setEdit(true)}><Icon name="pencil" size={18} /></button>
          </div>
          {p.estimate ? (
            <div className="grid2">
              <div><span className="eyebrow">{t('Today, you can run')}</span><div className="wt" style={{ fontSize: 26 }}>{time(p.estimate.seconds)}</div><b className="small">{gapText(p.gap!)}</b></div>
              <div><span className="eyebrow">{t('Pace to hold')}</span><div><span className="wt" style={{ fontSize: 26 }}>{clock(p.pace)}</span> <span className="muted small">/km</span></div></div>
            </div>
          ) : (
            <p style={{ margin: 0 }}>{t('Run at least {0} km to get an estimate.', p.minKm)}</p>
          )}
          <GoalChart p={p} />
        </section>
      )}
      {edit && <RaceGoalSheet goal={p?.goal ?? null} onClose={() => setEdit(false)} />}
    </>
  );
}

const W = 340;
const H = 160;
const PAD = { l: 52, r: 12, t: 18, b: 24 };

/** Temps estimé à la fin de chaque semaine, et la ligne de l'objectif. Plus haut = plus rapide. */
function GoalChart({ p }: { p: RaceProgress }) {
  const [sel, setSel] = useState<string | null>(null);
  const pts = p.points;
  if (pts.length < 2) return null;
  const all = [...pts.map((x) => x.seconds), p.goal.seconds];
  const step = [30, 60, 120, 300, 600, 1200].find((s) => (Math.max(...all) - Math.min(...all)) / s <= 4) ?? 3600;
  const lo = Math.floor(Math.min(...all) / step) * step;
  const hi = Math.max(lo + step, Math.ceil(Math.max(...all) / step) * step);
  const levels = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const day = (iso: string): number => Date.parse(iso) / 86_400_000;
  const [x0, x1] = [day(pts[0]!.date), day(pts.at(-1)!.date)];
  const X = (d: string): number => PAD.l + ((day(d) - x0) / (x1 - x0)) * (W - PAD.l - PAD.r);
  const Y = (v: number): number => PAD.t + ((v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const cur = pts.find((x) => x.date === sel) ?? pts.at(-1)!;
  return (
    <div>
      <div className="row between" style={{ marginBottom: 6 }}><b className="small">{t('Week after week')}</b><span aria-live="polite"><span className="muted small">{dayMonth(cur.date)}</span> <span className="wt">{time(cur.seconds)}</span></span></div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t('Estimated time, from {0} to {1}, goal {2}', time(pts[0]!.seconds), time(pts.at(-1)!.seconds), time(p.goal.seconds))}>
        {levels.map((v) => <g key={v}><line className="grid" x1={PAD.l} x2={W - PAD.r} y1={Y(v)} y2={Y(v)} /><text x={PAD.l - 8} y={Y(v) + 4} textAnchor="end">{time(v)}</text></g>)}
        <line className="goal" x1={PAD.l} x2={W - PAD.r} y1={Y(p.goal.seconds)} y2={Y(p.goal.seconds)} />
        <text className="wl" x={PAD.l + 4} y={Y(p.goal.seconds) - 5}>{t('GOAL')}</text>
        <text x={PAD.l} y={H - 6}>{dayMonth(pts[0]!.date)}</text>
        <text x={W - PAD.r} y={H - 6} textAnchor="end">{dayMonth(pts.at(-1)!.date)}</text>
        <path className="line" d={pts.map((x, i) => `${i ? 'L' : 'M'}${X(x.date).toFixed(1)},${Y(x.seconds).toFixed(1)}`).join(' ')} />
        {pts.map((x) => (
          <g key={x.date}>
            <circle className={x === cur ? 'new' : 'pt'} cx={X(x.date)} cy={Y(x.seconds)} r={x === cur ? 6 : 3.5} />
            <circle cx={X(x.date)} cy={Y(x.seconds)} r="12" fill="transparent" tabIndex={0} role="button" aria-label={`${dayMonth(x.date)}: ${time(x.seconds)}`} style={{ cursor: 'pointer' }} onClick={() => setSel(x.date)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(x.date)} />
          </g>
        ))}
      </svg>
    </div>
  );
}

function RaceGoalSheet({ goal, onClose }: { goal: RaceGoal | null; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [km, setKm] = useState(goal?.km ?? 10);
  const [text, setText] = useState(goal ? time(goal.seconds) : '');
  const [date, setDate] = useState(goal?.date ?? '');
  const seconds = parseRaceTime(text, km);
  const save = async (next: RaceGoal | null) => {
    const r = setRaceGoal(data.plan, next, todayISO());
    if (!r.ok) return toast(r.error, true);
    await repo.savePlan(r.plan);
    await reload();
    onClose();
    toast(next ? t('Race goal saved') : t('Race goal removed'));
  };
  return (
    <Sheet title={t('Race goal')} onClose={onClose} focusField={false}>
      <div className="field"><span>{t('Distance')}</span>
        <div className="chips" role="group" aria-label={t('Distance')}>
          {RACE_KM.map((d) => <button key={d} type="button" className={`chip${d === km ? ' on' : ' outline'}`} aria-pressed={d === km} onClick={() => setKm(d)}>{raceName(d)}</button>)}
        </div>
      </div>
      <label className="field"><span>{t('Time to beat')}</span><input className="input num" placeholder={km > 20 ? '1:45:00' : km === 10 ? '50:00' : '25:00'} value={text} onChange={(e) => setText(e.target.value)} /></label>
      {seconds !== null && seconds / km >= 150 && seconds / km <= 900 && <b className="small">{time(seconds)} · {clock(Math.round(seconds / km))} /km</b>}
      <label className="field"><span>{t('Race day (optional)')}</span><input className="input" type="date" min={todayISO()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <button type="button" className="btn primary big" onClick={() => void save({ km, seconds: seconds ?? 0, date: date || null })}>{t('Save')}</button>
      {goal && <button type="button" className="btn big ghost danger" onClick={() => void save(null)}>{t('Remove the goal')}</button>}
    </Sheet>
  );
}

/** Une ligne de l'accueil, sous « Course ». */
export function RaceGoalRow({ href }: { href: string }) {
  const p = useRaceProgress();
  if (!p) return null;
  return (
    <a className="freq" href={href} style={{ textDecoration: 'none', color: 'inherit', borderTop: '1px solid var(--line)' }}>
      <span>{goalText(p.goal)}</span>
      {p.estimate && <span style={{ textAlign: 'right' }}><span className="wt">{time(p.estimate.seconds)}</span> <span className="muted small">{gapText(p.gap!)}</span></span>}
    </a>
  );
}

