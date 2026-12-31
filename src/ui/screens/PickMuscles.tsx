import { t, tn, type Key } from '../../i18n';
import { useMemo, useState } from 'react';
import { muscleLabel } from '../../domain/format';
import { addSlot, newPlaylist } from '../../domain/playlist-editor';
import { another, inOrder, pickExercises, zoneOf, type Zone } from '../../domain/pick-muscles';
import type { Playlist } from '../../domain/types';
import { BackButton, ExerciseImage } from '../components';
import { BodyPicker } from '../FlatBody';
import { Icon } from '../icons';
import { ExercisePicker } from '../Pickers';
import { go, href, useKept } from '../router';
import { useStore } from '../store';
import { useStartWorkout } from '../lib/start';
import { nowISO, uid } from '../lib/time';

const NAME: Record<Zone, Key> = {
  quads: 'Quads|muscle', hamstrings: 'Hamstrings|muscle', glutes: 'Glutes|muscle', back: 'Back|muscle', chest: 'Chest|muscle', shoulders: 'Shoulders|muscle',
  hips: 'Inner and outer thighs', calves: 'Calves|muscle', triceps: 'Triceps|muscle', biceps: 'Biceps|muscle', forearms: 'Forearms|muscle', core: 'Core|muscle',
};
/** Au-delà, le titre ne dit plus rien. */
const NAMED = 3;

/** Toucher les muscles qu'on veut travailler : la séance se remplit avec ses propres exos. */
export function PickMuscles() {
  const { data, history, gym, active, repo, reload, toast } = useStore();
  const start = useStartWorkout();
  const [zones, setZones] = useKept<readonly Zone[]>('zones', []);
  const [ids, setIds] = useKept<readonly string[]>('ids', []);
  const [adding, setAdding] = useState(false);
  const input = useMemo(() => ({ exercises: data.exercises, sessions: history, playlists: data.playlists, gym: gym.id }), [data.exercises, history, data.playlists, gym.id]);
  const byId = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);
  const nameOf = (z: Zone): string => t(NAME[z]);
  const pick = (z: Zone): void => {
    const next = zones.includes(z) ? zones.filter((x) => x !== z) : inOrder([...zones, z]);
    setZones(next);
    setIds(pickExercises(next, input));
  };
  // un exo ajouté à la main peut amener son muscle dans le nom
  const names = inOrder([...new Set(ids.flatMap((id) => zoneOf(byId.get(id)?.muscle ?? null) ?? []))]).map(nameOf);
  const title = names.slice(0, NAMED).join(' / ') + (names.length > NAMED ? ` +${names.length - NAMED}` : '');
  const list = (id: string): Playlist => ids.reduce<Playlist>((p, x) => {
    const r = addSlot(p, data.exercises, x, {}, nowISO());
    return r.ok ? r.playlist : p;
  }, newPlaylist(id, title || t('Workout'), nowISO()));
  const save = async (): Promise<void> => {
    const p = list(uid('pl'));
    await repo.savePlaylist(p);
    await reload();
    toast(t('Playlist saved'));
    go('playlists', p.id);
  };
  return (
    <div className="screen no-nav">
      <header className="top">
        <div className="topbar"><BackButton to={href()} /></div>
        <h1 className="page-title">{title || t('Pick my muscles')}</h1>
      </header>
      <BodyPicker label={t('Muscles')} picked={zones} nameOf={nameOf} onPick={pick} />
      {ids.length > 0 && (
        <>
          <div className="lines pick-list">
            {ids.map((id) => {
              const ex = byId.get(id);
              if (!ex) return null;
              const next = another(id, ids, input);
              return (
                <div key={id} className="line">
                  <a href={href('exercises', id)} aria-label={ex.name}><ExerciseImage ex={ex} /></a>
                  <span className="grow"><b>{ex.name}</b><br /><span className="muted small">{muscleLabel(ex.muscle)}</span></span>
                  {next && <button type="button" className="icon-btn plain" aria-label={t('Another exercise instead of {0}', ex.name)} onClick={() => setIds(ids.map((x) => (x === id ? next : x)))}><Icon name="swap" /></button>}
                  <button type="button" className="icon-btn plain" aria-label={t('Remove {0}', ex.name)} onClick={() => setIds(ids.filter((x) => x !== id))}><Icon name="close" /></button>
                </div>
              );
            })}
          </div>
          <div className="row pick-more">
            <button type="button" className="btn" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> {t('Add exercise')}</button>
            <button type="button" className="btn" onClick={() => void save()}>{t('Save as playlist')}</button>
          </div>
          <div className="pick-start">
            <button type="button" className="btn primary big" onClick={() => void start(active ? '' : list(''))}><Icon name="play" size={18} /> {active ? t('Resume workout') : `${t('Start|workout')} · ${tn(ids.length, '{0} exercise', '{0} exercises')}`}</button>
          </div>
        </>
      )}
      {adding && <ExercisePicker title={t('Add exercise')} exclude={ids} onClose={() => setAdding(false)} onPick={(e) => { setIds([...ids, e.id]); setAdding(false); }} />}
    </div>
  );
}
