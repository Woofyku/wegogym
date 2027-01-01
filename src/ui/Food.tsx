import { dec, lang, t } from '../i18n';
import { useMemo, useState, type ReactNode } from 'react';
import { ageOn } from '../domain/profile';
import { bodyStat } from '../domain/body';
import { allFoods, portionOf, readFood, readPer100, recentFoods, searchFoods, toMyFood, type FoodPick } from '../domain/foods';
import { MEAL_SLOTS, NUTRIENTS, NUTRIENT_LABEL, portionFacts, readGrams, readTarget, SLOT_LABEL, suggestTarget, type DayTarget, type MealSlot } from '../domain/nutrition';
import { trainingDays } from '../domain/planning';
import { weekStartOf } from '../domain/stats';
import type { Per100, Portion } from '../domain/types';
import { Empty, Sheet, useUserImage } from './components';
import { Icon } from './icons';
import { ScanSheet } from './Scanner';
import { href } from './router';
import { useStore } from './store';
import { todayISO, uid } from './lib/time';

export const round = (n: number): string => dec(Math.round(n));

export function FoodPhoto({ id }: { id: string | null }) {
  const url = useUserImage(id);
  return url ? <img className="food-photo" src={url} alt="" decoding="async" /> : null;
}

/** L'étoile des favoris. */
export function Star({ on, name, onToggle }: { on: boolean; name: string; onToggle: () => void }) {
  return <button type="button" className={`star${on ? ' on' : ''}`} aria-pressed={on} aria-label={t('Favourite: {0}', name)} onClick={onToggle}><Icon name={on ? 'starred' : 'star'} size={22} /></button>;
}

const FIELDS = ['kcal', ...NUTRIENTS] as const;
const FIELD_LABEL = { kcal: 'Calories', ...NUTRIENT_LABEL } as const;
type Typed = Record<(typeof FIELDS)[number], string>;
const EMPTY: Typed = { kcal: '', carbs: '', protein: '', fat: '' };

/** Calories et nutriments, tapés. */
function FactsFields({ value, onChange }: { value: Typed; onChange: (v: Typed) => void }) {
  return (
    <div className="grid2">
      {FIELDS.map((k) => (
        <label key={k} className="field"><span>{t(FIELD_LABEL[k])} ({k === 'kcal' ? 'kcal' : 'g'})</span><input className="input" inputMode="decimal" autoComplete="off" maxLength={6} value={value[k]} onChange={(e) => onChange({ ...value, [k]: e.target.value })} /></label>
      ))}
    </div>
  );
}

