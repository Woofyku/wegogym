import { dec, t, tn } from '../i18n';
import { useState } from 'react';
import { DEFAULT_MAX_KM, saveShoe, shoeUse } from '../domain/shoes';
import type { Shoe } from '../domain/types';
import { ConfirmSheet, Sheet } from './components';
import { uid } from './lib/time';
import { useStore } from './store';

const num = (s: string): number | null => (s.trim() === '' ? null : Number(s.replace(',', '.')));

/** Kilomètres de chaque paire ; on touche une paire pour la corriger. */
export function Shoes() {
  const { data } = useStore();
  const [open, setOpen] = useState<Shoe | 'new' | null>(null);
  const list = shoeUse(data.shoes, data.runs);
  return (
    <section aria-label={t('Shoes')} className="stack">
      <h2 className="section-title"><span>{t('Shoes')}</span><button type="button" className="link" onClick={() => setOpen('new')}>+ {t('Add a pair')}</button></h2>
      {list.length > 0 && (
        <div className="card flush divided">
          {list.map(({ shoe, km, worn }) => (
            <button key={shoe.id} type="button" className={`list-row shoe${shoe.retired ? ' off' : ''}`} onClick={() => setOpen(shoe)}>
              <span className="meta">
                <span className="row between"><span className="name">{shoe.name}</span><span style={{ whiteSpace: 'nowrap' }}><span className="wt">{dec(km)}</span> <span className="muted small">/ {shoe.maxKm} km</span></span></span>
                <span className="gauge"><i style={{ width: `${Math.min(100, (km / shoe.maxKm) * 100)}%` }} /></span>
                {(shoe.retired || worn) && <span className={shoe.retired ? 'sub' : 'sub strong'}>{shoe.retired ? t('No longer used') : t('Time for a new pair')}</span>}
              </span>
            </button>
          ))}
        </div>
      )}
      {open && <ShoeSheet shoe={open === 'new' ? null : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

function ShoeSheet({ shoe, onClose }: { shoe: Shoe | null; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [name, setName] = useState(shoe?.name ?? '');
  const [start, setStart] = useState(shoe?.startKm ? dec(shoe.startKm) : '');
  const [max, setMax] = useState(String(shoe?.maxKm ?? DEFAULT_MAX_KM));
  const [retired, setRetired] = useState(shoe?.retired ?? false);
  const [ask, setAsk] = useState(false);
  const runs = shoe ? data.runs.filter((r) => r.shoeId === shoe.id).length : 0;
  const save = async () => {
    const r = saveShoe(shoe?.id ?? uid('shoe'), { name, startKm: num(start), maxKm: num(max), retired }, shoe ?? undefined);
    if (!r.ok) return toast(r.error, true);
    await repo.saveShoe(r.shoe);
    await reload();
    onClose();
  };
  if (ask && shoe) return <ConfirmSheet title={t('Delete this pair?')} text={runs === 0 ? shoe.name : tn(runs, '{0} run stays, without shoes.', '{0} runs stay, without shoes.')} confirm={t('Delete')} onClose={() => setAsk(false)} onConfirm={async () => { await repo.deleteShoe(shoe.id); await reload(); onClose(); }} />;
  return (
    <Sheet title={shoe ? t('Edit this pair') : t('Add a pair')} onClose={onClose}>
      <label className="field"><span>{t('Name|shoes')}</span><input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <div className="row">
        <label className="field" style={{ flex: 1 }}><span>{t('Km already run')}</span><input className="input num" inputMode="decimal" value={start} onChange={(e) => setStart(e.target.value)} /></label>
        <label className="field" style={{ flex: 1 }}><span>{t('Replace at (km)')}</span><input className="input num" inputMode="numeric" value={max} onChange={(e) => setMax(e.target.value)} /></label>
      </div>
      {shoe && <button type="button" className="tick" role="checkbox" aria-checked={retired} style={{ flex: 'none' }} onClick={() => setRetired(!retired)}><i aria-hidden="true">{retired && '✓'}</i>{t('No longer used')}</button>}
      <button type="button" className="btn primary big" onClick={() => void save()}>{t('Save')}</button>
      {shoe && <button type="button" className="btn big ghost danger" onClick={() => setAsk(true)}>{t('Delete this pair')}</button>}
    </Sheet>
  );
}
