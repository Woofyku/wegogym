import { t } from '../i18n';
import { useMemo } from 'react';
import { isLightWeek, lightTarget, lightWeekAdvice, lightWeekAhead, setLightWeek } from '../domain/light-week';
import type { Plateau } from '../domain/plateau';
import { addDays } from '../domain/planning';
import { nowISO, todayISO, weekRange } from './lib/time';
import { useStore } from './store';

/** Accueil : semaine légère proposée, prévue ou en cours. */
export function LightWeekCard({ plateaus }: { plateaus: readonly Plateau[] }) {
  const { data, history, repo, reload, saveSettings, toast } = useStore();
  const today = todayISO();
  const ahead = lightWeekAhead(data.plan, today);
  const advice = useMemo(() => lightWeekAdvice({ plateaus, plan: data.plan, sessions: history, today, snoozedAt: data.settings.lightSnoozedAt }), [plateaus, data.plan, history, today, data.settings.lightSnoozedAt]);
  const range = (monday: string): string => weekRange(monday, addDays(monday, 6));
  const set = async (monday: string, on: boolean) => {
    await repo.savePlan(setLightWeek(data.plan, monday, on));
    if (!on) await saveSettings({ lightSnoozedAt: nowISO() });
    await reload();
    toast(on ? t('Light week planned') : t('Light week cancelled'));
  };
  if (ahead) {
    return (
      <section className="card row between" aria-label={t('Light week')}>
        <span><span className="eyebrow">{t('Light week')} · {range(ahead)}</span><br /><b>{t('Same weights, half the sets')}</b></span>
        <button type="button" className="link" onClick={() => void set(ahead, false)}>{t('Cancel')}</button>
      </section>
    );
  }
  if (!advice) return null;
  return (
    <section className="card stack" style={{ gap: 12 }} aria-label={t('Light week')}>
      <span><b>{t('{0} exercises are stuck at the same time: take a light week.', advice.stuck)}</b><br />{t('Same weights, half the sets')}<br /><span className="muted small">{range(advice.start)}</span></span>
      <div className="row">
        <button type="button" className="btn primary" onClick={() => void set(advice.start, true)}>{t('Plan it')}</button>
        <button type="button" className="btn" onClick={() => void saveSettings({ lightSnoozedAt: nowISO() })}>{t('Not now')}</button>
      </div>
    </section>
  );
}

/** Pendant la séance : combien de séries faire cette semaine. */
export function LightWeekNote({ exerciseId, date }: { exerciseId: string; date: string | null }) {
  const { data, history } = useStore();
  if (date === null || !isLightWeek(data.plan, date)) return null;
  const target = lightTarget(history, data.plan, exerciseId);
  return <div className="nudge" role="note">{target ? t(target.sets === 1 ? 'Light week: {0} set instead of {1}' : 'Light week: {0} sets instead of {1}', target.sets, target.usual) : t('Light week: half the sets')}</div>;
}
