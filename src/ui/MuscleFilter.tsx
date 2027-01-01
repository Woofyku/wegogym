import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { searchExercises } from '../domain/exercise-search';
import { muscleLabel } from '../domain/format';
import { Icon } from './icons';
import { compareSessions, MUSCLE_GROUP_LABEL, MUSCLE_GROUPS, type MuscleGroup } from '../domain/stats';
import type { Exercise, Muscle } from '../domain/types';
import { useKept } from './router';
import { useStore } from './store';

const GROUPS = Object.keys(MUSCLE_GROUPS) as MuscleGroup[];
const groupOf = (m: Muscle | null | undefined): MuscleGroup | null => (m ? (GROUPS.find((g) => (MUSCLE_GROUPS[g] as readonly Muscle[]).includes(m)) ?? null) : null);

/** Chercher un exo : par nom, par groupe, puis par muscle. `near` : on part du groupe de ce muscle, jusqu'à ce qu'on tape un nom. `keep` : la recherche est retrouvée en revenant sur la page. */
export function useExerciseSearch(all: readonly Exercise[], near?: Muscle | null, keep?: string) {
  const { local } = useStore();
  const [q, setText] = useKept(keep && `${keep}-q`, '');
  const [group, setGroup] = useKept<MuscleGroup | null>(keep && `${keep}-group`, () => groupOf(near));
  const [muscle, setMuscle] = useKept<Muscle | null>(keep && `${keep}-muscle`, null);
  const [starred, setStarred] = useKept(keep && `${keep}-star`, false);
  const [chosen, setChosen] = useState(false);
  const stars = useMemo(() => all.filter((e) => e.favorite).length, [all]);
  const only = starred && stars > 0;
  // les exos déjà faits d'abord, du plus récent au plus ancien ; les autres gardent l'ordre des noms
  const recent = useMemo(() => {
    const at = new Map<string, number>();
    [...local.sessions].sort(compareSessions).forEach((s, i) => s.exercises.forEach((e) => at.set(e.exerciseId, i + 1)));
    return at;
  }, [local]);
  const list = useMemo(() => {
    const kept = all.filter((e) => (!only || e.favorite) && (muscle ? e.muscle === muscle : !group || groupOf(e.muscle) === group));
    return q.trim() ? searchExercises(kept, q) : kept.sort((a, b) => (recent.get(b.id) ?? 0) - (recent.get(a.id) ?? 0));
  }, [all, q, group, muscle, only, recent]);
  const setQ = (text: string): void => {
    setText(text);
    if (!chosen && text.trim()) setGroup(null); // le nom tapé peut être celui d'un autre muscle
  };
  const pickGroup = (g: MuscleGroup | null): void => { setChosen(true); setGroup(g); setMuscle(null); };
  const pickMuscle = (m: Muscle | null): void => { setChosen(true); setMuscle(m); };
  const pickStars = (): void => { setChosen(true); if (!only && !keep) setGroup(null); setStarred(!only); };
  return { q, setQ, list, filter: { all, group, muscle, stars, only, pickGroup, pickMuscle, pickStars } };
}

/** Les dessins, dans l'ordre de la planche `body-parts.webp` (scripts/build-body-parts.py). */
const PARTS = ['all', 'back', 'chest', 'shoulders', 'arms', 'legs', 'core', 'lats', 'upper_back', 'traps', 'lower_back', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves'] as const satisfies readonly ('all' | MuscleGroup | Muscle)[];
type Part = (typeof PARTS)[number] | Muscle;

/** Le corps à plat, le muscle à la couleur de l'appli. */
function BodyPart({ part }: { part: Part }) {
  const i = (PARTS as readonly string[]).indexOf(part);
  const at = `${(i % 6) * 20}% ${Math.floor(i / 6) * (100 / 3)}%`;
  return <span className="body-part" aria-hidden="true" style={{ backgroundPosition: at }}><i style={{ maskPosition: at, WebkitMaskPosition: at }} /></span>;
}

/** Les groupes, et sous celui qu'on choisit, ses muscles. */
export function MuscleFilter({ all, group, muscle, stars, only, pickGroup, pickMuscle, pickStars, pictures = false }: ReturnType<typeof useExerciseSearch>['filter'] & { /** Des silhouettes au lieu des noms. */ pictures?: boolean }) {
  const inside: readonly Muscle[] = group ? MUSCLE_GROUPS[group].filter((m) => all.some((e) => e.muscle === m)) : [];
  const star = stars > 0 && <button type="button" className={`chip ${only ? 'on' : 'outline'}`} aria-pressed={only} onClick={pickStars}><Icon name={only ? 'starred' : 'star'} size={16} /> {t('Favourites')} · {stars}</button>;
  if (pictures) {
    const tile = (key: Part, name: string, on: boolean, pick: () => void) => (
      <button key={key} type="button" className="body-tile" aria-label={name} aria-pressed={on} onClick={pick}><BodyPart part={key} /></button>
    );
    return (
      <>
        <div className="body-tiles" role="group" aria-label={t('Filter by muscle')}>
          {tile('all', t('All'), group === null, () => pickGroup(null))}
          {GROUPS.map((g) => tile(g, t(`${MUSCLE_GROUP_LABEL[g]}|muscle`), group === g, () => pickGroup(group === g ? null : g)))}
        </div>
        {inside.length > 1 && (
          <div className="body-tiles small" role="group" aria-label={t(`${MUSCLE_GROUP_LABEL[group!]}|muscle`)}>
            {inside.map((m) => tile(m, muscleLabel(m), muscle === m, () => pickMuscle(muscle === m ? null : m)))}
          </div>
        )}
        {star && <div className="chips">{star}</div>}
      </>
    );
  }
  return (
    <>
      <div className="chips scroll" role="group" aria-label={t('Filter by muscle')}>
        <button type="button" className={`chip${group === null ? ' on' : ''}`} aria-pressed={group === null} onClick={() => pickGroup(null)}>{t('All')}</button>
        {star}
        {GROUPS.map((g) => <button key={g} type="button" className={`chip${group === g ? ' on' : ''}`} aria-pressed={group === g} onClick={() => pickGroup(group === g ? null : g)}>{t(`${MUSCLE_GROUP_LABEL[g]}|muscle`)}</button>)}
      </div>
      {inside.length > 1 && (
        <div className="tabs scroll" role="group" aria-label={t(`${MUSCLE_GROUP_LABEL[group!]}|muscle`)}>
          {inside.map((m) => <button key={m} type="button" aria-pressed={muscle === m} onClick={() => pickMuscle(muscle === m ? null : m)}>{muscleLabel(m)}</button>)}
        </div>
      )}
    </>
  );
}
