import { t, type Key } from '../../i18n';
import { useState } from 'react';
import { muscleLabel } from '../../domain/format';
import {
  addSlot,
  moveSlot,
  newPlaylist,
  playlistMuscles,
  removeAlternative,
  removeSlot,
  renamePlaylist,
  setAlternative,
  setPlaylistColor,
  setPlaylistMuscles,
  toggleSlotSuperset,
  addAlternative,
  makeDefaultAlternative,
  promoteAlternative,
  setReference,
  slotReference,
  type EditResult,
} from '../../domain/playlist-editor';
import { ALL_MUSCLES } from '../../domain/stats';
import type { Muscle, Playlist, PlaylistColor } from '../../domain/types';
import { CancelWorkout } from '../CancelWorkout';
import { BackButton, ConfirmSheet, Empty, ExerciseImage, Sheet } from '../components';
import { Icon } from '../icons';
import { go, href } from '../router';
import { ColorRow, Plate } from '../PlaylistTag';
import { useStore } from '../store';
import { ExercisePicker } from '../Pickers';
import { ReferenceLine, ReferenceSheet } from '../Reference';
import { ShortWorkoutSheet } from '../ShortWorkout';
import { useStartWorkout } from '../lib/start';
import { useReorder } from '../lib/reorder';
import { nowISO, todayISO, uid } from '../lib/time';

const MUSCLE_GROUPS: [Key, Muscle[]][] = [
  ['Chest|muscle', ['chest']],
  ['Back|muscle', ['lats', 'upper_back', 'traps', 'lower_back']],
  ['Shoulders|muscle', ['front_delts', 'side_delts', 'rear_delts']],
  ['Arms|muscle', ['biceps', 'triceps', 'forearms']],
  ['Legs|muscle', ['quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves']],
  ['Core|muscle', ['abs']],
];

