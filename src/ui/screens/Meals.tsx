import { dec, t } from '../../i18n';
import { useMemo, useState } from 'react';
import { newMeal, usualMeals, weekMeals, type UsualMeal } from '../../domain/meals';
import { addDays } from '../../domain/planning';
import { weekStartOf } from '../../domain/stats';
import type { Meal } from '../../domain/types';
import { BackButton, Empty } from '../components';
import { Icon } from '../icons';
import { MealSheet, MealTile, MealWeekRows, PhotoButtons, usePhotoPicker, type Shot } from '../Meal';
import { href } from '../router';
import { useStore } from '../store';
import { longDay, timeOf, todayISO, uid, weekRange } from '../lib/time';

/** Journal des repas, une semaine à la fois. */
export function Meals() {
  const { data, history, repo, reload, toast } = useStore();
  const thisWeek = weekStartOf(todayISO());
  const [start, setStart] = useState(thisWeek);
  const [sheet, setSheet] = useState<null | { meal: Meal | null; shot: Shot | null }>(null);
  const picker = usePhotoPicker((shot) => setSheet({ meal: null, shot }));
  const week = useMemo(() => weekMeals(data.meals, start), [data.meals, start]);
  const usual = useMemo(() => usualMeals(data.meals), [data.meals]);

  const again = async (u: UsualMeal) => {
    const r = newMeal(uid('meal'), { date: todayISO(), time: timeOf(new Date()), tags: u.tags, name: u.name, imageId: null });
    if (!r.ok) return toast(r.error, true);
    await repo.saveMeal(r.meal);
    await reload();
    setStart(thisWeek);
    toast(t('Meal saved'));
  };
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /><button type="button" className="btn sm" onClick={() => setSheet({ meal: null, shot: null })}><Icon name="plus" size={16} /> {t('Without a photo')}</button></div>
        <h1 className="page-title">{t('Meals')}</h1>
      </header>
      <PhotoButtons picker={picker} big />
      {usual.length > 0 && (
        <div className="chips scroll" role="group" aria-label={t('Usual meals')}>
          {usual.map((u) => <button key={u.name} type="button" className="chip outline" style={{ minHeight: 40 }} aria-label={t('Add {0} now', u.name)} onClick={() => void again(u)}><Icon name="plus" size={14} stroke={2.5} /> {u.name}</button>)}
        </div>
      )}
      <div className="row between">
        <button type="button" className="icon-btn" aria-label={t('Previous week')} onClick={() => setStart(addDays(start, -7))}><Icon name="back" /></button>
        <h2 style={{ fontSize: 19 }} aria-live="polite">{start === thisWeek ? t('This week') : weekRange(start, addDays(start, 6))}</h2>
        <button type="button" className="icon-btn" aria-label={t('Next week')} disabled={start >= thisWeek} onClick={() => setStart(addDays(start, 7))}><Icon name="chevron" /></button>
      </div>
      {week.total > 0 && <section className="card flush divided" aria-label={t('Week summary')}><MealWeekRows total={week.total} byTag={week.byTag} /></section>}
      {week.days.length === 0 && <Empty>{t('No meal this week.')}</Empty>}
      {week.days.map((d) => {
        const trained = history.filter((s) => s.date === d.date).map((s) => s.title);
        const kg = data.body.find((b) => b.date === d.date)?.weightKg;
        return (
          <section key={d.date} className="stack" aria-label={longDay(d.date)}>
            <h2 className="section-title" style={{ marginBottom: 0 }}>
              {longDay(d.date)}
              {(trained.length > 0 || kg != null) && (
                <span className="muted small day-facts">
                  {trained.length > 0 && <span><Icon name="dumbbell" size={15} /> {trained.join(', ')}</span>}
                  {kg != null && <span>{dec(kg)} {t('kg')}</span>}
                </span>
              )}
            </h2>
            <div className="grid2">{d.meals.map((m) => <MealTile key={m.id} meal={m} onOpen={() => setSheet({ meal: m, shot: null })} />)}</div>
          </section>
        );
      })}
      {sheet && <MealSheet meal={sheet.meal} shot={sheet.shot} onClose={() => setSheet(null)} onSaved={(m) => setStart(weekStartOf(m.date))} />}
    </div>
  );
}
