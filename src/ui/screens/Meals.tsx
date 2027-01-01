import { dec, lang, t } from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { allFoods, pickOf, recentFoods, type FoodPick } from '../../domain/foods';
import { intakeOf } from '../../domain/intakes';
import { mealFacts, newMeal, usualMeals, weekMeals, type UsualMeal } from '../../domain/meals';
import { addPortions, averageDay, dayFacts, isBlank, MEAL_SLOTS, mealFactsOf, NUTRIENTS, NUTRIENT_LABEL, portionFacts, SLOT_LABEL, slotOf, sumPortions, withPortions, type MealSlot } from '../../domain/nutrition';
import { addDays } from '../../domain/planning';
import { weekStartOf } from '../../domain/stats';
import { proteinLeft, topUps } from '../../domain/top-up';
import type { Meal } from '../../domain/types';
import { BackButton } from '../components';
import { FoodPhoto, FoodPicker, PortionSheet, round, TargetSheet } from '../Food';
import { Icon } from '../icons';
import { ShakeSheet, WeekIntake } from '../Intake';
import { MealFactRows, MealRow, MealSheet, MealWeekRows, usePhotoPicker, type Draft } from '../Meal';
import { Ring } from '../Ring';
import { href } from '../router';
import { useStore } from '../store';
import { dropShot, nextShot } from '../lib/shared';
import { dayOfMonth, longDay, timeOf, todayISO, uid, weekdayInitials } from '../lib/time';

/** Un repas fait seulement d'aliments : ses lignes se touchent une par une. */
const onlyFoods = (m: Meal): boolean => !!m.portions?.length && !m.name && !m.imageId && !m.detail && !m.product;

const STAPLES: ReadonlySet<string> = new Set(['greek-yogurt-0', 'tuna-canned', 'chicken-breast', 'cottage-cheese', 'egg', 'tofu']);

