import { useMemo, useState } from 'react';
import { BODY_PARTS, BODY_PART_LABEL, bodyStat, newBodyEntry } from '../../domain/body';
import type { BodyEntry, BodyPart } from '../../domain/types';
import { BackButton, ConfirmSheet, Empty, Sheet } from '../components';
import { Icon } from '../icons';
import { href } from '../router';
import { useStore } from '../store';
import { dayMonth, longDay, signed, todayISO } from '../lib/time';

const W = 340;
const H = 170;
const PAD = { l: 36, r: 14, t: 16, b: 24 };

/** Poids du corps dans le temps : une ligne, un point par mesure ; on touche un point pour lire sa valeur. */
function WeightChart({ entries }: { entries: BodyEntry[] }) {
  const pts = useMemo(() => entries.filter((e) => e.weightKg !== null).sort((a, b) => a.date.localeCompare(b.date)).slice(-60), [entries]);
  const [sel, setSel] = useState<string | null>(null);
  if (pts.length < 2) return null;
  const day = (iso: string): number => Date.parse(`${iso}T00:00:00Z`) / 86_400_000;
  const kg = pts.map((p) => p.weightKg!);
  const step = Math.max(1, Math.ceil((Math.max(...kg) - Math.min(...kg)) / 3));
  const lo = Math.floor(Math.min(...kg) / step) * step;
  const levels: number[] = [];
  for (let v = lo; v < Math.max(...kg) + step; v += step) levels.push(v);
  const hi = levels.at(-1)!;
  const x0 = day(pts[0]!.date);
  const span = day(pts.at(-1)!.date) - x0;
  const X = (d: string): number => PAD.l + ((day(d) - x0) / span) * (W - PAD.l - PAD.r);
  const Y = (v: number): number => PAD.t + (1 - (v - lo) / (hi - lo)) * (H - PAD.t - PAD.b);
  const cur = pts.find((p) => p.id === sel) ?? pts.at(-1)!;
  return (
    <section className="card" aria-label="Weight chart">
      <div className="row between" style={{ marginBottom: 6 }}><h2 className="sep-title">Weight</h2><span aria-live="polite"><span className="muted small">{dayMonth(cur.date)}</span> <span className="wt">{cur.weightKg}</span> <span className="muted small">kg</span></span></div>
      <svg className="chart" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={`Body weight, ${pts.length} measurements, from ${kg[0]} to ${kg.at(-1)} kilograms`}>
        {levels.map((v) => <g key={v}><line className="grid" x1={PAD.l} x2={W - PAD.r} y1={Y(v)} y2={Y(v)} /><text x={PAD.l - 8} y={Y(v) + 4} textAnchor="end">{v}</text></g>)}
        <text x={PAD.l} y={H - 6}>{dayMonth(pts[0]!.date)}</text>
        <text x={W - PAD.r} y={H - 6} textAnchor="end">{dayMonth(pts.at(-1)!.date)}</text>
        <path className="line" d={pts.map((p, i) => `${i ? 'L' : 'M'}${X(p.date).toFixed(1)},${Y(p.weightKg!).toFixed(1)}`).join(' ')} />
        {pts.map((p) => (
          <g key={p.id}>
            <circle className={p.id === cur.id ? 'new' : 'pt'} cx={X(p.date)} cy={Y(p.weightKg!)} r={p.id === cur.id ? 6 : 4} />
            <circle cx={X(p.date)} cy={Y(p.weightKg!)} r="14" fill="transparent" tabIndex={0} role="button" aria-label={`${dayMonth(p.date)}: ${p.weightKg} kilograms`} style={{ cursor: 'pointer' }} onClick={() => setSel(p.id)} onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setSel(p.id)} />
          </g>
        ))}
      </svg>
    </section>
  );
}

