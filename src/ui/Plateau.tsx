import { t, tn } from '../i18n';
import type { Plateau, PlateauTip } from '../domain/plateau';
import { Icon } from './icons';
import { href } from './router';

export function plateauTip(tip: PlateauTip, nameOf: (id: string) => string): string {
  switch (tip.kind) {
    case 'lighter':
      return t('One lighter week: {0} kg', tip.kg);
    case 'more_reps':
    case 'fewer_reps':
      return t('Try {0} to {1} reps, around {2} kg', ...tip.reps, tip.kg);
    case 'variant':
      return t('Swap it for {0} for a while', nameOf(tip.exerciseId));
    case 'extra_set':
      return t('Add one set next time');
  }
}

const since = (p: Plateau): string => tn(p.sessions, 'No progress for {0} workout', 'No progress for {0} workouts');

/** Une ligne de l'accueil. */
export function PlateauRow({ plateau, nameOf }: { plateau: Plateau; nameOf: (id: string) => string }) {
  return (
    <a className="list-row" href={href('exercises', plateau.exerciseId)}>
      <span className="meta"><span className="name">{nameOf(plateau.exerciseId)}</span><br /><span className="sub">{since(plateau)}</span><br /><span className="plateau-tip">{plateauTip(plateau.tip, nameOf)}</span></span>
      <Icon name="chevron" size={18} />
    </a>
  );
}

/** Sur la fiche de l'exo. */
export function PlateauCard({ plateau, nameOf }: { plateau: Plateau; nameOf: (id: string) => string }) {
  const { tip } = plateau;
  return (
    <section className="card stack" style={{ gap: 6 }} aria-label={t('Stuck')}>
      <h2 className="sep-title">{since(plateau)}</h2>
      {tip.kind === 'variant' ? <a className="link" href={href('exercises', tip.exerciseId)}>{plateauTip(tip, nameOf)}</a> : <span className="plateau-tip">{plateauTip(tip, nameOf)}</span>}
    </section>
  );
}