/** Les repas d'une journée : ce qui reste à manger, puis chaque moment. */
export function Meals() {
  const { data, history, repo, reload, toast } = useStore();
  const today = todayISO();
  const [day, setDay] = useState(today);
  const start = weekStartOf(day);
  /** Photo reçue par « Partager → WE GO GYM » : sa fiche s'ouvre toute seule, une photo après l'autre. */
  const sharedSheet = () => { const shot = nextShot(); return shot && { meal: null, draft: { shot } }; };
  const [sheet, setSheet] = useState<null | { meal: Meal | null; draft?: Draft }>(sharedSheet);
  useEffect(() => dropShot(), []);
  /** Change à chaque fiche fermée : la photo suivante repart de zéro. */
  const [turn, setTurn] = useState(0);
  const closeSheet = () => { setSheet(sharedSheet()); setTurn(turn + 1); dropShot(); };
  const [adding, setAdding] = useState<null | { slot: MealSlot; start: 'search' | 'scan' }>(null);
  const [editing, setEditing] = useState<null | { meal: Meal; at: number }>(null);
  const [filling, setFilling] = useState<FoodPick | null>(null);
  const [mixing, setMixing] = useState(false);
  const [goal, setGoal] = useState(false);
  const picker = usePhotoPicker((shot) => { setAdding(null); setSheet({ meal: null, draft: { shot } }); });
  const week = useMemo(() => weekMeals(data.meals, start), [data.meals, start]);
  const facts = useMemo(() => mealFacts(week.days.flatMap((d) => d.meals)), [week]);
  const usual = useMemo(() => usualMeals(data.meals), [data.meals]);
  const foods = useMemo(() => allFoods(data.foods, lang()), [data.foods]);
  const dates = Array.from({ length: 7 }, (_, i) => addDays(start, i));
  const average = averageDay(data.meals, dates, data.intakes);
  const eaten = week.days.find((d) => d.date === day)?.meals ?? [];
  const sum = useMemo(() => dayFacts(data.meals, day, data.intakes), [data.meals, day, data.intakes]);
  const shake = intakeOf(data.intakes, day);
  const now = day === today ? timeOf(new Date()) : null;
  const slotNow = now ? slotOf(now) : 'lunch';
  const initials = weekdayInitials();

  const again = async (u: UsualMeal) => {
    const r = newMeal(uid('meal'), { date: today, time: timeOf(new Date()), tags: u.tags, name: u.name, imageId: null, detail: u.detail, product: u.product, portions: u.portions });
    if (!r.ok) return toast(r.error, true);
    await repo.saveMeal(r.meal);
    await reload();
    setDay(today);
    toast(t('Meal saved'));
  };
  /** Une portion change de quantité, de moment, ou s'en va ; un repas vidé disparaît. */
  const replace = async (meal: Meal, portions: NonNullable<Meal['portions']>) => {
    const next = withPortions(meal, portions);
    if (isBlank(next)) await repo.deleteMeal(meal.id);
    else await repo.saveMeal(next);
  };
  const trained = history.filter((s) => s.date === day).map((s) => s.title);
  const kg = data.body.find((b) => b.date === day)?.weightKg;
  const { target } = data;
  const left = target ? Math.round(target.kcal) - Math.round(sum.kcal) : 0;

  // ce qu'on mange d'habitude d'abord ; au début, quelques aliments simples de la table
  const missing = day === today ? proteinLeft(sum, target) : null;
  const ideas = useMemo(() => {
    if (missing === null) return [];
    const recent = recentFoods(data.meals, foods);
    const seen = new Set(recent.map((f) => f.ref));
    const mine = topUps(sum, target, [...foods.filter((f) => f.favorite && !seen.has(f.ref)), ...recent]);
    return mine.length > 0 ? mine : topUps(sum, target, foods.filter((f) => STAPLES.has(f.ref)));
  }, [missing, sum, target, foods, data.meals]);

  return (
    <div className="screen">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /></div>
        <div className="row between" style={{ alignItems: 'baseline' }}>
          <h1 className="page-title">{t('Meals')}</h1>
          <span className="muted" aria-live="polite">{day === today ? t('Today') : longDay(day)}</span>
        </div>
      </header>

      <div className="day-strip" role="group" aria-label={t('Day')}>
        <button type="button" className="icon-btn plain" aria-label={t('Previous week')} onClick={() => setDay(addDays(day, -7))}><Icon name="back" size={18} /></button>
        {dates.map((d, i) => (
          <button key={d} type="button" aria-pressed={d === day} aria-label={longDay(d)} disabled={d > today} onClick={() => setDay(d)}>
            <span>{initials[i]}</span><b>{dayOfMonth(d)}</b><i className={data.meals.some((m) => m.date === d) ? 'on' : ''} aria-hidden="true" />
          </button>
        ))}
        <button type="button" className="icon-btn plain" aria-label={t('Next week')} disabled={addDays(start, 7) > today} onClick={() => setDay(addDays(day, 7) > today ? today : addDays(day, 7))}><Icon name="chevron" size={18} /></button>
      </div>

      <section className="card day-facts-card" aria-label={t('Calories')}>
        {target ? (
          <div className="day-ring">
            <div><b>{round(sum.kcal)}</b><span>{t('Eaten')}</span></div>
            <Ring size={136} part={sum.kcal / target.kcal} label={left >= 0 ? t('{0} kcal left of {1}', left, target.kcal) : t('{0} kcal over {1}', -left, target.kcal)}>
              <span>{left >= 0 ? t('Remaining') : t('Over')}</span><b>{dec(Math.abs(left))}</b><span>kcal</span>
            </Ring>
            <button type="button" aria-label={t('Edit the daily goal')} onClick={() => setGoal(true)}><b>{round(target.kcal)}</b><span>{t('Goal')}</span></button>
          </div>
        ) : (
          <div className="row between"><span className="big-number">{round(sum.kcal)}<small>kcal</small></span><button type="button" className="btn" onClick={() => setGoal(true)}>{t('Set a goal')}</button></div>
        )}
        <div className="macros">
          {NUTRIENTS.map((k) => (
            <div key={k}>
              <span className="bar" aria-hidden="true"><i style={{ width: `${target && target[k] > 0 ? Math.min(100, (sum[k] / target[k]) * 100) : 0}%` }} /></span>
              <b>{round(sum[k])}{target && `/${round(target[k])}`} g</b>
              <span>{t(NUTRIENT_LABEL[k])}</span>
            </div>
          ))}
        </div>
      </section>

      <div className="food-bar">
        <button type="button" className="food-search" onClick={() => setAdding({ slot: slotNow, start: 'search' })}><Icon name="search" size={18} />{t('What did you eat?')}</button>
        <button type="button" className="icon-btn" aria-label={t('Scan')} onClick={() => setAdding({ slot: slotNow, start: 'scan' })}><Icon name="barcode" /></button>
        <button type="button" className="icon-btn" aria-label={t('Take a photo')} disabled={picker.busy} onClick={picker.camera}><Icon name="camera" /></button>
      </div>
      {picker.inputs}
      {usual.length > 0 && (
        <div className="chips scroll" role="group" aria-label={t('Usual meals')}>
          {usual.map((u) => <button key={u.name} type="button" className="chip outline tall" aria-label={t('Add {0} now', u.name)} onClick={() => void again(u)}><Icon name="plus" size={14} stroke={2.5} /> {u.name}{u.portions.length > 0 && <span className="muted">{round(sumPortions(u.portions).kcal)}</span>}</button>)}
        </div>
      )}

      {ideas.length > 0 && (
        <section className="slot" aria-label={t('Protein left')}>
          <header><h2>{t('{0} g of protein left', missing!)}</h2></header>
          {ideas.map((x) => (
            <button key={x.food.ref} type="button" className="meal-row" aria-label={`${t('Add {0}', x.food.name)}, ${dec(x.grams)} g, ${t('{0} g of protein', x.protein)}`} onClick={() => setFilling({ ...x.food, grams: x.grams })}>
              <FoodPhoto id={x.food.imageId} />
              <span className="grow"><b>{x.food.name}</b><span className="muted small">{dec(x.grams)} g · {dec(x.kcal)} kcal</span></span>
              <span className="kcal">+{x.protein} g</span>
            </button>
          ))}
        </section>
      )}

      {MEAL_SLOTS.map((slot) => {
        const meals = eaten.filter((m) => slotOf(m.time) === slot);
        const kcal = meals.reduce((n, m) => n + (mealFactsOf(m)?.kcal ?? 0), 0);
        const name = t(SLOT_LABEL[slot]);
        return (
          <section key={slot} className="slot" aria-label={name}>
            <header><h2>{name}</h2>{kcal > 0 && <span className="muted">{round(kcal)} kcal</span>}<button type="button" className="icon-btn" aria-label={t('Add to {0}', name.toLowerCase())} onClick={() => setAdding({ slot, start: 'search' })}><Icon name="plus" size={20} /></button></header>
            {meals.map((m) => onlyFoods(m) ? (
              <div key={m.id}>
                {m.portions!.map((p, i) => {
                  const f = pickOf(p, foods);
                  return (
                    <button key={i} type="button" className="meal-row" aria-label={`${t('Edit {0}', p.name)}, ${dec(p.grams)} g${p.per100 ? `, ${round(portionFacts(p).kcal)} kcal` : ''}`} onClick={() => setEditing({ meal: m, at: i })}>
                      <FoodPhoto id={f.imageId} />
                      <span className="grow"><b>{f.name}</b><span className="muted small">{dec(p.grams)} g</span></span>
                      <span className="kcal">{p.per100 ? round(portionFacts(p).kcal) : '–'}</span>
                    </button>
                  );
                })}
                <button type="button" className="link" onClick={() => setSheet({ meal: m })}>{t('Save as a usual meal')}</button>
              </div>
            ) : <MealRow key={m.id} meal={m} onOpen={() => setSheet({ meal: m })} />)}
          </section>
        );
      })}

      {shake.whey && (
        <section className="slot" aria-label={t('Whey shake')}>
          <header><h2>{t('Whey shake')}</h2>{shake.shake?.per100 && <span className="muted">{round(portionFacts(shake.shake).kcal)} kcal</span>}</header>
          <button type="button" className="meal-row" onClick={() => setMixing(true)}>
            {shake.shake && <FoodPhoto id={pickOf(shake.shake, foods).imageId} />}
            <span className="grow"><b>{shake.shake ? pickOf(shake.shake, foods).name : t('What is in your shake?')}</b>{shake.shake && <span className="muted small">{dec(shake.shake.grams)} g</span>}</span>
            <span className="kcal">{shake.shake?.per100 ? round(portionFacts(shake.shake).kcal) : '–'}</span>
          </button>
        </section>
      )}

      <div className="grid2 meal-more">
        <button type="button" className="btn" disabled={picker.busy} onClick={picker.gallery}><Icon name="image" size={20} />{t('Gallery')}</button>
        <button type="button" className="btn" onClick={() => setSheet({ meal: null, draft: { shot: null, date: day } })}><Icon name="pencil" size={18} />{t('Without a photo')}</button>
      </div>
      {(trained.length > 0 || kg != null) && (
        <span className="muted small day-facts">
          {trained.length > 0 && <span><Icon name="dumbbell" size={15} /> {trained.join(', ')}</span>}
          {kg != null && <span>{dec(kg)} {t('kg')}</span>}
        </span>
      )}

      <h2 className="section-title">{start === weekStartOf(today) ? t('This week') : t('Week')}</h2>
      {(week.total > 0 || average) && (
        <section className="card flush divided" aria-label={t('Week summary')}>
          {average && <div className="row between fact"><span>{t('Calories per day')}</span><b>{round(average.kcal)} kcal</b></div>}
          {average && <div className="row between fact"><span>{t('Protein per day')}</span><b>{round(average.protein)} g</b></div>}
          {week.total > 0 && <MealWeekRows total={week.total} byTag={week.byTag} />}
          <MealFactRows facts={facts} />
        </section>
      )}
      <WeekIntake start={start} />

      {goal && <TargetSheet onClose={() => setGoal(false)} />}
      {adding && (
        <FoodPicker
          start={adding.start} slot={adding.slot} onLabel={picker.camera} onClose={() => setAdding(null)}
          submit={(s) => t('Add to {0}', t(SLOT_LABEL[s ?? adding.slot]).toLowerCase())}
          onAdd={async (p, s) => {
            await repo.saveMeal(addPortions(data.meals, { date: day, slot: s ?? adding.slot, portions: [p], now, id: uid('meal') }));
            setAdding(null);
          }}
        />
      )}
      {mixing && <ShakeSheet date={day} onClose={() => setMixing(false)} />}
      {filling && (
        <PortionSheet
          food={filling} slot={slotNow} submit={(s) => t('Add to {0}', t(SLOT_LABEL[s ?? slotNow]).toLowerCase())} onClose={() => setFilling(null)}
          onSave={async (p, s) => {
            await repo.saveMeal(addPortions(data.meals, { date: day, slot: s ?? slotNow, portions: [p], now, id: uid('meal') }));
            setFilling(null);
          }}
        />
      )}
      {editing && (
        <PortionSheet
          food={pickOf(editing.meal.portions![editing.at]!, foods)} slot={slotOf(editing.meal.time)} submit={() => t('Save')} onClose={() => setEditing(null)}
          onSave={async (p, s) => {
            const { meal, at } = editing;
            if (s === slotOf(meal.time)) await replace(meal, meal.portions!.map((x, i) => (i === at ? p : x)));
            else {
              await replace(meal, meal.portions!.filter((_, i) => i !== at));
              await repo.saveMeal(addPortions(data.meals, { date: day, slot: s!, portions: [p], now, id: uid('meal') }));
            }
            setEditing(null);
          }}
          onDelete={async () => { await replace(editing.meal, editing.meal.portions!.filter((_, i) => i !== editing.at)); await reload(); setEditing(null); }}
        />
      )}
      {sheet && <MealSheet key={turn} meal={sheet.meal} draft={sheet.draft} onClose={closeSheet} onSaved={(m) => setDay(m.date)} />}
    </div>
  );
}
