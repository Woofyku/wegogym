import { dec, t, tr } from '../i18n';
import { useEffect, useId, useRef, useState } from 'react';
import { GYM_NAME_MAX, addGym, editGym, parseSteps, removeGym, type Gym, type GymWeights } from '../domain/gyms';
import { STACK_STEPS } from '../domain/weights';
import { ConfirmSheet, Sheet } from './components';
import { Icon } from './icons';
import { useStore } from './store';

/** « 4,5 à 91 kg », ou « Poids libre ». */
export function gymWeightsText(w: GymWeights): string {
  if (w === 'free') return t('Free weight');
  const steps = w === 'stack' ? STACK_STEPS : w;
  return t('{0} to {1} kg', steps[0]!, steps.at(-1)!);
}

/** Le nom de la salle, et la liste au toucher. Partout où des charges se comparent. `of` et `onPick` : celle d'une séance passée. */
export function GymMenu({ of, onPick }: { of?: Gym; onPick?: (id: string) => void } = {}) {
  const store = useStore();
  const { data } = store;
  const [gym, setGym] = [of ?? store.gym, onPick ?? store.setGym];
  const [open, setOpen] = useState(false);
  const [adding, setAdding] = useState(false);
  const box = useRef<HTMLDivElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const away = (e: Event) => !box.current?.contains(e.target as Node) && setOpen(false);
    const key = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('pointerdown', away);
    document.addEventListener('keydown', key);
    return () => {
      document.removeEventListener('pointerdown', away);
      document.removeEventListener('keydown', key);
    };
  }, [open]);
  return (
    <div className="gym-menu" ref={box}>
      <button type="button" className="gym-btn" aria-haspopup="menu" aria-expanded={open} aria-controls={open ? id : undefined} aria-label={t('Gym: {0}. Change', gym.name)} onClick={() => setOpen(!open)}>
        <Icon name="pin" size={18} /><span>{gym.name}</span><Icon name="fold" size={16} />
      </button>
      {open && (
        <div className="pop" role="menu" id={id} aria-label={t('Gym')}>
          {data.settings.gyms.list.map((g) => (
            <button key={g.id} type="button" role="menuitemradio" aria-checked={g.id === gym.id} onClick={() => { setOpen(false); void setGym(g.id); }}><b>{g.name}</b><span>{gymWeightsText(g.weights)}</span></button>
          ))}
          {!onPick && <button type="button" role="menuitem" className="add" onClick={() => { setOpen(false); setAdding(true); }}><Icon name="plus" size={18} />{t('Add a gym')}</button>}
        </div>
      )}
      {adding && <GymSheet onClose={() => setAdding(false)} />}
    </div>
  );
}

/** Réglages : mes salles et leurs charges. */
export function GymsSettings() {
  const { data } = useStore();
  const [open, setOpen] = useState<Gym | 'new' | null>(null);
  return (
    <section className="card flush divided" aria-label={t('Gyms')}>
      {data.settings.gyms.list.map((g) => (
        <button key={g.id} type="button" className="list-row" onClick={() => setOpen(g)}><Icon name="pin" /><span className="meta"><b>{g.name}</b><br /><span className="sub">{gymWeightsText(g.weights)}</span></span><Icon name="pencil" size={18} /></button>
      ))}
      <button type="button" className="list-row" onClick={() => setOpen('new')}><Icon name="plus" /><b className="meta">{t('Add a gym')}</b></button>
      {open && <GymSheet gym={open === 'new' ? undefined : open} onClose={() => setOpen(null)} />}
    </section>
  );
}

const EXAMPLE = [5, 10, 15, 20, 25].join('  ');

type Kind = 'free' | 'stack' | 'own';

/** Ajouter une salle, ou en modifier une. */
export function GymSheet({ gym, onClose }: { gym?: Gym; onClose: () => void }) {
  const { data, saveSettings, setGym, toast } = useStore();
  const gyms = data.settings.gyms;
  const [name, setName] = useState(gym?.name ?? '');
  const [kind, setKind] = useState<Kind>(gym ? (Array.isArray(gym.weights) ? 'own' : gym.weights) : 'free');
  const [text, setText] = useState(gym && Array.isArray(gym.weights) ? gym.weights.map(dec).join('  ') : '');
  const [err, setErr] = useState('');
  const [removing, setRemoving] = useState(false);
  const steps = parseSteps(text);

  const save = async () => {
    const input = { name, weights: kind === 'own' ? steps : kind };
    const r = gym ? editGym(gyms, gym.id, input) : addGym(gyms, input);
    if (!r.ok) return setErr(tr(r.error));
    await saveSettings({ gyms: r.gyms });
    if (!gym) await setGym(r.id);
    onClose();
  };
  const remove = async () => {
    const r = removeGym(gyms, gym!.id);
    if (!r.ok) return toast(r.error, true);
    await saveSettings({ gyms: r.gyms });
    onClose();
  };
  if (removing) return <ConfirmSheet title={t('Remove {0}?', gym!.name)} text={t('Workouts done there stay in the history.')} confirm={t('Remove')} onConfirm={() => void remove()} onClose={() => setRemoving(false)} />;
  return (
    <Sheet title={gym ? gym.name : t('Add a gym')} onClose={onClose}>
      <label className="field"><span>{t('Name|gym')}</span><input className="input" value={name} maxLength={GYM_NAME_MAX} autoComplete="off" onChange={(e) => { setName(e.target.value); setErr(''); }} /></label>
      <div className="field"><span>{t('Machine weights')}</span>
        <div className="stack" role="radiogroup" aria-label={t('Machine weights')}>
          {([['free', t('Free weight'), ''], ['stack', t('Same as Basic-Fit'), t('{0} to {1} kg', STACK_STEPS[0]!, STACK_STEPS.at(-1)!)], ['own', t('My own list'), '']] as const).map(([k, label, sub]) => (
            <button key={k} type="button" role="radio" aria-checked={kind === k} className={`opt${kind === k ? ' on' : ''}`} onClick={() => { setKind(k); setErr(''); }}>{label}<span className="tail">{sub}</span></button>
          ))}
        </div>
      </div>
      {kind === 'own' && (
        <label className="field"><span>{t('Weights on the plates, in kg')}</span>
          <textarea className="input" inputMode="decimal" value={text} placeholder={EXAMPLE} onChange={(e) => { setText(e.target.value); setErr(''); }} />
        </label>
      )}
      {err && <p className="error" role="alert">{err}</p>}
      <button type="button" className="btn primary big" onClick={() => void save()}>{gym ? t('Save') : t('Add')}</button>
      {gym && gyms.list.length > 1 && <button type="button" className="btn big ghost danger" onClick={() => setRemoving(true)}>{t('Remove this gym')}</button>}
    </Sheet>
  );
}
