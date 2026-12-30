import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { searchExercises } from '../domain/exercise-search';
import { muscleLabel } from '../domain/format';
import { compareSessions, MUSCLE_GROUP_LABEL, MUSCLE_GROUPS, type MuscleGroup } from '../domain/stats';
import type { Exercise, Muscle } from '../domain/types';
import { useStore } from './store';

const GROUPS = Object.keys(MUSCLE_GROUPS) as MuscleGroup[];
const groupOf = (m: Muscle | null | undefined): MuscleGroup | null => (m ? (GROUPS.find((g) => (MUSCLE_GROUPS[g] as readonly Muscle[]).includes(m)) ?? null) : null);

/** Chercher un exo : par nom, par groupe, puis par muscle. `near` : on part du groupe de ce muscle, jusqu'à ce qu'on tape un nom. */
export function useExerciseSearch(all: readonly Exercise[], near?: Muscle | null) {
  const { local } = useStore();
  const [q, setText] = useState('');
  const [group, setGroup] = useState<MuscleGroup | null>(() => groupOf(near));
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [chosen, setChosen] = useState(false);
  // les exos déjà faits d'abord, du plus récent au plus ancien ; les autres gardent l'ordre des noms
  const recent = useMemo(() => {
    const at = new Map<string, number>();
    [...local.sessions].sort(compareSessions).forEach((s, i) => s.exercises.forEach((e) => at.set(e.exerciseId, i + 1)));
    return at;
  }, [local]);
  const list = useMemo(() => {
    const kept = all.filter((e) => (muscle ? e.muscle === muscle : !group || groupOf(e.muscle) === group));
    return q.trim() ? searchExercises(kept, q) : kept.sort((a, b) => (recent.get(b.id) ?? 0) - (recent.get(a.id) ?? 0));
  }, [all, q, group, muscle, recent]);
  const setQ = (text: string): void => {
    setText(text);
    if (!chosen && text.trim()) setGroup(null); // le nom tapé peut être celui d'un autre muscle
  };
  const pickGroup = (g: MuscleGroup | null): void => { setChosen(true); setGroup(g); setMuscle(null); };
  const pickMuscle = (m: Muscle | null): void => { setChosen(true); setMuscle(m); };
  return { q, setQ, list, recent, filter: { all, group, muscle, pickGroup, pickMuscle } };
}

/** Les groupes, et sous celui qu'on choisit, ses muscles. */
export function MuscleFilter({ all, group, muscle, pickGroup, pickMuscle }: ReturnType<typeof useExerciseSearch>['filter']) {
  const inside: readonly Muscle[] = group ? MUSCLE_GROUPS[group].filter((m) => all.some((e) => e.muscle === m)) : [];
  return (
    <>
      <div className="chips scroll" role="group" aria-label={t('Filter by muscle')}>
        <button type="button" className={`chip${group === null ? ' on' : ''}`} aria-pressed={group === null} onClick={() => pickGroup(null)}>{t('All')}</button>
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
