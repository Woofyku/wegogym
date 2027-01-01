import { lang, t } from '../i18n';
import { useMemo, useState } from 'react';
import { allFoods, pickOf } from '../domain/foods';
import { SUPPLEMENTS, SUPPLEMENT_LABEL, intakeOf, toggleIntake, usualShake, weekIntakes, withShake, type Supplement } from '../domain/intakes';
import type { Portion } from '../domain/types';
import { FoodPicker, PortionSheet } from './Food';
import { Icon } from './icons';
import { useStore } from './store';
import { longDay, todayISO, weekdayInitials } from './lib/time';

function useToggle() {
  const { data, repo, reload } = useStore();
  return async (date: string, what: Supplement) => {
    await repo.saveIntake(toggleIntake(data.intakes, date, what));
    await reload();
  };
}

/** Ce que contient le shaker de ce jour-là : un aliment cherché, scanné ou créé, et sa dose. Les shakers suivants la reprennent. */
export function ShakeSheet({ date, onClose }: { date: string; onClose: () => void }) {
  const { data, repo, reload } = useStore();
  const now = intakeOf(data.intakes, date);
  const [swap, setSwap] = useState(!now.shake);
  const foods = useMemo(() => allFoods(data.foods, lang()), [data.foods]);
  const keep = async (shake: Portion | null) => {
    await repo.saveIntake(withShake(now, shake !== null, shake));
    onClose();
  };
  if (swap || !now.shake) return <FoodPicker query="whey" title={t('What is in your shake?')} submit={() => t('Save')} onAdd={keep} onClose={onClose} />;
  return <PortionSheet food={pickOf(now.shake, foods)} title={t('Whey shake')} submit={() => t('Save')} onSave={keep} onSwap={() => setSwap(true)} onDelete={() => void keep(null).then(reload)} onClose={onClose} />;
}

/** Aujourd'hui : un toucher par complément. */
export function TodayIntake() {
  const { data } = useStore();
  const toggle = useToggle();
  const [asking, setAsking] = useState(false);
  const today = todayISO();
  const now = intakeOf(data.intakes, today);
  const tap = async (x: Supplement) => {
    // le tout premier shaker : on demande ce qu'il contient, une seule fois
    const first = x === 'whey' && !now.whey && !usualShake(data.intakes);
    await toggle(today, x);
    if (first) setAsking(true);
  };
  return (
    <>
      <div className="grid2" role="group" aria-label={t('Supplements today')}>
        {SUPPLEMENTS.map((x) => <button key={x} type="button" className={`btn tag${now[x] ? ' on' : ''}`} aria-pressed={now[x]} onClick={() => void tap(x)}>{now[x] && <Icon name="check" size={18} stroke={2.6} />}{t(SUPPLEMENT_LABEL[x])}</button>)}
      </div>
      {asking && <ShakeSheet date={today} onClose={() => setAsking(false)} />}
    </>
  );
}

/** La semaine : on voit les oublis, et on corrige un jour passé en le touchant. */
export function WeekIntake({ start }: { start: string }) {
  const { data } = useStore();
  const toggle = useToggle();
  const today = todayISO();
  const days = weekIntakes(data.intakes, start);
  const initials = weekdayInitials();
  return (
    <section className="card stack" aria-label={t('Supplements')}>
      {SUPPLEMENTS.map((x) => (
        <div key={x} className="stack" style={{ gap: 6 }}>
          <span className="row between"><b>{t(SUPPLEMENT_LABEL[x])}</b><span className="muted small">{days.filter((d) => d[x]).length}/7</span></span>
          <div className="days small-days">
            {days.map((d, i) => <button key={d.date} type="button" aria-pressed={d[x]} aria-label={`${t(SUPPLEMENT_LABEL[x])}, ${longDay(d.date)}`} disabled={d.date > today} onClick={() => void toggle(d.date, x)}>{initials[i]}</button>)}
          </div>
        </div>
      ))}
    </section>
  );
}