/** Combien on en mange : des grammes, et ce que ça donne. */
export function PortionSheet({ food, slot, title, submit, onSave, onDelete, onSwap, onClose, onBack }: {
  food: FoodPick & { photo?: Uint8Array | null };
  /** Absent : le moment n'est pas à choisir ici. */
  slot?: MealSlot;
  title?: string;
  submit: (slot: MealSlot | undefined) => string;
  onSave: (p: Portion, slot: MealSlot | undefined, food: FoodPick) => Promise<void>;
  onDelete?: () => void;
  /** En prendre un autre à la place. */
  onSwap?: () => void;
  onClose: () => void;
  onBack?: () => void;
}) {
  const { data, repo, reload, toast } = useStore();
  const [grams, setGrams] = useState(dec(food.grams));
  const [at, setAt] = useState(slot);
  const [typed, setTyped] = useState(EMPTY);
  const [busy, setBusy] = useState(false);
  const favorite = data.foods.find((f) => f.id === food.ref)?.favorite ?? false;
  const [starred, setStarred] = useState(favorite);
  const per100 = food.per100 ?? readPer100(typed);
  const amount = readGrams(grams);
  const facts = amount !== null && per100 ? portionFacts({ grams: amount, per100 }) : null;
  const usual = food.grams;
  const step = (by: number) => setGrams(dec(Math.max(1, Math.round(((amount ?? 0) + by) / Math.abs(by)) * Math.abs(by))));
  const save = async () => {
    if (amount === null) return toast('Enter a real number of grams.', true);
    if (!food.per100 && !per100 && FIELDS.some((k) => typed[k].trim())) return toast('Check the four values for 100 g.', true);
    setBusy(true);
    try {
      const pick: FoodPick = { ...food, per100, favorite: starred };
      // produits scannés, aliments créés et favoris restent sur le téléphone, sans réseau la prochaine fois
      if (food.ref && (food.product || food.ref.startsWith('f-') || starred !== favorite || data.foods.some((f) => f.id === food.ref))) await repo.saveFood(toMyFood(pick, { grams: amount }), food.photo);
      await onSave(portionOf(pick, amount), at, pick);
      await reload();
    } catch {
      setBusy(false);
      toast(t('Could not save. The phone may be out of space.'), true);
    }
  };
  return (
    <Sheet title={title ?? food.name} onClose={onClose} focusField={false}>
      <div className="food-head">
        <FoodPhoto id={food.imageId} />
        <span className="grow">
          {title && <b>{food.name}</b>}
          {food.per100 && !food.product && <span className="muted">{t('{0} kcal for 100 g', round(food.per100.kcal))}</span>}
          {food.brand && <span className="muted">{food.brand}</span>}
          {food.product?.nutriScore && <span className="small">Nutri-Score <b>{food.product.nutriScore.toUpperCase()}</b></span>}
          {food.product?.nova && <span className="small">{t('Processing')} <b>{food.product.nova}</b>/4</span>}
        </span>
        {food.ref && <Star on={starred} name={food.name} onToggle={() => setStarred(!starred)} />}
      </div>
      {!food.per100 && (
        <section className="stack" aria-label={t('Values for 100 g')}>
          <span>{t('Values for 100 g')}</span>
          <FactsFields value={typed} onChange={setTyped} />
        </section>
      )}
      <div className="grams">
        <button type="button" className="icon-btn" aria-label={t('10 grams less')} onClick={() => step(-10)}><Icon name="minus" /></button>
        <label><input inputMode="decimal" autoComplete="off" maxLength={6} aria-label={t('Grams')} value={grams} onFocus={(e) => e.currentTarget.select()} onChange={(e) => setGrams(e.target.value)} /><span>g</span></label>
        <button type="button" className="icon-btn" aria-label={t('10 grams more')} onClick={() => step(10)}><Icon name="plus" /></button>
      </div>
      <div className="chips center" role="group" aria-label={t('Portion')}>
        {[0.5, 1, 1.5, 2].map((k) => { const g = Math.round(usual * k * 10) / 10; return <button key={k} type="button" className={`chip ${amount === g ? 'on' : 'outline'} tall`} aria-pressed={amount === g} onClick={() => setGrams(dec(g))}>{dec(g)} g</button>; })}
      </div>
      <div className="figures4" aria-live="polite">
        {FIELDS.map((k) => <div key={k}><b>{facts ? round(facts[k]) : '–'}</b><span>{k === 'kcal' ? 'kcal' : t(NUTRIENT_LABEL[k])}</span></div>)}
      </div>
      {at && (
        <div className="chips when" role="group" aria-label={t('Meal')}>
          {MEAL_SLOTS.map((s) => <button key={s} type="button" className={`chip ${s === at ? 'on' : 'outline'} tall`} aria-pressed={s === at} onClick={() => setAt(s)}>{t(SLOT_LABEL[s])}</button>)}
        </div>
      )}
      <button type="button" className="btn primary big" disabled={busy} onClick={() => void save()}>{submit(at)}</button>
      {onSwap && <button type="button" className="btn big" onClick={onSwap}>{t('Choose another product')}</button>}
      {onDelete && <button type="button" className="btn big ghost danger" onClick={onDelete}>{t('Remove this food')}</button>}
      {onBack && <button type="button" className="btn big ghost" onClick={onBack}>{t('Back')}</button>}
      {food.product && <p className="muted small" style={{ margin: 0 }}>{t('Source: {0}', 'Open Food Facts')}</p>}
    </Sheet>
  );
}

