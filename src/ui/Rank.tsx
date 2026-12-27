import { t } from '../i18n';
import { useMemo } from 'react';
import { gradeAt, LAST_STEP, muscleOf, muscleRanks, muscleSteps, progressOf, rank, RANK_MUSCLE_LABEL, RANK_MUSCLES, rankUps, stepOf, TIER_LABEL, type ExerciseGrade, type Rank, type RankMuscle, type RankUps } from '../domain/rank';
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

export const muscleName = (m: RankMuscle): string => t(`${RANK_MUSCLE_LABEL[m]}|muscle`);

const badge = (muscle: RankMuscle, step: number, side: number): string => `${import.meta.env.BASE_URL}badges/${muscle}-${step}-${side}.webp`;

/** Le grade d'un muscle en image : le cheval de métal, dans la pose qui montre ce muscle ; la corne grandit à chaque palier, un disque s'ajoute sur la barre à chaque division (scripts/build-badges.mjs). Toujours à côté du nom. Sans grade, un rond vide. */
export function RankBadge({ muscle, step, size }: { muscle: RankMuscle; step: number | null; size: number }) {
  if (step === null) return <span className="rank-badge none" style={{ width: size, height: size }} aria-hidden="true" />;
  return <img className="rank-badge" src={badge(muscle, step, 512)} srcSet={`${badge(muscle, step, 176)} 176w, ${badge(muscle, step, 512)} 512w`} sizes={`${size}px`} width={size} height={size} alt="" draggable={false} onError={(e) => {
    // hors ligne, le grand format n'est là que s'il a déjà été vu ; le petit l'est toujours
    if (!e.currentTarget.srcset) return;
    e.currentTarget.srcset = '';
    e.currentTarget.src = badge(muscle, step, 176);
  }} />;
}

/** Les cinq badges d'un ami, en ligne. */
export function BadgeStrip({ steps, size }: { steps: readonly (number | null)[]; size: number }) {
  const by = muscleSteps(steps);
  return <span className="badge-strip" role="img" aria-label={gradesText(steps)}>{RANK_MUSCLES.map((m) => <RankBadge key={m} muscle={m} step={by[m]} size={size} />)}</span>;
}

/** « Dos Or II · Bras Argent I », du plus fort au moins fort. */
export function gradesText(steps: readonly (number | null)[]): string {
  const by = muscleSteps(steps);
  return RANK_MUSCLES.filter((m) => by[m] !== null).sort((a, b) => by[b]! - by[a]!).map((m) => `${muscleName(m)} ${gradeName(by[m]!)}`).join(' · ');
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

/** Mes cinq badges, un par muscle ; chacun ouvre sa page. */
export function MyBadges({ rank: r }: { rank: Rank }) {
  return (
    <div className="my-badges">
      {muscleRanks(r).map(({ muscle, best }) => (
        <a key={muscle} href={href('rank', muscle)}>
          <RankBadge muscle={muscle} step={best && stepOf(best.score)} size={64} />
          <b>{muscleName(muscle)}</b>
          <span>{best ? gradeName(stepOf(best.score)) : '–'}</span>
        </a>
      ))}
    </div>
  );
}

/** Accueil : un badge par muscle. */
export function HomeRank() {
  const r = useRank();
  return (
    <section aria-label={t('My grades')}>
      <h2 className="section-title">{t('My grades')}<a href={href('friends')}>{t('Friends')}</a></h2>
      {r ? <MyBadges rank={r} /> : <a className="btn" href={href('rank')}><Icon name="trophy" size={18} /> {t('Find out my grades')}</a>}
    </section>
  );
}

/** « 4 kg jusqu'à Or I ». */
export const toNext = (e: ExerciseGrade): string => (e.toNext === null ? '' : t('{0} kg to {1}', formatWeight(e.toNext), gradeName(stepOf(e.score) + 1)));

/** Fiche d'un exo : son grade et ce qu'il manque pour le suivant. */
export function ExerciseRank({ exerciseId }: { exerciseId: string }) {
  const e = useRank()?.exercises.find((x) => x.exerciseId === exerciseId);
  if (!e) return null;
  return (
    <a className="card row rank-link" href={href('rank', muscleOf(e.group))} aria-label={t('Grade')}>
      <RankBadge muscle={muscleOf(e.group)} step={stepOf(e.score)} size={56} />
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
  const was = (from: number | null) => from !== null && <span className="muted small"> {t('(was')} {gradeName(from)})</span>;
  return (
    <section className="card stack" aria-label={t('New grades')}>
      <h2 className="sep-title">{t('New grades')}</h2>
      {ups.muscles.map((m) => (
        <a key={m.muscle} className="row rank-link" href={href('rank', m.muscle)}>
          <RankBadge muscle={m.muscle} step={m.to} size={72} />
          <span className="meta">{muscleName(m.muscle)}<br /><b>{gradeName(m.to)}</b>{was(m.from)}</span>
        </a>
      ))}
      <div className="lines">
        {ups.exercises.map((e) => <div key={e.exerciseId} className="line"><span className="grow">{data.exercises.find((x) => x.id === e.exerciseId)?.name}</span><span><b>{gradeName(e.to)}</b>{was(e.from)}</span></div>)}
      </div>
    </section>
  );
}
