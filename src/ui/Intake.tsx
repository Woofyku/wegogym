import { t } from '../i18n';
import { SUPPLEMENTS, SUPPLEMENT_LABEL, intakeOf, toggleIntake, weekIntakes, type Supplement } from '../domain/intakes';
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

/** Aujourd'hui : un toucher par complément. */
export function TodayIntake() {
  const { data } = useStore();
  const toggle = useToggle();
  const today = todayISO();
  const now = intakeOf(data.intakes, today);
  return (
    <div className="grid2" role="group" aria-label={t('Supplements today')}>
      {SUPPLEMENTS.map((x) => <button key={x} type="button" className={`btn tag${now[x] ? ' on' : ''}`} aria-pressed={now[x]} onClick={() => void toggle(today, x)}>{now[x] && <Icon name="check" size={18} stroke={2.6} />}{t(SUPPLEMENT_LABEL[x])}</button>)}
    </div>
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