function FoodRow({ food, onPick, onStar }: { food: FoodPick; onPick: () => void; onStar: () => void }) {
  return (
    <li className="food-row">
      <button type="button" onClick={onPick}>
        <FoodPhoto id={food.imageId} />
        <span className="grow"><b>{food.name}</b><span className="muted small">{[food.brand, food.per100 && t('{0} kcal for 100 g', round(food.per100.kcal))].filter(Boolean).join(' · ')}</span></span>
      </button>
      <Star on={food.favorite} name={food.name} onToggle={onStar} />
    </li>
  );
}

/** Trouver un aliment, le scanner ou le créer, puis dire combien. */
export function FoodPicker({ start = 'search', query = '', title, slot, submit, onAdd, onLabel, onClose }: { start?: 'search' | 'scan'; /** Recherche déjà tapée. */ query?: string; title?: string; slot?: MealSlot; submit: (slot: MealSlot | undefined) => string; onAdd: (p: Portion, slot: MealSlot | undefined) => Promise<void>; /** Produit inconnu : photographier l'étiquette. */ onLabel?: () => void; onClose: () => void }) {
  const { data, repo, reload } = useStore();
  const [view, setView] = useState<'search' | 'scan' | 'create'>(start);
  const [food, setFood] = useState<(FoodPick & { photo?: Uint8Array | null }) | null>(null);
  const [q, setQ] = useState(query);
  const [only, setOnly] = useState(false);
  const all = useMemo(() => allFoods(data.foods, lang()), [data.foods]);
  const stars = all.filter((f) => f.favorite);
  const recent = useMemo(() => recentFoods(data.meals, all), [data.meals, all]);
  const star = async (f: FoodPick) => {
    await repo.saveFood(toMyFood(f, { favorite: !f.favorite }));
    await reload();
  };
  const rows = (list: readonly FoodPick[]) => <ul className="food-list">{list.map((f) => <FoodRow key={f.ref} food={f} onPick={() => setFood(f)} onStar={() => void star(f)} />)}</ul>;

  if (food) return <PortionSheet food={food} slot={slot} submit={submit} onSave={(p, s) => onAdd(p, s)} onClose={onClose} onBack={start === 'scan' ? undefined : () => setFood(null)} />;
  if (view === 'scan') return <ScanSheet onClose={onClose} onLabel={onLabel} onCreate={() => setView('create')} onFound={setFood} />;
  if (view === 'create') return <CreateFood onClose={onClose} onDone={(f) => setFood(f)} name={q} />;

  const found = q.trim() ? searchFoods(only ? stars : all, q).slice(0, 40) : null;
  const shown = new Set([...stars, ...recent].map((f) => f.ref));
  const part = (title: string, list: readonly FoodPick[]): ReactNode => list.length > 0 && <section aria-label={title}><h3 className="sub-title">{title}</h3>{rows(list)}</section>;
  return (
    <Sheet title={title ?? t('Add a food')} onClose={onClose} tall>
      <div className="row" style={{ gap: 8 }}>
        <div className="search grow"><Icon name="search" size={18} /><input className="input" type="search" enterKeyHint="search" autoComplete="off" placeholder={t('What did you eat?')} aria-label={t('What did you eat?')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} /></div>
        <button type="button" className="icon-btn" aria-label={t('Scan a product')} onClick={() => setView('scan')}><Icon name="barcode" /></button>
      </div>
      <div className="chips">
        {stars.length > 0 && <button type="button" className={`chip ${only ? 'on' : 'outline'} tall`} aria-pressed={only} onClick={() => setOnly(!only)}>{t('Favourites')} · {stars.length}</button>}
        <button type="button" className="chip outline tall" onClick={() => setView('create')}><Icon name="plus" size={14} stroke={2.5} /> {t('Create a food')}</button>
      </div>
      {found ? (
        found.length > 0 ? rows(found) : <Empty>{t('No food found. Scan its barcode or create it.')}</Empty>
      ) : only ? (
        rows(stars)
      ) : (
        <>
          {part(t('Favourites'), stars)}
          {part(t('Recent'), recent.filter((f) => !f.favorite).slice(0, 8))}
          {part(t('All foods'), all.filter((f) => !shown.has(f.ref)).sort((a, b) => a.name.localeCompare(b.name)))}
        </>
      )}
    </Sheet>
  );
}

