import { t, tn } from '../i18n';
import { useMemo } from 'react';
import { BALANCE_WEEKS, pushPull } from '../domain/balance';
import { muscleLabel } from '../domain/format';
import type { MuscleFrequency } from '../domain/insights';
import { ALL_MUSCLES } from '../domain/stats';
import type { Muscle } from '../domain/types';
import { BodyMap } from './Model3D';
import { useStore } from './store';
import { todayISO } from './lib/time';

/** Travaillé une fois, le muscle se voit déjà bien ; il fonce encore à la deuxième et à la troisième. */
const strength = (sessions: number): number => (sessions <= 0 ? 0 : Math.min(1, 0.7 + 0.15 * (sessions - 1)));

/** Les muscles de la semaine sur le corps, de face et de dos ; dessous, ceux qui étaient prévus et attendent encore. */
export function HomeMuscles({ worked, waiting }: { worked: readonly MuscleFrequency[]; waiting: readonly Muscle[] }) {
  if (worked.length + waiting.length === 0) return null;
  const times = new Map(worked.map((m) => [m.muscle, m.sessions]));
  const said = worked.map((m) => `${muscleLabel(m.muscle)}, ${tn(m.sessions, '{0} session', '{0} sessions')}`).join('. ');
  const list = (
    <div className="flush divided">
      {worked.map((m) => (
        <div key={m.muscle} className="freq">
          <span>{muscleLabel(m.muscle)}</span>
          <span className="pips" role="img" aria-label={tn(m.sessions, '{0} session', '{0} sessions')}>{Array.from({ length: Math.max(4, m.sessions) }, (_, i) => <i key={i} className={i < m.sessions ? 'on' : ''} />)}</span>
        </div>
      ))}
    </div>
  );
  return (
    <>
      <h2 className="section-title">{t('Muscles')}</h2>
      <section className="card muscles" aria-label={t('Muscles this week')}>
        <BodyMap work={ALL_MUSCLES.map((m) => strength(times.get(m) ?? 0))} label={said || t('Nothing worked yet this week')} fallback={list} />
        {waiting.length > 0 && <p><span className="muted">{t('Still to come')}</span> {waiting.map(muscleLabel).join(' · ')}</p>}
      </section>
    </>
  );
}

/** Séries de poussée face aux séries de tirage. */
export function HomeBalance() {
  const { data, history } = useStore();
  const b = useMemo(() => pushPull(history, data.exercises, todayISO()), [history, data.exercises]);
  if (!b) return null;
  const share = (b.push / (b.push + b.pull)) * 100;
  return (
    <>
      <h2 className="section-title"><span>{t('Push and pull')} <span className="muted small" style={{ fontWeight: 500 }}>{t('{0} weeks', BALANCE_WEEKS)}</span></span></h2>
      <section className="card balance" aria-label={t('Push and pull')}>
        <div className="row between"><span><b>{b.push}</b> {tn(b.push, 'push set', 'push sets')}</span><span><b>{b.pull}</b> {tn(b.pull, 'pull set', 'pull sets')}</span></div>
        <div className="balance-bar" aria-hidden="true"><i style={{ width: `${share}%` }} /><i style={{ width: `${100 - share}%` }} /></div>
      </section>
    </>
  );
}
