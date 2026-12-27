import { t } from '../../i18n';
import { useMemo, useState } from 'react';
import { searchExercises } from '../../domain/exercise-search';
import { EQUIPMENT_LABEL, equipmentLabel, muscleLabel, formatWeight } from '../../domain/format';
import { ALL_MUSCLES, compareSessions, MUSCLE_GROUP_LABEL, MUSCLE_GROUPS, topSets, type MuscleGroup } from '../../domain/stats';
import { defaultSteps } from '../../domain/weights';
import { slug } from '../../domain/names';
import type { Equipment, Exercise, Muscle } from '../../domain/types';
import { Empty, ExerciseImage, exerciseModel, RepsWeight, Sheet } from '../components';
import { StudioStill } from '../Model3D';
import { Icon } from '../icons';
import { go, href } from '../router';
import { useStore } from '../store';

const GROUPS = Object.keys(MUSCLE_GROUPS) as MuscleGroup[];

export function Exercises() {
  const { data, local } = useStore();
  const [q, setQ] = useState('');
  const [searching, setSearching] = useState(false);
  const [group, setGroup] = useState<MuscleGroup | null>(null);
  const [muscle, setMuscle] = useState<Muscle | null>(null);
  const [creating, setCreating] = useState(false);
  const inside: readonly Muscle[] = group ? MUSCLE_GROUPS[group].filter((m) => data.exercises.some((e) => e.muscle === m)) : [];
  const top = useMemo(() => topSets(local.sessions), [local]);
  // les exos déjà faits d'abord, du plus récent au plus ancien ; les autres gardent l'ordre des noms
  const recent = useMemo(() => {
    const at = new Map<string, number>();
    [...local.sessions].sort(compareSessions).forEach((s, i) => s.exercises.forEach((e) => at.set(e.exerciseId, i + 1)));
    return at;
  }, [local]);
  const list = useMemo(() => {
    const kept = data.exercises.filter((e) => (muscle ? e.muscle === muscle : !group || (e.muscle !== null && (MUSCLE_GROUPS[group] as readonly Muscle[]).includes(e.muscle))));
    return q.trim() ? searchExercises(kept, q) : searchExercises(kept, '').sort((a, b) => (recent.get(b.id) ?? 0) - (recent.get(a.id) ?? 0));
  }, [data.exercises, q, group, muscle, recent]);
  const first = !q.trim() && list[0] && top.has(list[0].id) && list[0].imageId === null && exerciseModel(list[0]) ? list[0] : null;
  const pick = (g: MuscleGroup | null) => { setGroup(g); setMuscle(null); };
  const best = (e: Exercise) => { const s = top.get(e.id); return s && <span className="slab"><RepsWeight s={s} /></span>; };
  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <h1 className="page-title" style={{ textAlign: 'left' }}>{t('Exercises')}</h1>
          <button type="button" className="icon-btn" aria-label={t('New exercise')} onClick={() => setCreating(true)}><Icon name="plus" /></button>
          <button type="button" className="icon-btn" aria-label={t('Search exercises')} aria-expanded={searching} onClick={() => { setSearching(!searching); setQ(''); }}><Icon name={searching ? 'close' : 'search'} /></button>
        </div>
        {searching && <div className="search"><Icon name="search" size={18} /><input className="input" type="search" autoFocus placeholder={t('Search')} aria-label={t('Search')} value={q} onChange={(e) => setQ(e.target.value)} /></div>}
      </header>
      <div className="chips scroll" role="group" aria-label={t('Filter by muscle')}>
        <button type="button" className={`chip${group === null ? ' on' : ''}`} aria-pressed={group === null} onClick={() => pick(null)}>{t('All')}</button>
        {GROUPS.map((g) => <button key={g} type="button" className={`chip${group === g ? ' on' : ''}`} aria-pressed={group === g} onClick={() => pick(group === g ? null : g)}>{t(`${MUSCLE_GROUP_LABEL[g]}|muscle`)}</button>)}
      </div>
      {inside.length > 1 && (
        <div className="tabs scroll" role="group" aria-label={t(`${MUSCLE_GROUP_LABEL[group!]}|muscle`)}>
          {inside.map((m) => <button key={m} type="button" aria-pressed={muscle === m} onClick={() => setMuscle(muscle === m ? null : m)}>{muscleLabel(m)}</button>)}
        </div>
      )}
      {list.length === 0 && <Empty>{t('No exercise found.')}</Empty>}
      {first && (
        <a className="tile-first" href={href('exercises', first.id)}>
          <StudioStill ex={first} />
          <span className="cap"><b>{first.name}</b>{best(first)}</span>
        </a>
      )}
      <div className="tiles">
        {list.filter((e) => e !== first).map((e) => (
          <a key={e.id} className="tile" href={href('exercises', e.id)}>
            <span className="pic"><ExerciseImage ex={e} />{best(e)}</span>
            <b>{e.name}</b>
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
