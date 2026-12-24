import { dec, t, tn, tr } from '../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { readRunFile } from '../data/strava';
import { setWeeklyRuns } from '../domain/planning';
import { newRun, paceSec, updateRun } from '../domain/runs';
import { fitness, legDays, pacing } from '../domain/run-insights';
import { linkShoes, usualShoe } from '../domain/shoes';
import { mergeRuns, type ImportedRun } from '../domain/strava';
import { addDays } from '../domain/planning';
import type { Run } from '../domain/types';
import { ConfirmSheet, Sheet } from './components';
import { Icon } from './icons';
import { clock } from './lib/rest';
import { dayMonth, longDay, timeOf, todayISO, uid } from './lib/time';
import { useStore } from './store';

/** « 24:37 » ou « 1:02:05 » */
export const duration = (min: number): string => {
  const s = Math.round(min * 60);
  return s < 3600 ? clock(s) : `${Math.floor(s / 3600)}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
};
const num = (s: string): number | null => (s.trim() === '' ? null : Number(s.replace(',', '.')));

/** Noter une course, ou en corriger une. */
export function RunSheet({ run, onClose }: { run: Run | null; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const target = data.plan.weeklyRuns;
  const [km, setKm] = useState(run?.distanceKm == null ? '' : dec(run.distanceKm));
  const [min, setMin] = useState(run?.durationMin == null ? '' : dec(run.durationMin));
  const [date, setDate] = useState(run?.date ?? todayISO());
  const [shoe, setShoe] = useState((run ? run.shoeId : usualShoe(data.shoes, data.runs)) ?? '');
  const shoes = data.shoes.filter((s) => !s.retired || s.id === run?.shoeId);
  const [perWeek, setPerWeek] = useState(String(target ?? 2));
  const save = async () => {
    const input = { distanceKm: num(km), durationMin: num(min), shoeId: shoe || null };
    const r = run ? updateRun(run, { ...input, date }) : newRun(uid('run'), date, input);
    if (!r.ok) return toast(r.error, true);
    await repo.saveRun(r.run);
    if (!run && Number(perWeek) !== target) {
      const p = setWeeklyRuns(data.plan, Number(perWeek) || null);
      if (p.ok) await repo.savePlan(p.plan);
    }
    await reload();
    onClose();
    toast(t('Run saved'));
  };
  return (
    <Sheet title={run ? t('Edit run') : t('Log a run')} onClose={onClose}>
      <label className="field"><span>{t('Date')}</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>{t('Distance (km)')}</span><input className="input num" inputMode="decimal" value={km} onChange={(e) => setKm(e.target.value)} aria-label={t('Distance in kilometres')} /></label>
        <label className="field" style={{ flex: 1 }}><span>{t('Time (min)')}</span><input className="input num" inputMode="decimal" value={min} onChange={(e) => setMin(e.target.value)} aria-label={t('Duration in minutes')} /></label>
      </div>
      {shoes.length > 0 && (
        <label className="field"><span>{t('Shoes')}</span>
          <select className="input" value={shoe} onChange={(e) => setShoe(e.target.value)}><option value="">{t('None|shoes')}</option>{shoes.map((s) => <option key={s.id} value={s.id}>{s.name}</option>)}</select>
        </label>
      )}
      {!run && (
        <label className="field"><span>{t('Runs per week')}</span>
          <select className="input" value={perWeek} onChange={(e) => setPerWeek(e.target.value)}>{[1, 2, 3, 4, 5, 6, 7].map((n) => <option key={n} value={n}>{n}</option>)}</select>
        </label>
      )}
      <button type="button" className="btn primary big" onClick={() => void save()}>{t('Save')}</button>
    </Sheet>
  );
}

/** Tout ce qu'on sait d'une course : allure, cœur, dénivelé, temps de chaque kilomètre. */
export function RunView({ run, onClose, onEdit }: { run: Run; onClose: () => void; onEdit: () => void }) {
  const { data, history, repo, reload, toast } = useStore();
  const [ask, setAsk] = useState(false);
  const d = run.detail;
  const pace = paceSec(run);
  const splits = d?.splits ?? [];
  const best = Math.min(...splits);
  const effort = pacing(run);
  const legs = useMemo(() => legDays(history, data.exercises).has(addDays(run.date, -1)), [history, data.exercises, run.date]);
  const shoe = data.shoes.find((s) => s.id === run.shoeId);
  const facts = [
    d?.avgHr != null && [t('Average heart rate'), `${d.avgHr} bpm`],
    d?.maxHr != null && [t('Highest heart rate'), `${d.maxHr} bpm`],
    d?.elevationM != null && [t('Climb'), `${d.elevationM} m`],
    d?.cadence != null && [t('Steps per minute'), String(d.cadence)],
    d?.calories != null && [t('Calories'), String(d.calories)],
    shoe && [t('Shoes'), shoe.name],
    legs && [t('The day before'), t('Leg workout')],
  ].filter((x): x is [string, string] => Array.isArray(x));
  if (ask) return <ConfirmSheet title={t('Delete this run?')} text={longDay(run.date)} confirm={t('Delete')} onClose={() => setAsk(false)} onConfirm={async () => { await repo.deleteRun(run.id); await reload(); onClose(); toast(t('Run deleted')); }} />;
  return (
    <Sheet title={d?.name ?? t('Run')} onClose={onClose}>
      <span className="eyebrow">{longDay(run.date)}{d?.startedAt && ` · ${timeOf(new Date(d.startedAt))}`}</span>
      <div className="stat3" style={{ textAlign: 'left' }} role="group" aria-label={t('Totals')}>
        <div><b>{run.distanceKm === null ? '–' : dec(run.distanceKm)}</b><span>km</span></div>
        <div><b>{run.durationMin === null ? '–' : duration(run.durationMin)}</b><span>{t('time|run')}</span></div>
        <div><b>{pace === null ? '–' : clock(pace)}</b><span>/km</span></div>
      </div>
      {facts.length > 0 && <div className="card flush divided">{facts.map(([k, v]) => <div key={k} className="row between fact"><span>{k}</span><b>{v}</b></div>)}</div>}
      {splits.length > 0 && (
        <section className="card" aria-label={t('Time of each kilometre')}>
          <div className="sep-title" style={{ marginBottom: 8 }}>{t('Time of each kilometre')}</div>
          {/* plus la barre est longue, plus le kilomètre est rapide */}
          {splits.map((s, i) => <div key={i} className={`split${s === best ? ' best' : ''}`}><span>{i + 1}</span><i style={{ width: `${Math.max(8, (best / s) * 100)}%` }} /><b>{clock(s)}</b></div>)}
          {effort && (
            <p className="effort">
              {effort.kind === 'steady' ? t('Even pace from start to finish') : effort.kind === 'fade' ? t('Started too fast: {0} s/km lost in the second half', effort.seconds) : t('Finished stronger: {0} s/km gained in the second half', effort.seconds)}
            </p>
          )}
        </section>
      )}
      <button type="button" className="btn big" onClick={onEdit}><Icon name="pencil" size={18} /> {t('Edit')}</button>
      <button type="button" className="btn big ghost danger" onClick={() => setAsk(true)}>{t('Delete this run')}</button>
    </Sheet>
  );
}

/** Import des courses d'un fichier Strava : on montre ce qui va être ajouté, puis la personne valide. */
export function RunImportSheet({ file, onClose }: { file: File | null; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<ImportedRun[] | null>(null);
  const plan = useMemo(() => {
    if (!found) return null;
    const linked = linkShoes(found, data.shoes, () => uid('shoe'));
    const merged = mergeRuns(data.runs, linked.runs);
    // seulement les paires dont une course enregistrée a besoin
    return { ...merged, shoes: linked.created.filter((s) => merged.save.some((r) => r.shoeId === s.id)) };
  }, [found, data.runs, data.shoes]);
  const read = async (f: File) => {
    setBusy(true);
    setError(null);
    setFound(null);
    const r = await readRunFile(f);
    if (r.ok) setFound(r.runs);
    else setError(r.error);
    setBusy(false);
  };
  const latest = useRef(read);
  useEffect(() => {
    if (file) void latest.current(file);
  }, [file]);
  const save = async () => {
    if (!plan) return;
    setBusy(true);
    try {
      await repo.saveRuns(plan.save, plan.shoes);
      await reload();
      onClose();
      toast(tn(plan.save.length, '{0} run imported', '{0} runs imported'));
    } catch {
      setBusy(false);
      toast(t('Could not save.'), true);
    }
  };
  return (
    <Sheet title={t('Import from Strava')} onClose={onClose}>
      {!plan && (
        <ol className="steps">
          <li>{t('On strava.com: Settings, My account, then “Download or delete your account”, “Get started”.')}</li>
          <li>{t('Only ask for the archive (step 2). Do not touch the deletion (step 3).')}</li>
          <li>{t('Strava emails you a .zip file: choose it here as it is.')}</li>
        </ol>
      )}
      {error && <p className="error" role="alert">{tr(error)}</p>}
      {plan && (
        <div className="card flush divided" role="status">
          <div className="row between fact"><span>{t('New runs')}</span><b>{plan.added}</b></div>
          {plan.completed > 0 && <div className="row between fact"><span>{t('Runs completed with more details')}</span><b>{plan.completed}</b></div>}
          {plan.shoes.length > 0 && <div className="row between fact"><span>{t('New shoes')}</span><b>{plan.shoes.length}</b></div>}
          {plan.same > 0 && <div className="row between fact"><span>{t('Already there')}</span><b>{plan.same}</b></div>}
        </div>
      )}
      {plan && plan.save.length > 0
        ? <button type="button" className="btn primary big" disabled={busy} onClick={() => void save()}>{t('Import')}</button>
        : <button type="button" className="btn primary big" disabled={busy} onClick={() => input.current?.click()}><Icon name="upload" size={20} /> {busy ? t('Reading…') : t('Choose the file')}</button>}
      {/* pas de filtre : Android grise les .gpx, dont il ne connaît pas le type */}
      <input ref={input} type="file" hidden aria-label={t('Strava file')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} />
    </Sheet>
  );
}

const W = 340;
const H = 180;
const PAD = { l: 40, r: 14, t: 16, b: 24 };
const SHOWN = 40;

/** Allure de chaque course, la plus rapide en haut, telle quelle ou ramenée au même cœur. On touche un point pour lire la course. */
export function PaceChart({ runs, onOpen }: { runs: readonly Run[]; onOpen: (r: Run) => void }) {
  const plain = useMemo(() => runs.flatMap((r) => { const p = paceSec(r); return p === null ? [] : [{ r, p }]; }).sort((a, b) => a.r.date.localeCompare(b.r.date)).slice(-SHOWN), [runs]);
  const fit = useMemo(() => fitness(runs, todayISO()), [runs]);
  const [atHr, setAtHr] = useState(false);
  const equal = atHr && fit !== null;
  const pts = equal ? fit.points.map((x) => ({ r: x.run, p: x.pace })) : plain;
  const [sel, setSel] = useState<string | null>(null);
  if (pts.length < 2) return null;
  const p = pts.map((x) => x.p);
  const step = [15, 30, 60, 120, 300, 600].find((s) => (Math.max(...p) - Math.min(...p)) / s <= 4) ?? 1200;
  const lo = Math.floor(Math.min(...p) / step) * step;
  const hi = Math.max(lo + step, Math.ceil(Math.max(...p) / step) * step);
  const levels = Array.from({ length: Math.round((hi - lo) / step) + 1 }, (_, i) => lo + i * step);
  const X = (i: number): number => PAD.l + (i / (pts.length - 1)) * (W - PAD.l - PAD.r);
  const Y = (v: number): number => PAD.t + ((v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const cur = pts.find((x) => x.r.id === sel) ?? pts.at(-1)!;
  return (
    <section className="card" aria-label={t('Pace chart')}>
      {fit && (
        <div className="tabs" role="tablist" style={{ marginBottom: 6 }}>
          <button type="button" role="tab" aria-selected={!equal} onClick={() => setAtHr(false)}>{t('Pace')}</button>
          <button type="button" role="tab" aria-selected={equal} onClick={() => setAtHr(true)}>{t('At {0} bpm', fit.hr)}</button>
        </div>
      )}
      <div className="row between" style={{ marginBottom: 6 }}>
        {!fit ? <h2 className="sep-title">{t('Pace')}</h2> : <b className="small">{equal && fit.change !== null && (fit.change === 0 ? t('no change') : fit.change < 0 ? t('{0} s faster', -fit.change) : t('{0} s slower', fit.change))}</b>}
        <button type="button" className="link" aria-live="polite" onClick={() => onOpen(cur.r)}><span className="muted small">{dayMonth(cur.r.date)} · {t('{0} km', dec(cur.r.distanceKm!))}</span> <span className="wt">{clock(cur.p)}</span> <span className="muted small">/km</span></button>
      </div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={t('Pace of {0} runs, from {1} to {2} per kilometre', pts.length, clock(p[0]!), clock(p.at(-1)!))}>
        {levels.map((v) => <g key={v}><line className="grid" x1={PAD.l} x2={W - PAD.r} y1={Y(v)} y2={Y(v)} /><text x={PAD.l - 8} y={Y(v) + 4} textAnchor="end">{clock(v)}</text></g>)}
        <text x={PAD.l} y={H - 6}>{dayMonth(pts[0]!.r.date)}</text>
        <text x={W - PAD.r} y={H - 6} textAnchor="end">{dayMonth(pts.at(-1)!.r.date)}</text>
        <path className="line" d={pts.map((x, i) => `${i ? 'L' : 'M'}${X(i).toFixed(1)},${Y(x.p).toFixed(1)}`).join(' ')} />
        {pts.map((x, i) => (
          <g key={x.r.id}>
            <circle className={x === cur ? 'new' : 'pt'} cx={X(i)} cy={Y(x.p)} r={x === cur ? 6 : 3.5} />
            <circle cx={X(i)} cy={Y(x.p)} r="12" fill="transparent" tabIndex={0} role="button" aria-label={`${dayMonth(x.r.date)}: ${clock(x.p)} /km`} style={{ cursor: 'pointer' }} onClick={() => setSel(x.r.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(x.r.id)} />
          </g>
        ))}
      </svg>
    </section>
  );
}
