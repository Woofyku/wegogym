import { t, tn, type Key } from '../i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { MEAL_TAGS, MEAL_TAG_LABEL, mealImage, newMeal, weekMeals } from '../domain/meals';
import { weekStartOf } from '../domain/stats';
import type { Meal, MealTag } from '../domain/types';
import { ConfirmSheet, Segments, Sheet, useUserImage } from './components';
import { Icon } from './icons';
import { href } from './router';
import { useStore } from './store';
import { shrinkPhoto } from './lib/photo';
import { timeOf, toISODate, todayISO, uid } from './lib/time';

const DAY = 86_400_000;

export interface Shot {
  bytes: Uint8Array;
  /** Quand la photo a été prise, si elle vient de la galerie et date de moins d'une semaine. */
  at: Date;
}

/** Appareil photo et galerie. `inputs` est à poser dans l'écran, `camera` et `gallery` s'appellent au toucher d'un bouton. */
export function usePhotoPicker(onShot: (s: Shot) => void): { inputs: ReactNode; camera: () => void; gallery: () => void; busy: boolean } {
  const { toast } = useStore();
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const read = async (input: HTMLInputElement, old: boolean) => {
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      const bytes = await shrinkPhoto(file);
      const age = Date.now() - file.lastModified;
      onShot({ bytes, at: old && age > 0 && age < 7 * DAY ? new Date(file.lastModified) : new Date() });
    } catch {
      toast(t('This photo could not be read.'), true);
    } finally {
      input.value = '';
      setBusy(false);
    }
  };
  const inputs = (
    <>
      <input ref={cam} type="file" accept="image/*" capture="environment" hidden aria-label={t('Camera')} onChange={(e) => void read(e.currentTarget, false)} />
      <input ref={gal} type="file" accept="image/*" hidden aria-label={t('Gallery')} onChange={(e) => void read(e.currentTarget, true)} />
    </>
  );
  return { inputs, camera: () => cam.current?.click(), gallery: () => gal.current?.click(), busy };
}

export function PhotoButtons({ picker, big = false }: { picker: ReturnType<typeof usePhotoPicker>; big?: boolean }) {
  return (
    <div className="row">
      <button type="button" className={`btn${big ? ' primary big' : ''}`} style={{ flex: 1 }} disabled={picker.busy} onClick={picker.camera}><Icon name="camera" size={20} /> {picker.busy ? t('Reading…') : t('Take a photo')}</button>
      <button type="button" className={`btn${big ? ' big' : ''}`} style={{ width: 'auto' }} disabled={picker.busy} onClick={picker.gallery}><Icon name="image" size={20} /> {t('Gallery')}</button>
      {picker.inputs}
    </div>
  );
}

function useBytesUrl(bytes: Uint8Array | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!bytes) return setUrl(null);
    const made = URL.createObjectURL(new Blob([bytes.slice()]));
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [bytes]);
  return url;
}

export const tagNames = (tags: readonly MealTag[]): string => tags.map((x) => t(MEAL_TAG_LABEL[x])).join(' · ');

/** Une case du journal : la photo, l'heure et ce qu'il y a dedans. On touche pour modifier. */
export function MealTile({ meal, onOpen }: { meal: Meal; onOpen: () => void }) {
  const { data } = useStore();
  const url = useUserImage(mealImage(meal, data.meals));
  return (
    <button type="button" className="meal" aria-label={[t('Edit the {0} meal', meal.time), meal.name, tagNames(meal.tags)].filter(Boolean).join(', ')} onClick={onOpen}>
      {url ? <img src={url} alt="" decoding="async" /> : <span className="ph"><Icon name="meal" size={34} stroke={1.6} /></span>}
      <span className="cap"><b>{meal.time}</b>{meal.name && ` ${meal.name}`}</span>
      {meal.tags.length > 0 && <span className="muted small">{tagNames(meal.tags)}</span>}
    </button>
  );
}