function CreateFood({ name: first, onDone, onClose }: { name: string; onDone: (f: FoodPick) => void; onClose: () => void }) {
  const { toast } = useStore();
  const [name, setName] = useState(first);
  const [grams, setGrams] = useState('100');
  const [typed, setTyped] = useState(EMPTY);
  const next = () => {
    const r = readFood(uid('f'), { name, grams, ...typed });
    if (!r.ok) return toast(r.error, true);
    onDone({ ref: r.food.id, name: r.food.name, brand: null, grams: r.food.grams, per100: r.food.per100, favorite: false, imageId: null, product: null });
  };
  return (
    <Sheet title={t('Create a food')} onClose={onClose}>
      <label className="field"><span>{t('Name')}</span><input className="input" maxLength={100} value={name} onChange={(e) => setName(e.target.value)} /></label>
      <span>{t('Values for 100 g')}</span>
      <FactsFields value={typed} onChange={setTyped} />
      <label className="field"><span>{t('Usual portion (g)')}</span><input className="input" inputMode="decimal" maxLength={6} value={grams} onChange={(e) => setGrams(e.target.value)} /></label>
      <button type="button" className="btn primary big" onClick={next}>{t('Continue')}</button>
    </Sheet>
  );
}

/** L'objectif du jour : tapé, ou calculé d'après le profil. */
export function TargetSheet({ onClose }: { onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const write = (x: DayTarget): Typed => ({ kcal: String(x.kcal), protein: String(x.protein), carbs: String(x.carbs), fat: String(x.fat) });
  const [typed, setTyped] = useState<Typed>(data.target ? write(data.target) : EMPTY);
  const today = todayISO();
  const p = data.profile;
  const weight = bodyStat(data.body, 'weight');
  const days = (trainingDays(data.plan, weekStartOf(today)) ?? []).length + (data.plan.weeklyRuns ?? 0);
  const idea = suggestTarget({ weightKg: weight?.value ?? null, heightCm: p?.heightCm, age: p?.birthDate ? ageOn(p.birthDate, today) : null, scale: p?.scale ?? null, aim: p?.aim, activeDays: days });
  const keep = async (x: DayTarget | null) => {
    await repo.saveTarget(x);
    await reload();
    onClose();
  };
  const save = () => {
    const r = readTarget(typed);
    if (!r.ok) return toast(r.error, true);
    void keep(r.target);
  };
  return (
    <Sheet title={t('Daily goal')} onClose={onClose} focusField={false}>
      {idea ? (
        <button type="button" className="opt" onClick={() => setTyped(write(idea))}><Icon name="target" size={20} /><span className="grow">{t('From my profile')}</span><b>{round(idea.kcal)} kcal</b></button>
      ) : (
        <div className="stack">
          <span>{t('To calculate it, the app needs:')}</span>
          <div className="chips">
            {!weight && <a className="chip outline tall" href={href('body')}>{t('Body weight')}</a>}
            {(!p?.heightCm || !p.birthDate) && <a className="chip outline tall" href={href('profile', 'edit')}>{t('Height and date of birth')}</a>}
          </div>
        </div>
      )}
      <FactsFields value={typed} onChange={setTyped} />
      <button type="button" className="btn primary big" onClick={save}>{t('Save')}</button>
      {data.target && <button type="button" className="btn big ghost" onClick={() => void keep(null)}>{t('Remove the goal')}</button>}
    </Sheet>
  );
}