export function Playlists() {
  const { data, repo, reload, toast } = useStore();
  const [menu, setMenu] = useState<Playlist | null>(null);
  const [name, setName] = useState<string | null>(null);
  const [color, setColor] = useState<PlaylistColor | null>(null);
  const [del, setDel] = useState<Playlist | null>(null);
  const create = async () => {
    const n = (name ?? '').trim();
    if (!n) return toast(t('Give the playlist a name.'), true);
    const p = newPlaylist(uid('pl'), n, nowISO(), color);
    await repo.savePlaylist(p);
    await reload();
    setName(null);
    go('playlists', p.id);
  };
  const paint = async (p: Playlist, c: PlaylistColor | null) => {
    const r = setPlaylistColor(p, c, nowISO());
    if (!r.ok) return toast(r.error, true);
    await repo.savePlaylist(r.playlist);
    await reload();
    setMenu(null);
  };
  return (
    <div className="screen">
      <header className="top"><div className="topbar"><h1 className="page-title" style={{ textAlign: 'left' }}>{t('Playlists')}</h1><button type="button" className="btn primary sm" onClick={() => { setColor(null); setName(''); }}><Icon name="plus" size={16} /> {t('New')}</button></div></header>
      {data.playlists.length === 0 && <Empty>{t('No playlist yet. Create one, or')} <a className="link" href={href('import')}>{t('import your notebooks')}</a>.</Empty>}
      <div className="stack">
        {data.playlists.map((p) => (
          <div key={p.id} className="card row between playlist">
            <Plate color={p.color} />
            <a href={href('playlists', p.id)} style={{ flex: 1, textDecoration: 'none', color: 'inherit', minWidth: 0 }}>
              <h2 style={{ fontSize: 24 }}>{p.name}</h2>
              <div className="muted small" style={{ marginTop: 2 }}>{playlistMuscles(p, data.exercises).map(muscleLabel).join(' · ') || t('{0} exercises', p.slots.length)}</div>
            </a>
            <button type="button" className="icon-btn plain" aria-label={t('Actions for {0}', p.name)} onClick={() => setMenu(p)}><Icon name="dots" /></button>
          </div>
        ))}
      </div>
      {menu && (
        <Sheet title={menu.name} onClose={() => setMenu(null)}>
          <ColorRow value={menu.color ?? null} onPick={(c) => void paint(menu, c)} />
          <a className="opt" href={href('playlists', menu.id)}><Icon name="pencil" size={18} /> {t('Edit')}</a>
          <button type="button" className="opt" style={{ color: 'var(--danger)' }} onClick={() => { setDel(menu); setMenu(null); }}><Icon name="trash" size={18} /> {t('Delete')}</button>
        </Sheet>
      )}
      {del && <ConfirmSheet title={t('Delete {0}?', del.name)} text={t('The playlist and its place in your week are removed. Past workouts stay in your history.')} confirm={t('Delete playlist')} onClose={() => setDel(null)} onConfirm={async () => { await repo.deletePlaylist(del.id); await reload(); setDel(null); toast(t('Playlist deleted')); }} />}
      {name !== null && (
        <Sheet title={t('New playlist')} onClose={() => setName(null)}>
          <label className="field"><span>{t('Name')}</span><input className="input" value={name} maxLength={120} onChange={(e) => setName(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && void create()} /></label>
          <ColorRow value={color} onPick={setColor} />
          <button type="button" className="btn primary big" onClick={create}>{t('Create')}</button>
        </Sheet>
      )}
    </div>
  );
}

export function PlaylistEditor({ id }: { id: string }) {
  const store = useStore();
  const { data, history, repo, reload, toast, active } = store;
  const p = data.playlists.find((x) => x.id === id);
  const [sheet, setSheet] = useState<null | 'name' | 'muscles' | 'picker'>(null);
  const [slotMenu, setSlotMenu] = useState<string | null>(null);
  const [cancel, setCancel] = useState(false);
  const [short, setShort] = useState(false);
  const [altFor, setAltFor] = useState<string | null>(null);
  const [refFor, setRefFor] = useState<{ slotId: string; exerciseId: string } | null>(null);
  const drag = useReorder(p?.slots.map((s) => s.id) ?? [], async (slotId, to) => {
    if (p) await edit(moveSlot(p, slotId, to, nowISO()));
  });
  const edit = async (r: EditResult): Promise<boolean> => {
    if (!r.ok) {
      toast(r.error, true);
      return false;
    }
    await repo.savePlaylist(r.playlist);
    await reload();
    return true;
  };
  const launch = useStartWorkout();
  if (!p) return <div className="screen"><h1 className="page-title">{t('Playlist not found')}</h1><a className="btn primary" href={href('playlists')}>{t('Back to playlists')}</a></div>;
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  const muscles = playlistMuscles(p, data.exercises);

  const slot = slotMenu ? p.slots.find((s) => s.id === slotMenu) : undefined;

  return (
    <div className="screen">
      <header className="top">
      <div className="topbar">
        <BackButton to={href('playlists')} />
        <button type="button" className="icon-btn" aria-label={t('Name and color')} onClick={() => setSheet('name')}><Icon name="pencil" size={18} /></button>
      </div>
      <h1 className="page-title tagged"><Plate color={p.color} />{p.name}</h1>
      <div className="chips" aria-label={t('Muscles')}>
        {muscles.map((m) => <span key={m} className="chip">{muscleLabel(m)}</span>)}
        <button type="button" className="chip dashed" onClick={() => setSheet('muscles')}><Icon name="plus" size={14} /> {t('Muscle')}</button>
        {!p.color && <button type="button" className="chip dashed" onClick={() => setSheet('name')}><Icon name="plus" size={14} /> {t('Color')}</button>}
      </div>
      </header>

      <div className="card flush divided slots" ref={drag.list}>
        {p.slots.length === 0 && <Empty>{t('No exercises yet.')}</Empty>}
        {p.slots.map((s, i) => {
          const main = byId.get(s.exerciseIds[0]!);
          const alts = s.exerciseIds.slice(1).map((x) => byId.get(x)).filter((x): x is NonNullable<typeof x> => !!x);
          return (
            <div key={s.id} {...drag.row(i)} className={`${drag.row(i).className}${s.supersetWithPrevious ? ' superset-bar' : ''}`}>
              <div className="row">
                <span className="slot-num">{i + 1}</span>
                {main && <ExerciseImage ex={main} />}
                <a href={main ? href('exercises', main.id) : '#'} draggable={false} className="meta" style={{ flex: 1, textDecoration: 'none', color: 'inherit', fontWeight: 600 }}>{main?.name ?? t('Unknown exercise')}{s.supersetWithPrevious && <span className="chip" style={{ marginLeft: 8, minHeight: 22, padding: '0 8px', fontSize: 11 }}>{t('Superset')}</span>}</a>
                <button type="button" className="icon-btn plain" aria-label={t('Actions for {0}', main?.name ?? t('exercise'))} data-no-drag onClick={() => setSlotMenu(s.id)}><Icon name="dots" /></button>
              </div>
              {main && slotReference(s, main.id) && <div className="alt-row"><b>{t('Ref')}</b><ReferenceLine reference={slotReference(s, main.id)!} /></div>}
              {alts.map((a) => (
                <div key={a.id} className="alt-row"><b>{t('OR')}</b><span style={{ flex: 1, minWidth: 0 }}>{a.name}{slotReference(s, a.id) && <ReferenceLine reference={slotReference(s, a.id)!} />}</span><button type="button" className="link" aria-label={t('Edit {0}', a.name)} data-no-drag onClick={() => setAltFor(`${s.id}|${a.id}`)}>{t('Edit')}</button></div>
              ))}
            </div>
          );
        })}
      </div>
      <button type="button" className="btn big" onClick={() => setSheet('picker')} style={{ borderStyle: 'dashed' }}><Icon name="plus" size={20} /> {t('Add exercise')}</button>
      <button type="button" className="btn primary big" onClick={() => void launch(p.id)} disabled={p.slots.length === 0}><Icon name="play" size={18} /> {active ? t('Resume current workout') : t('Start this workout')}</button>
      {!active && p.slots.length > 1 && <button type="button" className="btn big" onClick={() => setShort(true)}><Icon name="timer" size={18} /> {t('Short workout')}</button>}
      {short && <ShortWorkoutSheet playlist={p} onClose={() => setShort(false)} />}
      {active && <button type="button" className="btn big ghost" onClick={() => setCancel(true)}>{t('Cancel workout')}</button>}
      {active && cancel && <CancelWorkout session={active} onClose={() => setCancel(false)} onDone={() => setCancel(false)} />}

      {sheet === 'name' && <NameSheet playlist={p} onClose={() => setSheet(null)} onSave={async (n, c) => { const r = renamePlaylist(p, n, nowISO()); if (await edit(r.ok ? setPlaylistColor(r.playlist, c, nowISO()) : r)) setSheet(null); }} />}
      {sheet === 'muscles' && <MusclesSheet current={muscles} automatic={p.muscles === null} onClose={() => setSheet(null)} onSave={async (m) => { if (await edit(setPlaylistMuscles(p, m, nowISO()))) setSheet(null); }} />}
      {sheet === 'picker' && <ExercisePicker title={t('Add an exercise')} exclude={p.slots.flatMap((s) => s.exerciseIds)} onClose={() => setSheet(null)} onPick={async (e) => { if (await edit(addSlot(p, data.exercises, e.id, {}, nowISO()))) setSheet(null); }} />}

      {slot && !altFor && (
        <Sheet title={byId.get(slot.exerciseIds[0]!)?.name ?? t('Exercise')} onClose={() => setSlotMenu(null)}>
          <div className="stack">
            <button type="button" className="opt" disabled={p.slots.findIndex((s) => s.id === slot.id) === 0} onClick={async () => { const i = p.slots.findIndex((s) => s.id === slot.id); await edit(moveSlot(p, slot.id, i - 1, nowISO())); }}><Icon name="up" size={18} /> {t('Move up')}</button>
            <button type="button" className="opt" disabled={p.slots.findIndex((s) => s.id === slot.id) === p.slots.length - 1} onClick={async () => { const i = p.slots.findIndex((s) => s.id === slot.id); await edit(moveSlot(p, slot.id, i + 1, nowISO())); }}><Icon name="down" size={18} /> {t('Move down')}</button>
            <button type="button" className="opt" onClick={() => { setRefFor({ slotId: slot.id, exerciseId: slot.exerciseIds[0]! }); setSlotMenu(null); }}><Icon name="target" size={18} /> {t('Reference sets')}</button>
            <button type="button" className="opt" onClick={() => setAltFor(`${slot.id}|`)}><Icon name="swap" size={18} /> {t('Add an OR alternative')}</button>
            <button type="button" className="opt" disabled={p.slots.findIndex((s) => s.id === slot.id) === 0} onClick={async () => { if (await edit(toggleSlotSuperset(p, slot.id, nowISO()))) setSlotMenu(null); }}><Icon name="link" size={18} /> {slot.supersetWithPrevious ? t('Remove superset') : t('Superset with previous')}</button>
            <button type="button" className="opt" style={{ color: 'var(--danger)' }} onClick={async () => { if (await edit(removeSlot(p, slot.id, nowISO()))) setSlotMenu(null); }}><Icon name="trash" size={18} /> {t('Remove')}</button>
          </div>
        </Sheet>
      )}
      {refFor && (() => {
        const sl = p.slots.find((s) => s.id === refFor.slotId);
        const x = byId.get(refFor.exerciseId);
        if (!sl || !x) return null;
        return <ReferenceSheet ex={x} reference={slotReference(sl, x.id)} onClose={() => setRefFor(null)} onSave={async (sets, label) => { if (await edit(setReference(p, sl.id, x.id, sets, label, nowISO()))) setRefFor(null); }} />;
      })()}
      {altFor && (() => {
        const [slotId, altId] = altFor.split('|') as [string, string];
        const sl = p.slots.find((s) => s.id === slotId);
        if (!sl) return null;
        if (altId === '') {
          return <ExercisePicker title={t('Add an alternative')} exclude={p.slots.flatMap((s) => s.exerciseIds)} onClose={() => setAltFor(null)} onPick={async (e) => { if (await edit(addAlternative(p, data.exercises, slotId, e.id, nowISO()))) { setAltFor(null); setSlotMenu(null); } }} />;
        }
        return (
          <Sheet title={t('Alternative: {0}', byId.get(altId)?.name ?? '')} onClose={() => setAltFor(null)}>
            <div className="stack">
              <button type="button" className="opt" onClick={() => { setRefFor({ slotId, exerciseId: altId }); setAltFor(null); }}>{t('Reference sets')}</button>
              <button type="button" className="opt" onClick={async () => { if (await edit(promoteAlternative(p, slotId, altId, nowISO()))) setAltFor(null); }}>{t('Make it the main exercise')}</button>
              <button type="button" className="opt" onClick={async () => { if (await edit(makeDefaultAlternative(p, slotId, altId, nowISO()))) setAltFor(null); }}>{t('Make it the default')}</button>
              <button type="button" className="opt" onClick={() => setAltFor(`${slotId}|`)}>{t('Replace with another exercise')}</button>
              <button type="button" className="opt" style={{ color: 'var(--danger)' }} onClick={async () => { if (await edit(removeAlternative(p, slotId, altId, nowISO()))) setAltFor(null); }}>{t('Remove alternative')}</button>
            </div>
          </Sheet>
        );
      })()}
    </div>
  );
}

function NameSheet({ playlist, onClose, onSave }: { playlist: Playlist; onClose: () => void; onSave: (n: string, c: PlaylistColor | null) => void }) {
  const [n, setN] = useState(playlist.name);
  const [c, setC] = useState(playlist.color ?? null);
  return (
    <Sheet title={t('Name and color')} onClose={onClose} focusField={false}>
      <label className="field"><span>{t('Name')}</span><input className="input" value={n} maxLength={120} onChange={(e) => setN(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave(n, c)} /></label>
      <ColorRow value={c} onPick={setC} />
      <button type="button" className="btn primary big" onClick={() => onSave(n, c)}>{t('Save')}</button>
    </Sheet>
  );
}

function MusclesSheet({ current, automatic, onClose, onSave }: { current: Muscle[]; automatic: boolean; onClose: () => void; onSave: (m: Muscle[] | null) => void }) {
  const [sel, setSel] = useState<Muscle[]>(current);
  const toggle = (m: Muscle) => setSel((x) => (x.includes(m) ? x.filter((y) => y !== m) : [...x, m]));
  return (
    <Sheet title={t('Muscles')} onClose={onClose}>
      {MUSCLE_GROUPS.map(([g, ms]) => (
        <div key={g} className="stack" style={{ gap: 8 }}>
          <span className="eyebrow">{t(g)}</span>
          <div className="chips">{ms.filter((m) => ALL_MUSCLES.includes(m)).map((m) => <button key={m} type="button" className={`chip${sel.includes(m) ? ' on' : ' outline'}`} aria-pressed={sel.includes(m)} onClick={() => toggle(m)}>{muscleLabel(m)}</button>)}</div>
        </div>
      ))}
      <button type="button" className="btn primary big" onClick={() => onSave(sel)}>{t('Done')}</button>
      {!automatic && <button type="button" className="btn big ghost" onClick={() => onSave(null)}>{t('Use the muscles of the exercises')}</button>}
    </Sheet>
  );
}
