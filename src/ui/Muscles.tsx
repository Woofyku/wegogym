import { t, tn } from '../i18n';
import { useMemo } from 'react';
import { BALANCE_WEEKS, pushPull } from '../domain/balance';
import { muscleLabel } from '../domain/format';
import type { MuscleFrequency } from '../domain/insights';
import { ALL_MUSCLES, MUSCLE_GROUP_LABEL, MUSCLE_GROUPS, type MuscleGroup } from '../domain/stats';
import type { Muscle } from '../domain/types';
import { HomeLine } from './HomeBlocks';
import { Icon } from './icons';
import { BodyMap } from './Model3D';
import { href } from './router';
import { useStore } from './store';
import { todayISO } from './lib/time';

/** Travaillé une fois, le muscle se voit déjà bien ; il fonce encore à la deuxième et à la troisième. */
const strength = (sessions: number): number => (sessions <= 0 ? 0 : Math.min(1, 0.7 + 0.15 * (sessions - 1)));

/** Les muscles de la semaine sur le corps, de face et de dos. */
export function MusclesMap({ worked }: { worked: readonly MuscleFrequency[] }) {
  if (worked.length === 0) return null;
  const times = new Map(worked.map((m) => [m.muscle, m.sessions]));
  const said = worked.map((m) => `${muscleLabel(m.muscle)}, ${tn(m.sessions, '{0} session', '{0} sessions')}`).join('. ');
  return (
    <section className="muscles" aria-label={t('Muscles this week')}>
      <BodyMap work={ALL_MUSCLES.map((m) => strength(times.get(m) ?? 0))} label={said} fallback={<p className="muted">{said}</p>} />
    </section>
  );
}

const groupOf = (m: Muscle): MuscleGroup | undefined => (Object.keys(MUSCLE_GROUPS) as MuscleGroup[]).find((g) => (MUSCLE_GROUPS[g] as readonly Muscle[]).includes(m));

/** Accueil : ce qui reste à travailler cette semaine ; sans programme, ce qui a été fait. */
export function HomeMuscles({ worked, waiting, week }: { worked: readonly MuscleFrequency[]; waiting: readonly Muscle[]; week: string }) {
  const names = (list: readonly Muscle[]): string[] => [...new Set(list.flatMap((m) => groupOf(m) ?? []))].map((g) => t(`${MUSCLE_GROUP_LABEL[g]}|muscle`));
  const [left, done] = [names(waiting), names(worked.map((m) => m.muscle))];
  if (left.length + done.length === 0) return null;
  const list = left.length > 0 ? left : done;
  return <HomeLine icon="body" label={left.length > 0 ? t('Muscles to do') : t('Muscles')} to={href('week', week)} value={list.length > 3 ? `${list.slice(0, 2).join(', ')} +${list.length - 2}` : list.join(', ')} />;
}

/** Séries de poussée face aux séries de tirage. */
export function HomeBalance() {
  const { data, history } = useStore();
  const b = useMemo(() => pushPull(history, data.exercises, todayISO()), [history, data.exercises]);
  if (!b) return null;
  const share = (b.push / (b.push + b.pull)) * 100;
  return (
    <div className="line-row" role="group" aria-label={`${t('Push and pull')}, ${t('{0} weeks', BALANCE_WEEKS)}: ${b.push} ${tn(b.push, 'push set', 'push sets')}, ${b.pull} ${tn(b.pull, 'pull set', 'pull sets')}`}>
      <span className="line">
        <Icon name="swap" size={20} />
        <span className="grow">{t('Push and pull')}</span>
        <span className="balance-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /><i style={{ width: `${100 - share}%` }} /></span>
        <span className="value" aria-hidden="true">{b.push} / {b.pull}</span>
      </span>
    </div>
  );
}
