import { dec, t } from '../../i18n';
import { useEffect, useMemo, useState } from 'react';
import { mealFacts, newMeal, usualMeals, weekMeals, type UsualMeal } from '../../domain/meals';
import { addDays } from '../../domain/planning';
import { weekStartOf } from '../../domain/stats';
import type { Meal } from '../../domain/types';
import { BackButton, Empty } from '../components';
import { Icon } from '../icons';
import { WeekIntake } from '../Intake';
import { MealFactRows, MealSheet, MealTile, MealWeekRows, usePhotoPicker, type Draft } from '../Meal';
import { ScanSheet } from '../Scanner';
import { href } from '../router';
import { useStore } from '../store';
import { dropShot, nextShot } from '../lib/shared';
import { longDay, timeOf, todayISO, uid, weekRange } from '../lib/time';

/** Journal des repas, une semaine à la fois. */
export function Meals() {
  const { data, history, repo, reload, toast } = useStore();
  const thisWeek = weekStartOf(todayISO());
  const [start, setStart] = useState(thisWeek);
  /** Photo reçue par « Partager → WE GO GYM » : sa fiche s'ouvre toute seule, une photo après l'autre. */
  const sharedSheet = () => { const shot = nextShot(); return shot && { meal: null, draft: { shot } }; };
  const [sheet, setSheet] = useState<null | { meal: Meal | null; draft?: Draft }>(sharedSheet);
  useEffect(() => dropShot(), []);
  /** Change à chaque fiche fermée : la photo suivante repart de zéro. */
  const [turn, setTurn] = useState(0);
  const closeSheet = () => { setSheet(sharedSheet()); setTurn(turn + 1); dropShot(); };
  const [scan, setScan] = useState(false);
  const picker = usePhotoPicker((shot) => { setScan(false); setSheet({ meal: null, draft: { shot } }); });
  const week = useMemo(() => weekMeals(data.meals, start), [data.meals, start]);
  const facts = useMemo(() => mealFacts(week.days.flatMap((d) => d.meals)), [week]);
  const usual = useMemo(() => usualMeals(data.meals), [data.meals]);

  const again = async (u: UsualMeal) => {
    const r = newMeal(uid('meal'), { date: todayISO(), time: timeOf(new Date()), tags: u.tags, name: u.name, imageId: null, detail: u.detail, product: u.product });
    if (!r.ok) return toast(r.error, true);
    await repo.saveMeal(r.meal);
    await reload();
    setStart(thisWeek);
    toast(t('Meal saved'));
  };
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /></div>
        <h1 className="page-title">{t('Meals')}</h1>
      </header>
      <button type="button" className="btn primary big" disabled={picker.busy} onClick={picker.camera}><Icon name="camera" size={20} /> {picker.busy ? t('Reading…') : t('Take a photo')}</button>
      <div className="add3">
        <button type="button" className="btn" disabled={picker.busy} onClick={picker.gallery}><Icon name="image" size={20} />{t('Gallery')}</button>
        <button type="button" className="btn" onClick={() => setScan(true)}><Icon name="barcode" size={20} />{t('Scan')}</button>
        <button type="button" className="btn" onClick={() => setSheet({ meal: null })}><Icon name="pencil" size={18} />{t('Without a photo')}</button>
      </div>
      {picker.inputs}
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
      {week.total > 0 && <section className="card flush divided" aria-label={t('Week summary')}><MealWeekRows total={week.total} byTag={week.byTag} /><MealFactRows facts={facts} /></section>}
      <WeekIntake start={start} />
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
            <div className="grid2">{d.meals.map((m) => <MealTile key={m.id} meal={m} onOpen={() => setSheet({ meal: m })} />)}</div>
          </section>
        );
      })}
      {scan && <ScanSheet onClose={() => setScan(false)} onLabel={picker.camera} onFound={(f) => { setScan(false); setSheet({ meal: null, draft: { shot: f.photo && { bytes: f.photo, at: new Date() }, product: f.product, tags: f.tags } }); }} />}
      {sheet && <MealSheet key={turn} meal={sheet.meal} draft={sheet.draft} onClose={closeSheet} onSaved={(m) => setStart(weekStartOf(m.date))} />}
    </div>
  );
}
