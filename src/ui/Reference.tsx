import { dec, t, type Key } from '../i18n';
import { useRef, useState } from 'react';
import { formatSetParts, setPrefix } from '../domain/format';
import type { Exercise, SetEntry, SlotReference } from '../domain/types';
import { Sheet } from './components';
import { Icon } from './icons';
import { parseRepsInput, parseWeightInput } from './lib/inputs';

/** « W 32   6 × 38   8 × 34 » : les séries de référence sur une ligne. */
export function ReferenceLine({ reference }: { reference: SlotReference }) {
  return (
    <span className="ref-line" aria-label={t('Reference sets')}>
      {reference.label && <span className="ref-name">{reference.label}</span>}
      {reference.sets.map((s, i) => {
        const p = formatSetParts(s);
        return (
          <span key={i} className="ref-set">
            {p.prefix && <small>{p.prefix}</small>}
            {p.reps && <span className="reps">{p.reps}</span>}
            {p.reps && p.weight && <small>×</small>}
            {p.weight && <span className="wt">{p.weight}</span>}
          </span>
        );
      })}
    </span>
  );
}

type Kind = 'W' | '#' | 'D' | 'E';
const KIND_LABEL: Record<Kind, Key> = { '#': 'Work set', W: 'Warm-up', D: 'Drop set', E: 'Eccentric focus' };

interface Line {
  key: number;
  kind: Kind;
  reps: string;
  weight: string;
  /** Série d'origine : ses autres détails (note, tempo…) sont gardés. */
  from: SetEntry | null;
}

const toSet = (l: Line, reps: { reps: number | null; repsMax: number | null; approx: boolean }, weight: number | null): SetEntry => ({
  kind: l.kind === 'W' ? 'warmup' : 'work',
  weight,
  ...reps,
  drop: l.kind === 'D',
  tags: [...(l.from?.tags ?? []).filter((t) => t !== 'eccentric'), ...(l.kind === 'E' ? (['eccentric'] as const) : [])],
  note: l.from?.note ?? null,
});

/** Saisie d'un entraînement de référence : reps et poids de chaque série. */
export function ReferenceSheet({ ex, reference, onSave, onClose }: { ex: Exercise; reference: SlotReference | null; onSave: (sets: SetEntry[], label: string | null) => void; onClose: () => void }) {
  const seq = useRef(0);
  const blank = (kind: Kind = '#'): Line => ({ key: seq.current++, kind, reps: '', weight: '', from: null });
  const [lines, setLines] = useState<Line[]>(() =>
    reference?.sets.length
      ? reference.sets.map((s) => {
          const p = formatSetParts(s);
          return { key: seq.current++, kind: setPrefix(s) ?? '#', reps: p.reps, weight: p.weight, from: s };
        })
      : [blank()],
  );
  const [label, setLabel] = useState(reference?.label ?? '');
  const [err, setErr] = useState('');
  const patch = (key: number, p: Partial<Line>) => setLines((all) => all.map((l) => (l.key === key ? { ...l, ...p } : l)));
  const save = () => {
    const sets: SetEntry[] = [];
    for (const [i, l] of lines.entries()) {
      const reps = parseRepsInput(l.reps);
      const weight = parseWeightInput(l.weight);
      if (reps === null) return setErr(t('Set {0}, reps: a number such as 12 or 8-10.', i + 1));
      if (weight === undefined) return setErr(t('Set {0}, weight: a number such as 45 or 22.5.', i + 1));
      sets.push(toSet(l, reps, weight));
    }
    onSave(sets, label);
  };
  const listId = `ref-steps-${ex.id}`;
  return (
    <Sheet title={ex.name} onClose={onClose}>
      <span className="eyebrow">{t('Reference sets')}</span>
      {ex.weightSteps && <datalist id={listId}>{ex.weightSteps.map((w) => <option key={w} value={dec(w)} />)}</datalist>}
      <div>
        <div className="ref-row head" aria-hidden="true"><span /><span>{t('REPS')}</span><span className="w">{t('WEIGHT KG')}</span><span /></div>
        {lines.map((l, i) => (
          <div key={l.key} className="ref-row">
            <select className="input kind" aria-label={t('Set {0} type', i + 1)} value={l.kind} onChange={(e) => patch(l.key, { kind: e.target.value as Kind })}>
              {(Object.keys(KIND_LABEL) as Kind[]).map((k) => <option key={k} value={k}>{`${k}\u2003\u2003${t(KIND_LABEL[k])}`}</option>)}
            </select>
            <input className="input num" inputMode="numeric" aria-label={t('Set {0} reps', i + 1)} value={l.reps} onChange={(e) => patch(l.key, { reps: e.target.value })} />
            <input className="input num" inputMode="decimal" list={ex.weightSteps ? listId : undefined} aria-label={t('Set {0} weight in kilograms', i + 1)} value={l.weight} onChange={(e) => patch(l.key, { weight: e.target.value })} />
            <button type="button" className="icon-btn plain" aria-label={t('Remove set {0}', i + 1)} onClick={() => setLines((all) => all.filter((x) => x.key !== l.key))}><Icon name="trash" size={18} /></button>
          </div>
        ))}
      </div>
      <button type="button" className="btn" disabled={lines.length >= 20} onClick={() => setLines((all) => [...all, blank()])}><Icon name="plus" size={18} /> {t('Add set')}</button>
      <label className="field"><span>{t('Name (optional)')}</span><input className="input" maxLength={80} value={label} onChange={(e) => setLabel(e.target.value)} /></label>
      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn primary big" onClick={save}>{t('Save')}</button>
    </Sheet>
  );
}
