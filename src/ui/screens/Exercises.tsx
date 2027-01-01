import { t } from '../../i18n';
import { useState } from 'react';
import { EQUIPMENT_LABEL, equipmentLabel, muscleLabel, formatWeight } from '../../domain/format';
import { ALL_MUSCLES, MUSCLE_GROUP_LABEL } from '../../domain/stats';
import { defaultSteps } from '../../domain/weights';
import { toggleFavorite } from '../../domain/exercise-editor';
import { slug } from '../../domain/names';
import type { Equipment, Exercise, Muscle } from '../../domain/types';
import { Empty, ExerciseImage, Sheet } from '../components';
import { Star } from '../Food';
import { MuscleFilter, useExerciseSearch } from '../MuscleFilter';
import { Icon } from '../icons';
import { go, href } from '../router';
import { useStore } from '../store';

export function Exercises() {
  const { data, repo, reload } = useStore();
  const { q, setQ, list, filter } = useExerciseSearch(data.exercises, null, 'exercises');
  const [creating, setCreating] = useState(false);
  const star = async (e: Exercise) => {
    await repo.upsertExercise(toggleFavorite(e));
    await reload();
  };
  const title = filter.muscle ? muscleLabel(filter.muscle) : filter.group ? t(`${MUSCLE_GROUP_LABEL[filter.group]}|muscle`) : filter.only ? t('Favourites') : t('All exercises');
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <h1 className="page-title" style={{ textAlign: 'left' }}>{t('Exercises')}</h1>
          <button type="button" className="icon-btn" aria-label={t('New exercise')} onClick={() => setCreating(true)}><Icon name="plus" /></button>
        </div>
        <div className="search"><Icon name="search" size={18} /><input className="input" type="search" enterKeyHint="search" onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()} placeholder={t('Search')} aria-label={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </header>
      <MuscleFilter {...filter} pictures />
      {list.length === 0 && <Empty>{t('No exercise found.')}</Empty>}
      {list.length > 0 && <h2 className="sub-title">{title} <span>{list.length}</span></h2>}
      <ul className="ex-list">
        {list.map((e) => (
          <li key={e.id}>
            <a href={href('exercises', e.id)}>
              <span className="pic"><ExerciseImage ex={e} /></span>
              <span className="grow"><b>{e.name}</b><span className="muted small">{[e.equipment && equipmentLabel(e.equipment), e.muscle && muscleLabel(e.muscle)].filter(Boolean).join(' · ')}</span></span>
            </a>
            <Star on={!!e.favorite} name={e.name} onToggle={() => void star(e)} />
          </li>
        ))}
      </ul>
      {creating && <ExerciseForm onClose={() => setCreating(false)} />}
    </div>
  );
}

/** Créer ou modifier un exercice (nom, muscle, matériel). */
export function ExerciseForm({ ex, onClose }: { ex?: Exercise; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const [name, setName] = useState(ex?.name ?? '');
  const [muscle, setMuscle] = useState<Muscle | ''>(ex?.muscle ?? '');
  const [equipment, setEquipment] = useState<Equipment | ''>(ex?.equipment ?? '');
  const [free, setFree] = useState(ex ? ex.weightSteps === null : false);
  const save = async () => {
    const n = name.trim();
    if (!n) return toast(t('Give the exercise a name.'), true);
    if (n.length > 80) return toast(t('Name too long (80 characters maximum).'), true);
    const clash = data.exercises.find((x) => x.id !== ex?.id && x.name.toLowerCase() === n.toLowerCase());
    if (clash) return toast(t('An exercise with this name already exists.'), true);
    const eq = equipment === '' ? null : equipment;
    const keepSteps = ex && ex.equipment === eq ? ex.weightSteps : defaultSteps(eq);
    const steps = free ? null : keepSteps ?? defaultSteps(eq);
    if (ex) {
      await repo.upsertExercise({ ...ex, name: n, muscle: muscle === '' ? null : muscle, equipment: eq, bodyweight: eq === 'bodyweight', weightSteps: steps });
      toast(t('Exercise saved'));
    } else {
      const base = `ex-${slug(n)}`;
      let id = base;
      for (let i = 2; data.exercises.some((x) => x.id === id); i++) id = `${base}-${i}`;
      await repo.upsertExercise({ id, name: n, aliases: [], muscle: muscle === '' ? null : muscle, secondary: [], equipment: eq, bodyweight: eq === 'bodyweight', weightSteps: steps, defaultSetup: null, libraryId: null, custom: true, goalKg: null, description: null, imageId: null });
      toast(t('Exercise created'));
    }
    await reload();
    onClose();
    if (!ex) go('exercises', `ex-${slug(n)}`);
  };
  return (
    <Sheet title={ex ? t('Edit exercise') : t('New exercise')} onClose={onClose}>
      <label className="field"><span>{t('Name')}</span><input className="input" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} /></label>
      <label className="field"><span>{t('Main muscle')}</span>
        <select className="input" value={muscle} onChange={(e) => setMuscle(e.target.value as Muscle | '')}>
          <option value="">{t('To complete')}</option>
          {ALL_MUSCLES.map((m) => <option key={m} value={m}>{muscleLabel(m)}</option>)}
        </select>
      </label>
      <label className="field"><span>{t('Equipment')}</span>
        <select className="input" value={equipment} onChange={(e) => setEquipment(e.target.value as Equipment | '')}>
          <option value="">{t('To complete')}</option>
          {(Object.keys(EQUIPMENT_LABEL) as Equipment[]).map((m) => <option key={m} value={m}>{equipmentLabel(m)}</option>)}
        </select>
      </label>
      {(equipment === 'cable' || equipment === 'machine' || equipment === 'dumbbell') && (
        <label className="check"><input type="checkbox" checked={free} onChange={(e) => setFree(e.target.checked)} /> {t('Free weight (any number of kg, no steps)')}</label>
      )}
      <button type="button" className="btn primary big" onClick={save}>{t('Save')}</button>
      {ex && ex.weightSteps && <p className="muted small" style={{ margin: 0 }}>{t('Steps:')} {ex.weightSteps.slice(0, 6).map(formatWeight).join(' · ')}… {t('up to')} {formatWeight(ex.weightSteps.at(-1)!)} {t('kg')}</p>}
    </Sheet>
  );
}