export function Body() {
  const { data, repo, reload, toast } = useStore();
  const [sheet, setSheet] = useState<null | { entry: BodyEntry | null }>(null);
  const [del, setDel] = useState<BodyEntry | null>(null);
  const weight = bodyStat(data.body, 'weight');
  const parts = BODY_PARTS.flatMap((p) => { const s = bodyStat(data.body, p); return s ? [{ p, s }] : []; });
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /><button type="button" className="btn sm primary" onClick={() => setSheet({ entry: null })}><Icon name="plus" size={16} /> Add</button></div>
        <h1 className="page-title">Body</h1>
        {weight && (
          <div>
            <span className="big-number">{weight.value}<small>kg</small></span>
            {weight.change !== null && <div className="muted" style={{ marginTop: 6 }}>{signed(weight.change)} kg since {dayMonth(weight.since!)}</div>}
          </div>
        )}
      </header>
      {data.body.length === 0 && (
        <>
          <Empty>No measurement yet.</Empty>
          <button type="button" className="btn primary big" onClick={() => setSheet({ entry: null })}>Add my weight</button>
        </>
      )}
      <WeightChart entries={data.body} />
      {parts.length > 0 && (
        <div className="grid2">
          {parts.map(({ p, s }) => (
            <section key={p} className="card" aria-label={BODY_PART_LABEL[p]}>
              <span className="eyebrow">{BODY_PART_LABEL[p]}</span>
              <div><span className="wt" style={{ fontSize: 24 }}>{s.value}</span> <span className="muted small">cm</span></div>
              {s.change !== null && <span className="muted small">{signed(s.change)} since {dayMonth(s.since!)}</span>}
            </section>
          ))}
        </div>
      )}
      {data.body.length > 0 && (
        <>
          <h2 className="section-title">Measurements</h2>
          <div className="card flush divided">
            {data.body.slice(0, 60).map((e) => (
              <div key={e.id} className="row" style={{ padding: '8px 6px 8px 14px' }}>
                <span style={{ flex: 1, minWidth: 0 }}>
                  <span className="eyebrow">{longDay(e.date)}</span><br />
                  {e.weightKg !== null && <span style={{ marginRight: 12 }}><span className="wt">{e.weightKg}</span> <span className="muted small">kg</span></span>}
                  <span className="muted small">{BODY_PARTS.filter((p) => e.parts[p] !== undefined).map((p) => `${BODY_PART_LABEL[p]} ${e.parts[p]}`).join(' · ')}</span>
                </span>
                <button type="button" className="icon-btn plain" aria-label={`Edit ${dayMonth(e.date)}`} onClick={() => setSheet({ entry: e })}><Icon name="pencil" size={18} /></button>
                <button type="button" className="icon-btn plain" aria-label={`Delete ${dayMonth(e.date)}`} onClick={() => setDel(e)}><Icon name="trash" size={18} /></button>
              </div>
            ))}
          </div>
        </>
      )}
      {sheet && <BodySheet entry={sheet.entry} onClose={() => setSheet(null)} />}
      {del && <ConfirmSheet title="Delete this measurement?" text={longDay(del.date)} confirm="Delete" onClose={() => setDel(null)} onConfirm={async () => { await repo.deleteBody(del.id); await reload(); setDel(null); toast('Measurement deleted'); }} />}
    </div>
  );
}

function BodySheet({ entry, onClose }: { entry: BodyEntry | null; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [date, setDate] = useState(entry?.date ?? todayISO());
  const text = (n: number | null | undefined): string => (n == null ? '' : String(n));
  const [kg, setKg] = useState(text(entry?.weightKg));
  const [parts, setParts] = useState<Partial<Record<BodyPart, string>>>(() => Object.fromEntries(BODY_PARTS.map((p) => [p, text(entry?.parts[p])])));
  const num = (t: string | undefined): number | null => (!t || t.trim() === '' ? null : Number(t.replace(',', '.')));
  const save = async () => {
    const typed: Partial<Record<BodyPart, number | null>> = Object.fromEntries(BODY_PARTS.map((p) => [p, num(parts[p])]));
    // nouvelle saisie un jour déjà mesuré : on complète, on n'efface pas ce qui n'est pas ressaisi
    const same = entry ? undefined : data.body.find((b) => b.date === date);
    const r = newBodyEntry(date, { weightKg: num(kg) ?? same?.weightKg ?? null, parts: Object.fromEntries(BODY_PARTS.map((p) => [p, typed[p] ?? same?.parts[p] ?? null])) });
    if (!r.ok) return toast(r.error, true);
    await repo.saveBody(r.entry);
    if (entry && entry.id !== r.entry.id) await repo.deleteBody(entry.id);
    await reload();
    onClose();
    toast('Measurement saved');
  };
  return (
    <Sheet title={entry ? 'Edit measurement' : 'New measurement'} onClose={onClose}>
      <label className="field"><span>Weight (kg)</span><input className="input num" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} aria-label="Body weight in kilograms" /></label>
      <label className="field"><span>Date</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
      <span className="eyebrow">Measurements in cm (optional)</span>
      <div className="grid2">
        {BODY_PARTS.map((p) => <label key={p} className="field"><span>{BODY_PART_LABEL[p]}</span><input className="input num" inputMode="decimal" value={parts[p] ?? ''} onChange={(e) => setParts((x) => ({ ...x, [p]: e.target.value }))} /></label>)}
      </div>
      <button type="button" className="btn primary big" onClick={() => void save()}>Save</button>
    </Sheet>
  );
}
