import { t } from '../i18n';
import { useMemo } from 'react';
import { gradeAt, progressOf, rank, rankUps, stepOf, LAST_STEP, TIER_LABEL, type ExerciseGrade, type Rank, type RankUps } from '../domain/rank';
import { formatWeight } from '../domain/format';
import type { Session } from '../domain/types';
import { Icon } from './icons';
import { href } from './router';
import { useStore } from './store';

const ROMAN = ['', 'I', 'II', 'III'];

/** « Or II », « Licorne ». */
export function gradeName(step: number): string {
  const g = gradeAt(step);
  return g.division === null ? t(TIER_LABEL[g.tier]) : `${t(TIER_LABEL[g.tier])} ${ROMAN[g.division]}`;
}

/** Le grade dessiné comme un disque de fonte vu de face : la couleur du palier, un à trois crans pour la division, une corne pour la licorne. Toujours à côté du nom. */
export function RankPlate({ step, size = 40 }: { step: number | null; size?: number }) {
  const g = step === null ? null : gradeAt(step);
  const marks = g?.division ? 4 - g.division : 0;
  return (
    <svg className={`rank-plate ${g ? `t-${g.tier}` : 'none'}`} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle className="disc" cx="50" cy="50" r={g ? 48 : 46} />
      {g && <circle className="rim" cx="50" cy="50" r="38" />}
      {g?.tier === 'unicorn' ? (
        <g className="horn"><path d="M50 12L65 78H35Z" /><path className="twist" d="M44.5 37l9 5M41.5 50l14.5 8M38 65l20 11" /></g>
      ) : <circle className="hub" cx="50" cy="50" r="13" />}
      {Array.from({ length: marks }, (_, i) => <rect key={i} className="mark" x="45.5" y="69" width="9" height="13" rx="3" transform={`rotate(${(i - (marks - 1) / 2) * -30} 50 50)`} />)}
    </svg>
  );
}

/** Mon grade ; `rank` est null sans barème choisi ou sans pesée. */
export function useRank(): Rank | null {
  const { data, history } = useStore();
  const scale = data.profile?.scale ?? null;
  return useMemo(() => (scale ? rank({ sessions: history, exercises: data.exercises, body: data.body, scale }) : null), [history, data.exercises, data.body, scale]);
}

/** Le chemin jusqu'à la marche suivante. */
export function RankBar({ score }: { score: number }) {
  const step = stepOf(score);
  const next = step < LAST_STEP ? gradeName(step + 1) : null;
  const pct = Math.round(progressOf(score) * 100);
  return (
    <span className="rank-bar">
      <span className="bar" role="img" aria-label={next ? t('{0}% of the way to {1}', pct, next) : t('Highest grade')}><i style={{ width: `${pct}%` }} /></span>
      {next && <span className="muted small">{next}</span>}
    </span>
  );
}

/** Accueil : mon grade global. */
export function HomeRank() {
  const r = useRank();
  return (
    <>
      <h2 className="section-title">{t('My grade')}<a href={href('friends')}>{t('Friends')}</a></h2>
      {!r ? <a className="btn" href={href('rank')}><Icon name="trophy" size={18} /> {t('Find out my grade')}</a> : (
        <a className="card home-rank" href={href('rank')}>
          <RankPlate step={stepOf(r.score)} size={84} />
          <span className="meta"><b>{gradeName(stepOf(r.score))}</b><RankBar score={r.score} /></span>
        </a>
      )}
    </>
  );
}

/** « 4 kg jusqu'à Or I ». */
export const toNext = (e: ExerciseGrade): string => (e.toNext === null ? '' : t('{0} kg to {1}', formatWeight(e.toNext), gradeName(stepOf(e.score) + 1)));

/** Fiche d'un exo : son grade et ce qu'il manque pour le suivant. */
export function ExerciseRank({ exerciseId }: { exerciseId: string }) {
  const e = useRank()?.exercises.find((x) => x.exerciseId === exerciseId);
  if (!e) return null;
  return (
    <a className="card row rank-link" href={href('rank')} aria-label={t('Grade')}>
      <RankPlate step={stepOf(e.score)} size={44} />
      <span className="meta"><b>{gradeName(stepOf(e.score))}</b><br /><span className="muted small">{toNext(e)}</span></span>
      <Icon name="chevron" size={18} />
    </a>
  );
}

function useRankUps(session: Session): RankUps | null {
  const { data, history } = useStore();
  const scale = data.profile?.scale ?? null;
  return useMemo(() => (scale ? rankUps(session, { sessions: history, exercises: data.exercises, body: data.body, scale }) : null), [session, history, data.exercises, data.body, scale]);
}

/** Fin de séance : les grades gagnés. */
export function RankUpCard({ session }: { session: Session }) {
  const { data } = useStore();
  const ups = useRankUps(session);
  if (!ups) return null;
  const lines = [...(ups.overall ? [{ id: 'all', name: t('My grade'), ...ups.overall }] : []), ...ups.exercises.map((e) => ({ id: e.exerciseId, name: data.exercises.find((x) => x.id === e.exerciseId)?.name ?? '', from: e.from as number | null, to: e.to }))];
  return (
    <section className="card stack" aria-label={t('New grades')}>
      <span className="sep-title">{t('New grades')}</span>
      {lines.map((l) => (
        <div key={l.id} className="row">
          <RankPlate step={l.to} size={36} />
          <span className="meta">{l.name}<br /><b>{gradeName(l.to)}</b>{l.from !== null && <span className="muted small"> {t('(was')} {gradeName(l.from)})</span>}</span>
        </div>
      ))}
    </section>
  );
}
