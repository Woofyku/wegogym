import { t } from '../i18n';
import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { equipmentLabel, muscleLabel } from '../domain/format';
import type { Exercise, Muscle } from '../domain/types';
import { ExerciseImage, Sheet } from './components';
import { Icon } from './icons';
import { MuscleFilter, useExerciseSearch } from './MuscleFilter';
import { useStore } from './store';

/** Choisir un exercice du dictionnaire (recherche sans accents ni « 3x12 »). `exclude` : ids à ne pas proposer ; `near` : le muscle à remplacer, montré d'abord. */
export function ExercisePicker({ title, onPick, onClose, exclude = [], near, extra }: { extra?: ReactNode; title: string; onPick: (ex: Exercise) => void; onClose: () => void; exclude?: readonly string[]; near?: Muscle | null }) {
  const { data } = useStore();
  const rows = useRef<HTMLDivElement>(null);
  const field = useRef<HTMLInputElement>(null);
  const skip = exclude.join();
  const all = useMemo(() => { const out = new Set(skip.split(',')); return data.exercises.filter((e) => !out.has(e.id)); }, [data.exercises, skip]);
  const { q, setQ, list, filter } = useExerciseSearch(all, near);
  useEffect(() => { if (rows.current) rows.current.scrollTop = 0; }, [list]);
  return (
    <Sheet title={title} onClose={onClose} tall focusField={false}>
      <div className="search">
        <Icon name="search" size={18} />
        <input ref={field} className="input" type="search" enterKeyHint="search" placeholder={t('Search')} aria-label={t('Search exercises')} value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && field.current?.blur()} />
      </div>
      <MuscleFilter {...filter} />
      {extra}
      {/* faire défiler la liste range le clavier */}
      <div className="card flush divided results" ref={rows} onTouchMove={() => field.current?.blur()}>
        {list.length === 0 && <div className="empty">{t('No exercise found.')}</div>}
        {list.map((e) => (
          <button key={e.id} type="button" className="list-row" onClick={() => onPick(e)}>
            <ExerciseImage ex={e} />
            <span className="meta"><span className="name">{e.name}</span><br /><span className="sub">{muscleLabel(e.muscle)} · {equipmentLabel(e.equipment)}</span></span>
          </button>
        ))}
      </div>
    </Sheet>
  );
}
