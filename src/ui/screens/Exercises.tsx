import { t } from '../../i18n';
import { useMemo, useState } from 'react';
import { searchExercises } from '../../domain/exercise-search';
import { EQUIPMENT_LABEL, equipmentLabel, muscleLabel, formatWeight } from '../../domain/format';
import { ALL_MUSCLES } from '../../domain/stats';
import { defaultSteps } from '../../domain/weights';
import { slug } from '../../domain/names';
import type { Equipment, Exercise, Muscle } from '../../domain/types';
import { Empty, ExerciseImage, Sheet } from '../components';
import { Icon } from '../icons';
import { go, href } from '../router';
import { useStore } from '../store';

export function Exercises() {
  const { data } = useStore();
  const [q, setQ] = useState('');
  const [muscle, setMuscle] = useState<Muscle | 'all'>('all');
  const [creating, setCreating] = useState(false);
  const muscles = useMemo(() => ALL_MUSCLES.filter((m) => data.exercises.some((e) => e.muscle === m)), [data.exercises]);
  const list = useMemo(() => searchExercises(data.exercises.filter((e) => muscle === 'all' || e.muscle === muscle), q), [data.exercises, q, muscle]);
  return (
    <div className="screen">
      <header className="top">
      <div className="topbar"><h1 className="page-title" style={{ textAlign: 'left' }}>{t('Exercises')}</h1><button type="button" className="btn primary sm" onClick={() => setCreating(true)}><Icon name="plus" size={16} /> {t('New')}</button></div>
      <div className="search"><Icon name="search" size={18} /><input className="input" type="search" placeholder={t('Search')} aria-label={t('Search exercises')} value={q} onChange={(e) => setQ(e.target.value)} /></div>
      </header>
      <div className="chips scroll" role="group" aria-label={t('Filter by muscle')}>
        <button type="button" className={`chip${muscle === 'all' ? ' on' : ' outline'}`} aria-pressed={muscle === 'all'} onClick={() => setMuscle('all')}>{t('All')}</button>
        {muscles.map((m) => <button key={m} type="button" className={`chip${muscle === m ? ' on' : ' outline'}`} aria-pressed={muscle === m} onClick={() => setMuscle(m)}>{muscleLabel(m)}</button>)}
      </div>
      <div className="card flush divided">
        {list.length === 0 && <Empty>{t('No exercise found.')}</Empty>}
        {list.map((e) => (
          <a key={e.id} className="list-row" href={href('exercises', e.id)}>
            <ExerciseImage ex={e} />
            <span className="meta"><span className="name">{e.name}</span><br /><span className="sub">{muscleLabel(e.muscle)}</span></span>
            <span className="tail">{equipmentLabel(e.equipment)}</span>
          </a>
        ))}
      </div>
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
