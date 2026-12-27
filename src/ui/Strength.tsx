import { dec, t } from '../i18n';
import { useMemo } from 'react';
import { formatWeight } from '../domain/format';
import { roundHalf } from '../domain/live';
import { relativeStrengths, type RelativeStrength } from '../domain/relative-strength';
import { Icon } from './icons';
import { dayMonth, todayISO } from './lib/time';
import { href } from './router';
import { useStore } from './store';

const SHOWN = 8;

function useStrengths(): RelativeStrength[] {
  const { data, history } = useStore();
  const today = todayISO();
  return useMemo(() => relativeStrengths({ sessions: history, exercises: data.exercises, body: data.body, today }), [history, data.exercises, data.body, today]);
}

const was = (s: RelativeStrength): string => (s.before ? t('{0} × on {1}', dec(s.before.ratio.toFixed(2)), dayMonth(s.before.date)) : '');

/** Fiche d'un exo : « 1,12 × ton poids ». */
export function StrengthCard({ exerciseId }: { exerciseId: string }) {
  const s = useStrengths().find((x) => x.exerciseId === exerciseId);
  if (!s) return null;
  return (
    <section className="card row between" aria-label={t('Strength for your weight')}>
      <span><span className="eyebrow">{t('Strength for your weight')}</span><br /><span className="wt" style={{ fontSize: 26 }}>{dec(s.ratio.toFixed(2))}</span> <span className="muted small">{t('× your weight')}</span></span>
      {s.before && <span className="muted small">{was(s)}</span>}
    </section>
  );
}

/** Écran du poids : les exos les plus forts par rapport au corps, et leur évolution. */
export function StrengthList() {
  const { data } = useStore();
  const list = useStrengths().slice(0, SHOWN);
  if (list.length === 0) return null;
  return (
    <>
      <h2 className="section-title">{t('Strength for your weight')}</h2>
      <section className="card flush divided" aria-label={t('Strength for your weight')}>
        {list.map((s) => (
          <a key={s.exerciseId} className="list-row" href={href('exercises', s.exerciseId)}>
            <span className="meta"><span className="name">{data.exercises.find((e) => e.id === s.exerciseId)?.name}</span><br /><span className="sub">{[t('1RM {0} kg', formatWeight(roundHalf(s.oneRepMax))), was(s)].filter(Boolean).join(' · ')}</span></span>
            {s.before && s.ratio > s.before.ratio && <span className="delta up" role="img" aria-label={t('Up')}><Icon name="up" size={14} stroke={2.5} /></span>}
            <span style={{ whiteSpace: 'nowrap' }}><span className="wt" style={{ fontSize: 20 }}>{dec(s.ratio.toFixed(2))}</span> <span className="muted small">×</span></span>
          </a>
        ))}
      </section>
    </>
  );
}
