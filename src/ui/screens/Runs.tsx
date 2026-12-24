import { dec, t, tn } from '../../i18n';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { addDays } from '../../domain/planning';
import { paceSec, paceTrend, runRecords, weeklyKm } from '../../domain/runs';
import type { Run } from '../../domain/types';
import { BackButton, Empty } from '../components';
import { Icon } from '../icons';
import { clock } from '../lib/rest';
import { giveRunFile, sharedRunFile } from '../lib/shared';
import { dayMonth, longDay, todayISO, weekRange } from '../lib/time';
import { href } from '../router';
import { RaceGoalCard } from '../RaceGoal';
import { RaceTimes, RunHabits } from '../RunInsights';
import { Shoes } from '../Shoes';
import { duration, PaceChart, RunImportSheet, RunSheet, RunView } from '../Run';
import { useStore } from '../store';

const PAGE = 30;

/** Toutes les courses : allure et évolution, kilomètres par semaine, records. */
export function Runs() {
  const { data } = useStore();
  const { runs } = data;
  const today = todayISO();
  const [shared] = useState(sharedRunFile);
  const [sheet, setSheet] = useState<null | 'add' | 'import' | { view: string } | { edit: Run }>(shared ? 'import' : null);
  const [shown, setShown] = useState(PAGE);
  const [week, setWeek] = useState<string | null>(null);
  useEffect(() => giveRunFile(null), []);
  const trend = useMemo(() => paceTrend(runs, today), [runs, today]);
  const best = useMemo(() => runRecords(runs), [runs]);
  const weeks = useMemo(() => weeklyKm(runs, today), [runs, today]);
  const max = Math.max(1, ...weeks.map((w) => w.km));
  const cur = weeks.find((w) => w.weekStart === week) ?? weeks.at(-1)!;
  const view = sheet && typeof sheet === 'object' && 'view' in sheet ? runs.find((r) => r.id === sheet.view) : undefined;
  const open = (r: Run) => setSheet({ view: r.id });
  const record = (label: string, run: Run, value: ReactNode) => (
    <button type="button" className="list-row" onClick={() => open(run)}><span className="meta"><span className="name">{label}</span><br /><span className="sub">{longDay(run.date)}</span></span><span>{value}</span></button>
  );
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /><button type="button" className="btn sm primary" onClick={() => setSheet('add')}><Icon name="plus" size={16} /> {t('Add')}</button></div>
        <h1 className="page-title">{t('Runs')}</h1>
        {trend && (
          <div>
            <span className="big-number">{clock(trend.pace)}<small>/km</small></span>
            <div className="muted" style={{ marginTop: 6 }}>
              {t('average of the last 4 weeks')}
              {trend.change !== null && trend.change !== 0 && <> · {trend.change < 0 ? t('{0} s faster', -trend.change) : t('{0} s slower', trend.change)}</>}
            </div>
          </div>
        )}
      </header>
      {runs.length === 0 && <Empty>{t('No run yet.')}</Empty>}
      <PaceChart runs={runs} onOpen={open} />
      {weeks.some((w) => w.km > 0) && (
        <section className="card" aria-label={t('Kilometres per week')}>
          <div className="sep-title" style={{ marginBottom: 12 }}>{t('Kilometres per week')}</div>
          <div className="bars">
            {weeks.map((w) => <button key={w.weekStart} type="button" className={w === cur ? 'cur' : ''} style={{ height: `${Math.max(4, (w.km / max) * 100)}%` }} aria-label={t('Week of {0}: {1}', weekRange(w.weekStart, addDays(w.weekStart, 6)), `${dec(w.km)} km`)} onClick={() => setWeek(w.weekStart)} />)}
          </div>
          <div className="row between small muted" style={{ marginTop: 10 }}><span>{weekRange(cur.weekStart, addDays(cur.weekStart, 6))}</span><span>{tn(cur.runs, '{0} run', '{0} runs')} · {t('{0} km', dec(cur.km))}</span></div>
        </section>
      )}
      <RaceGoalCard />
      <RaceTimes runs={runs} onOpen={open} />
      {(best.longest || best.fastest) && <h2 className="section-title">{t('Records')}</h2>}
      {(best.longest || best.fastest) && (
        <section className="card flush divided" aria-label={t('Records')}>
          {best.longest && record(t('Longest run'), best.longest, <><span className="wt">{dec(best.longest.distanceKm!)}</span> <span className="muted small">km</span></>)}
          {best.fastest && record(t('Best pace (3 km or more)'), best.fastest, <><span className="wt">{clock(paceSec(best.fastest)!)}</span> <span className="muted small">/km</span></>)}
          {best.bestKm && record(t('Fastest kilometre'), best.bestKm.run, <span className="wt">{clock(best.bestKm.seconds)}</span>)}
        </section>
      )}
      <RunHabits runs={runs} />
      <Shoes />
      <button type="button" className={`btn big${runs.length === 0 ? ' primary' : ''}`} onClick={() => setSheet('import')}><Icon name="upload" size={20} /> {t('Import from Strava')}</button>
      {runs.length > 0 && (
        <div className="card flush divided">
          {runs.slice(0, shown).map((r) => {
            const p = paceSec(r);
            return (
              <button key={r.id} type="button" className="list-row" onClick={() => open(r)}>
                <span className="meta"><span className="eyebrow">{longDay(r.date)}</span><br /><span className="name">{r.detail?.name ?? t('Run')}</span><br /><span className="sub">{[r.distanceKm !== null && t('{0} km', dec(r.distanceKm)), r.durationMin !== null && duration(r.durationMin)].filter(Boolean).join(' · ')}</span></span>
                {p !== null && <span style={{ whiteSpace: 'nowrap' }}><span className="wt">{clock(p)}</span> <span className="muted small">/km</span></span>}
              </button>
            );
          })}
        </div>
      )}
      {runs.length > shown && <button type="button" className="btn big" onClick={() => setShown(shown + PAGE)}>{t('Show more')}</button>}
      {sheet === 'add' && <RunSheet run={null} onClose={() => setSheet(null)} />}
      {sheet === 'import' && <RunImportSheet file={shared} onClose={() => setSheet(null)} />}
      {view && <RunView run={view} onClose={() => setSheet(null)} onEdit={() => setSheet({ edit: view })} />}
      {sheet && typeof sheet === 'object' && 'edit' in sheet && <RunSheet run={sheet.edit} onClose={() => setSheet(null)} />}
    </div>
  );
}
