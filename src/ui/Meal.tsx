import { dec, lang, t, tn, type Key } from '../i18n';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { analyzeMeal, type AiFailure } from '../data/claude';
import type { MealGuess } from '../domain/meal-ai';
import { dayFacts, mealFactsOf, readGrams } from '../domain/nutrition';
import { MEAL_NAME_MAX, MEAL_TAGS, MEAL_TAG_LABEL, aroundWorkout, mealImage, newMeal, usualMeals, weekMeals, type MealFacts } from '../domain/meals';
import { weekStartOf } from '../domain/stats';
import type { Meal, MealDetail, MealTag, Portion, Product } from '../domain/types';
import { ConfirmSheet, Segments, Sheet, useUserImage } from './components';
import { Icon } from './icons';
import { TodayIntake } from './Intake';
import { DetailEditor, NO_DETAIL, ProductCard } from './MealDetail';
import { FoodPicker, round } from './Food';
import { HomeLine } from './HomeBlocks';
import { href } from './router';
import { AI_FAILURE } from './lib/ai-text';
import { useStore } from './store';
import { readShot, type Shot } from './lib/shot';
import { timeOf, toISODate, todayISO, uid } from './lib/time';

/** Appareil photo et galerie. `inputs` est à poser dans l'écran, `camera` et `gallery` s'appellent au toucher d'un bouton. */
export function usePhotoPicker(onShot: (s: Shot) => void, side: 'environment' | 'user' = 'environment'): { inputs: ReactNode; camera: () => void; gallery: () => void; busy: boolean } {
  const { toast } = useStore();
  const cam = useRef<HTMLInputElement>(null);
  const gal = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const read = async (input: HTMLInputElement, old: boolean) => {
    const file = input.files?.[0];
    if (!file) return;
    setBusy(true);
    try {
      onShot(await readShot(file, old));
    } catch {
      toast(t('This photo could not be read.'), true);
    } finally {
      input.value = '';
      setBusy(false);
    }
  };
  const inputs = (
    <>
      <input ref={cam} type="file" accept="image/*" capture={side} hidden aria-label={t('Camera')} onChange={(e) => void read(e.currentTarget, false)} />
      <input ref={gal} type="file" accept="image/*" hidden aria-label={t('Gallery')} onChange={(e) => void read(e.currentTarget, true)} />
    </>
  );
  return { inputs, camera: () => cam.current?.click(), gallery: () => gal.current?.click(), busy };
}

export function PhotoButtons({ picker }: { picker: ReturnType<typeof usePhotoPicker> }) {
  return (
    <div className="row">
      <button type="button" className="btn" style={{ flex: 1 }} disabled={picker.busy} onClick={picker.camera}><Icon name="camera" size={20} /> {picker.busy ? t('Reading…') : t('Take a photo')}</button>
      <button type="button" className="btn" style={{ width: 'auto' }} disabled={picker.busy} onClick={picker.gallery}><Icon name="image" size={20} /> {t('Gallery')}</button>
      {picker.inputs}
    </div>
  );
}