/** Ajouter ou modifier un repas. `shot` : la photo qu'on vient de prendre. */
export function MealSheet({ meal, shot: first = null, onClose, onSaved }: { meal: Meal | null; shot?: Shot | null; onClose: () => void; onSaved?: (m: Meal) => void }) {
  const { repo, reload, toast } = useStore();
  const [id] = useState(() => meal?.id ?? uid('meal')); // toucher deux fois « Enregistrer » n'ajoute qu'un repas
  const [shot, setShot] = useState<Shot | null>(first);
  const [kept, setKept] = useState(meal?.imageId ?? null);
  const [tags, setTags] = useState<MealTag[]>(meal?.tags ?? []);
  const [name, setName] = useState(meal?.name ?? '');
  const [date, setDate] = useState(meal?.date ?? (first ? toISODate(first.at) : todayISO()));
  const [time, setTime] = useState(meal?.time ?? timeOf(first?.at ?? new Date()));
  const [ask, setAsk] = useState(false);
  const picker = usePhotoPicker((s) => {
    setShot(s);
    if (meal || first) return; // une autre photo du même repas ne change pas son heure
    setDate(toISODate(s.at));
    setTime(timeOf(s.at));
  });
  const old = useUserImage(shot ? null : kept);
  const fresh = useBytesUrl(shot?.bytes ?? null);
  const url = fresh ?? old;

  const save = async () => {
    // une photo pas encore enregistrée compte comme une photo : son identifiant est donné par la base
    const r = newMeal(id, { date, time, tags, name, imageId: shot ? 'new' : kept });
    if (!r.ok) return toast(r.error, true);
    try {
      const done = await repo.saveMeal(shot ? { ...r.meal, imageId: null } : r.meal, shot?.bytes);
      if (!done.ok) return toast(done.error, true);
    } catch {
      return toast(t('Could not save. The phone may be out of space.'), true);
    }
    await reload();
    onClose();
    onSaved?.(r.meal);
    toast(t('Meal saved'));
  };
  if (ask) return <ConfirmSheet title={t('Delete this meal?')} text={t('Its photo is deleted too.')} confirm={t('Delete')} onClose={() => setAsk(false)} onConfirm={async () => { await repo.deleteMeal(id); await reload(); onClose(); toast(t('Meal deleted')); }} />;
  return (
    <Sheet title={meal ? t('Edit meal') : t('New meal')} onClose={onClose} focusField={false}>
      {shot || kept ? (
        <div className="meal-photo">
          {url && <img src={url} alt={t('Photo of the meal')} />}
          <button type="button" className="icon-btn" aria-label={t('Remove the photo')} onClick={() => { setShot(null); setKept(null); }}><Icon name="trash" size={18} /></button>
        </div>
      ) : (
        <PhotoButtons picker={picker} />
      )}
      <div className="grid2" role="group" aria-label={t('What is in it')}>
        {MEAL_TAGS.map((x) => {
          const on = tags.includes(x);
          return <button key={x} type="button" className={`btn tag${on ? ' on' : ''}`} aria-pressed={on} onClick={() => setTags((l) => (on ? l.filter((y) => y !== x) : [...l, x]))}>{on && <Icon name="check" size={18} stroke={2.6} />}{t(MEAL_TAG_LABEL[x])}</button>;
        })}
      </div>
      <label className="field"><span>{t('Usual meal name (optional)')}</span><input className="input" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} /></label>
      <div className="row">
        <label className="field" style={{ flex: 1.3, minWidth: 0 }}><span>{t('Date')}</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field" style={{ flex: 1, minWidth: 0 }}><span>{t('Time')}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <button type="button" className="btn primary big" disabled={picker.busy} onClick={() => void save()}>{t('Save')}</button>
      {meal && <button type="button" className="btn big ghost danger" onClick={() => setAsk(true)}>{t('Delete this meal')}</button>}
    </Sheet>
  );
}

const WEEK_TAGS: readonly MealTag[] = ['protein', 'veg', 'carbs'];

/** Une ligne par case : un petit trait par repas de la semaine, plein si le repas en contient. */
export function MealWeekRows({ total, byTag, only = WEEK_TAGS }: { total: number; byTag: Record<MealTag, number>; only?: readonly MealTag[] }) {
  return only.map((x) => (
    <div key={x} className="meal-week">
      <span>{t(MEAL_TAG_LABEL[x] as Key)}</span>
      <Segments total={total} on={Math.min(byTag[x], total)} thick label={t('{0}: {1} of {2} meals this week', t(MEAL_TAG_LABEL[x]), Math.min(byTag[x], total), total)} />
      <b>{Math.min(byTag[x], total)}<small>/{total}</small></b>
    </div>
  ));
}

/** Sur l'accueil : les repas du jour, et l'appareil photo à un toucher. */
export function HomeMeals() {
  const { data } = useStore();
  const [shot, setShot] = useState<Shot | null>(null);
  const picker = usePhotoPicker(setShot);
  const today = todayISO();
  const n = data.meals.filter((m) => m.date === today).length;
  const week = weekMeals(data.meals, weekStartOf(today));
  return (
    <>
      <h2 className="section-title">{t('Meals')}<a href={href('meals')}>{t('Open the journal')}</a></h2>
      <section className="card flush divided" aria-label={t('Meals')}>
        <div className="freq">
          <span>{t('Today')}</span>
          <span className="row" style={{ gap: 12 }}>
            <span className="muted" style={{ fontWeight: 500 }}>{tn(n, '{0} meal', '{0} meals')}</span>
            <button type="button" className="icon-btn" style={{ color: 'var(--ac)', borderColor: 'var(--ac)' }} aria-label={t('Photograph a meal')} disabled={picker.busy} onClick={picker.camera}><Icon name="camera" size={20} /></button>
          </span>
        </div>
        {week.total > 0 && <MealWeekRows total={week.total} byTag={week.byTag} only={['protein']} />}
      </section>
      {picker.inputs}
      {shot && <MealSheet meal={null} shot={shot} onClose={() => setShot(null)} />}
    </>
  );
}
