import { t } from '../i18n';
import { useMemo, useState } from 'react';
import { searchExercises } from '../domain/exercise-search';
import { equipmentLabel, muscleLabel } from '../domain/format';
import type { Exercise } from '../domain/types';
import { ExerciseImage, Sheet } from './components';
import { Icon } from './icons';
import { useStore } from './store';

/** Choisir un exercice du dictionnaire (recherche sans accents ni « 3x12 »). `exclude` : ids à ne pas proposer. */
export function ExercisePicker({ title, onPick, onClose, exclude = [] }: { title: string; onPick: (ex: Exercise) => void; onClose: () => void; exclude?: readonly string[] }) {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const skip = useMemo(() => new Set(exclude), [exclude]);
  const list = useMemo(() => searchExercises(data.exercises.filter((e) => !skip.has(e.id)), q).slice(0, 60), [data.exercises, q, skip]);
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="search">
        <Icon name="search" size={18} />
        <input className="input" type="search" placeholder={t('Search')} aria-label={t('Search exercises')} value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="card flush divided" style={{ maxHeight: '46vh', overflowY: 'auto' }}>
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