export function useBytesUrl(bytes: Uint8Array | null): string | null {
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

/** Une ligne du journal : la photo, l'heure, ce qu'il y a dedans et ses calories. On touche pour modifier. */
export function MealRow({ meal, onOpen }: { meal: Meal; onOpen: () => void }) {
  const { data, history } = useStore();
  const url = useUserImage(mealImage(meal, data.meals));
  const foods = meal.detail?.foods.map((f) => f.name).join(', ') ?? '';
  const title = meal.name ?? meal.product?.name ?? foods;
  const when = aroundWorkout(meal, history);
  const inside = title !== foods && foods ? foods : tagNames(meal.tags);
  const kcal = mealFactsOf(meal)?.kcal;
  return (
    <button type="button" className="meal-row" aria-label={[t('Edit the {0} meal', meal.time), title, tagNames(meal.tags), kcal !== undefined && `${round(kcal)} kcal`].filter(Boolean).join(', ')} onClick={onOpen}>
      {url ? <img src={url} alt="" decoding="async" /> : <span className="ph"><Icon name="meal" size={24} stroke={1.6} /></span>}
      <span className="grow">
        <b>{title || meal.time}</b>
        <span className="muted small">{[title && meal.time, inside, when && (when === 'before' ? t('Before the workout') : t('After the workout'))].filter(Boolean).join(' · ')}</span>
      </span>
      {kcal !== undefined && <span className="kcal">{round(kcal)}</span>}
    </button>
  );
}

/** Point de départ d'un nouveau repas : une photo, un produit scanné, ou rien. */
export interface Draft {
  shot: Shot | null;
  /** Jour proposé, sans photo ; aujourd'hui par défaut. */
  date?: string;
  product?: Product | null;
  tags?: MealTag[];
}

/** Lance l'analyse de chaque nouvelle photo si elle est activée ; `run` la relance à la main. */
function useAnalysis(photo: Uint8Array | null, onGuess: (g: MealGuess) => void) {
  const { data } = useStore();
  const { key, on, model } = data.settings.ai;
  const [state, setState] = useState<'idle' | 'busy' | AiFailure>('idle');
  const [why, setWhy] = useState('');
  const stop = useRef<AbortController | null>(null);
  const run = async (bytes: Uint8Array) => {
    if (!key || !on) return;
    stop.current?.abort();
    const mine = new AbortController();
    stop.current = mine;
    setState('busy');
    const r = await analyzeMeal({ key, model, photo: bytes, lang: lang(), usual: usualMeals(data.meals, 20).map((u) => u.name), signal: mine.signal });
    if (mine.signal.aborted) return;
    setState(r.ok ? 'idle' : r.why);
    setWhy(r.ok ? '' : (r.detail ?? ''));
    if (r.ok) onGuess(r.value);
  };
  const latest = useRef(run);
  latest.current = run;
  useEffect(() => {
    if (photo) void latest.current(photo);
    return () => stop.current?.abort();
  }, [photo]);
  return { enabled: !!key && on, state, why, run };
}

/** Ajouter ou modifier un repas. */
export function MealSheet({ meal, draft, onClose, onSaved }: { meal: Meal | null; draft?: Draft; onClose: () => void; onSaved?: (m: Meal) => void }) {
  const { repo, reload, toast, data } = useStore();
  const first = draft?.shot ?? null;
  const [id] = useState(() => meal?.id ?? uid('meal')); // toucher deux fois « Enregistrer » n'ajoute qu'un repas
  const [shot, setShot] = useState<Shot | null>(first);
  const [kept, setKept] = useState(meal?.imageId ?? null);
  const [tags, setTags] = useState<MealTag[]>(meal?.tags ?? draft?.tags ?? []);
  const [detail, setDetail] = useState<MealDetail>(meal?.detail ?? NO_DETAIL);
  const product = meal?.product ?? draft?.product ?? null;
  const [portions, setPortions] = useState<Portion[]>(meal?.portions ?? []);
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState(meal?.name ?? '');
  const [idea, setIdea] = useState<string | null>(product && !meal?.name ? product.name.slice(0, MEAL_NAME_MAX).trim() : null);
  const [question, setQuestion] = useState<MealGuess['question']>(null);
  const [date, setDate] = useState(meal?.date ?? (first ? toISODate(first.at) : (draft?.date ?? todayISO())));
  const [time, setTime] = useState(meal?.time ?? timeOf(first?.at ?? new Date()));
  const [ask, setAsk] = useState(false);
  /** Ce que la personne a corrigé elle-même : l'analyse n'y touche plus. */
  const mine = useRef({ tags: false, detail: false, portions: !!meal?.portions?.length });
  const picker = usePhotoPicker((s) => {
    setShot(s);
    if (meal || first) return; // une autre photo du même repas ne change pas son heure
    setDate(toISODate(s.at));
    setTime(timeOf(s.at));
  });
  const old = useUserImage(shot ? null : kept);
  const fresh = useBytesUrl(shot?.bytes ?? null);
  const url = fresh ?? old;

  const analysis = useAnalysis(product ? null : (shot?.bytes ?? null), (g) => {
    if (!mine.current.tags) setTags(g.tags);
    if (!mine.current.detail) setDetail(g.detail ?? NO_DETAIL);
    if (!mine.current.portions) setPortions(g.portions);
    setQuestion(g.question);
    const usual = usualMeals(data.meals, 20).find((u) => u.name.toLowerCase() === g.name?.toLowerCase());
    if (usual) setName((n) => n || usual.name);
    else setIdea(g.name);
  });
  const again = async () => {
    const bytes = shot?.bytes ?? (kept ? (await repo.getImage(kept))?.data : null);
    if (bytes) await analysis.run(bytes);
  };
  const analysable = analysis.enabled && !product && !!(shot || kept);

  const save = async () => {
    // une photo pas encore enregistrée compte comme une photo : son identifiant est donné par la base
    const r = newMeal(id, { date, time, tags, name, imageId: shot ? 'new' : kept, detail, product, portions });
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
  const change = (list: Portion[]) => { mine.current.portions = true; setPortions(list); };
  if (adding) return <FoodPicker submit={() => t('Add to this meal')} onAdd={async (p) => { change([...portions, p]); setAdding(false); }} onClose={() => setAdding(false)} />;
  if (ask) return <ConfirmSheet title={t('Delete this meal?')} text={t('Its photo is deleted too.')} confirm={t('Delete')} onClose={() => setAsk(false)} onConfirm={async () => { await repo.deleteMeal(id); await reload(); onClose(); toast(t('Meal deleted')); }} />;
  return (
    <Sheet title={meal ? t('Edit meal') : t('New meal')} onClose={onClose} focusField={false}>
      {shot || kept ? (
        <div className="meal-photo">
          {url && <img src={url} alt={t('Photo of the meal')} />}
          {analysis.state === 'busy' && <span className="reading" role="status">{t('Reading the photo…')}</span>}
          <button type="button" className="icon-btn" aria-label={t('Remove the photo')} onClick={() => { setShot(null); setKept(null); }}><Icon name="trash" size={18} /></button>
        </div>
      ) : (
        <PhotoButtons picker={picker} />
      )}
      {product && <ProductCard product={product} />}
      {analysable && analysis.state !== 'busy' && (analysis.state !== 'idle' || (!shot && !detail.foods.length)) && (
        <div className="row between">
          <span className="small" role="status">{analysis.state !== 'idle' && t(AI_FAILURE[analysis.state])}{analysis.why && <span className="muted"> {analysis.why}</span>}</span>
          <button type="button" className="btn sm" onClick={() => void again()}><Icon name="again" size={16} /> {analysis.state === 'idle' ? t('Analyse the photo') : t('Try again')}</button>
        </div>
      )}
      {question && (
        <div className="card stack" style={{ gap: 10 }} role="group" aria-label={question.text}>
          <b>{question.text}</b>
          <div className="chips">
            {question.answers.map((a) => <button key={a.label} type="button" className="chip outline tall" onClick={() => { if (a.adds) { const { portion, ...f } = a.adds; setDetail((d) => ({ ...d, foods: [...d.foods, f] })); if (portion) setPortions((l) => [...l, portion]); } setQuestion(null); }}>{a.label}</button>)}
          </div>
        </div>
      )}
      <div className="grid2" role="group" aria-label={t('What is in it')}>
        {MEAL_TAGS.map((x) => {
          const on = tags.includes(x);
          return <button key={x} type="button" className={`btn tag${on ? ' on' : ''}`} aria-pressed={on} onClick={() => { mine.current.tags = true; setTags((l) => (on ? l.filter((y) => y !== x) : [...l, x])); }}>{on && <Icon name="check" size={18} stroke={2.6} />}{t(MEAL_TAG_LABEL[x])}</button>;
        })}
      </div>
      <PortionRows list={portions} onChange={(list) => {
        // un aliment retiré l'est aussi du détail
        const gone = portions.filter((p) => !list.some((x) => x.name === p.name)).map((p) => p.name);
        if (gone.length > 0) setDetail((d) => ({ ...d, foods: d.foods.filter((f) => !gone.includes(f.name)) }));
        change(list);
      }} onAdd={() => setAdding(true)} />
      <DetailEditor value={detail} onChange={(d) => { mine.current.detail = true; setDetail(d); }} />
      <label className="field"><span>{t('Usual meal name (optional)')}</span><input className="input" value={name} maxLength={MEAL_NAME_MAX} onChange={(e) => setName(e.target.value)} /></label>
      {idea && !name && <div className="chips"><button type="button" className="chip outline tall" aria-label={t('Use the name {0}', idea)} onClick={() => setName(idea)}><Icon name="plus" size={14} stroke={2.5} /> {idea}</button></div>}
      <div className="row">
        <label className="field" style={{ flex: 1.3, minWidth: 0 }}><span>{t('Date')}</span><input className="input" type="date" value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} /></label>
        <label className="field" style={{ flex: 1, minWidth: 0 }}><span>{t('Time')}</span><input className="input" type="time" value={time} onChange={(e) => setTime(e.target.value)} /></label>
      </div>
      <button type="button" className="btn primary big" disabled={picker.busy} onClick={() => void save()}>{t('Save')}</button>
      {meal && <button type="button" className="btn big ghost danger" onClick={() => setAsk(true)}>{t('Delete this meal')}</button>}
    </Sheet>
  );
}

/** Les aliments pesés d'un repas : la quantité se corrige sur place. */
function PortionRows({ list, onChange, onAdd }: { list: readonly Portion[]; onChange: (l: Portion[]) => void; onAdd: () => void }) {
  const total = mealFactsOf({ portions: [...list] });
  return (
    <section className="stack" style={{ gap: 0 }} aria-label={t('Calories')}>
      {list.map((p, i) => (
        <div key={i} className="portion-row">
          <span className="grow">{p.name}</span>
          <PortionGrams p={p} onGrams={(grams) => onChange(list.map((x, j) => (j === i ? { ...x, grams } : x)))} />
          <span className="kcal">{p.per100 ? round((p.per100.kcal * p.grams) / 100) : '–'}</span>
          <button type="button" className="icon-btn plain" aria-label={t('Remove {0}', `${p.name}, ${dec(p.grams)} g`)} onClick={() => onChange(list.filter((_, j) => j !== i))}><Icon name="close" size={16} /></button>
        </div>
      ))}
      <div className="portion-row">
        <button type="button" className="link grow" onClick={onAdd}>{t('Add a food')}</button>
        {total && <b>{round(total.kcal)} kcal</b>}
      </div>
    </section>
  );
}

function PortionGrams({ p, onGrams }: { p: Portion; onGrams: (g: number) => void }) {
  const [text, setText] = useState(dec(p.grams));
  return <label className="grams-inline"><input inputMode="decimal" autoComplete="off" maxLength={6} aria-label={t('{0}, grams', p.name)} value={text} onFocus={(e) => e.currentTarget.select()} onChange={(e) => { setText(e.target.value); const g = readGrams(e.target.value); if (g !== null) onGrams(g); }} /> g</label>;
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

/** Accueil : les repas du jour, leurs photos, et l'appareil photo à un toucher. */
export function HomeMeals() {
  const { data } = useStore();
  const [shot, setShot] = useState<Shot | null>(null);
  const picker = usePhotoPicker(setShot);
  const day = dayFacts(data.meals, todayISO(), data.intakes);
  const eaten = data.meals.filter((m) => m.date === todayISO()).sort((a, b) => a.time.localeCompare(b.time) || a.id.localeCompare(b.id));
  return (
    <section aria-label={t('Meals')}>
      <HomeLine icon="meal" label={t('Meals')} to={href('meals')} value={day.kcal > 0 ? (data.target ? `${round(day.kcal)} / ${round(data.target.kcal)} kcal` : `${round(day.kcal)} kcal`) : eaten.length > 0 ? tn(eaten.length, '{0} meal', '{0} meals') : ''} action={{ icon: 'camera', label: t('Photograph a meal'), disabled: picker.busy, go: picker.camera }}>
        {eaten.some((m) => m.imageId) && <span className="line-shots">{eaten.filter((m) => m.imageId).slice(-3).map((m) => <LineShot key={m.id} id={m.imageId!} />)}</span>}
      </HomeLine>
      <TodayIntake />
      {picker.inputs}
      {shot && <MealSheet meal={null} draft={{ shot }} onClose={() => setShot(null)} />}
    </section>
  );
}

function LineShot({ id }: { id: string }) {
  const url = useUserImage(id);
  return url ? <img src={url} alt="" /> : null;
}

const FACTS = { fish: 'Fish', produce: 'Different fruits and vegetables', fried: 'Fried food', processed: 'Processed food' } as const satisfies Record<keyof MealFacts, string>;

/** Ce que disent les détails de la semaine ; les zéros ne sont pas affichés. */
export function MealFactRows({ facts }: { facts: MealFacts }) {
  return (Object.keys(FACTS) as (keyof MealFacts)[]).filter((k) => facts[k] > 0).map((k) => <div key={k} className="row between fact"><span>{t(FACTS[k])}</span><b>{facts[k]}</b></div>);
}
