import { useEffect, useMemo, useRef, useState } from 'react';
import { setDefaultSetup } from '../../domain/exercise-editor';
import { formatSetParts, formatWeight, setPrefix } from '../../domain/format';
import { liveRecord, sameAsLast, type LiveRecord } from '../../domain/live';
import { lastHeavySets } from '../../domain/stats';
import { addAlternative, makeDefaultAlternative, setReference, slotReference } from '../../domain/playlist-editor';
import {
  addExercise,
  addTypedSet,
  currentExercise,
  finishSession,
  goToExercise,
  removeExercise,
  removeSet,
  setExerciseNextTime,
  setExerciseSetup,
  swapExercise,
  updateSet,
  type SetType,
} from '../../domain/session-builder';
import type { Exercise, Session, SessionExercise, SetEntry } from '../../domain/types';
import { ConfirmSheet, ExerciseImage, RepsWeight, Sheet, visibleNote } from '../components';
import { Icon } from '../icons';
import { back, go, href } from '../router';
import { useStore } from '../store';
import { ExercisePicker } from '../Pickers';
import { parseRepsInput, parseWeightInput } from '../lib/inputs';
import { PlatesSheet, platesText, useBar } from '../Plates';
import { RecordBanner } from '../Record';
import { ReferenceLine, ReferenceSheet } from '../Reference';
import { addRest, clock, startRest, stopRest, useRest } from '../lib/rest';
import { dayMonth, nowISO } from '../lib/time';

type Result = { ok: true; session: Session } | { ok: false; error: string };

export function Workout({ id }: { id: string }) {
  const store = useStore();
  const { data, history, commitSession, toast, repo, reload } = store;
  const session = data.sessions.find((s) => s.id === id);
  const [sheet, setSheet] = useState<null | 'add' | 'note' | 'or' | 'setup' | 'finish' | 'list' | 'picker' | 'discard'>(null);
  const [record, setRecord] = useState<LiveRecord | null>(null);
  const byId = useMemo(() => new Map(data.exercises.map((e) => [e.id, e])), [data.exercises]);

  useEffect(() => {
    if (session && session.endedAt !== null) go('history', session.id);
  }, [session]);

  if (!session) {
    return (
      <div className="screen no-nav">
        <h1 className="page-title">Workout not found</h1>
        <a className="btn primary" href={href()}>Back to home</a>
      </div>
    );
  }
  const n = session.exercises.length;
  const index = currentExercise(session);
  const se = session.exercises[index];

  const apply = async (r: Result): Promise<boolean> => {
    if (!r.ok) {
      toast(r.error, true);
      return false;
    }
    await commitSession(r.session);
    return true;
  };

  const goTo = (i: number) => void apply(goToExercise(session, i));

  const finish = async () => {
    const r = finishSession(session, nowISO());
    if (!r.ok) return toast(r.error, true);
    await commitSession(r.session);
    setSheet(null);
    stopRest();
    go('history', session.id);
  };

  const discard = async () => {
    stopRest();
    await repo.deleteSession(session.id);
    await reload();
    go();
  };

  if (!se) {
    return (
      <div className="screen no-nav">
        <header className="top"><div className="topbar"><button type="button" className="icon-btn" aria-label="Back" onClick={() => go()}><Icon name="back" /></button><h1>{session.title}</h1><span style={{ width: 44 }} /></div></header>
        <p className="muted">This workout has no exercises.</p>
        <button type="button" className="btn primary big" onClick={() => setSheet('picker')}>Add an exercise</button>
        {sheet === 'picker' && <ExercisePicker title="Add an exercise" onClose={() => setSheet(null)} onPick={async (e) => { if (await apply(addExercise(session, e.id, { setup: e.defaultSetup }))) setSheet(null); }} />}
      </div>
    );
  }
  const ex = byId.get(se.exerciseId);
  if (!ex) return <div className="screen no-nav"><p className="error">Unknown exercise.</p></div>;

  const last = lastHeavySets(history, ex.id);
  const doneCount = (e: SessionExercise): number => e.sets.filter((x) => x.weight !== null || x.reps !== null).length;
  const isLast = index === n - 1;
  const slot = data.playlists.find((p) => p.id === session.playlistId)?.slots.find((s) => s.id === se.slotId);
  const stored = slot ? slotReference(slot, ex.id) : null;
  // inutile d'afficher deux fois les mêmes séries quand la référence est aussi la dernière fois
  const values = (sets: readonly SetEntry[]): string => sets.filter((s) => s.kind === 'work').map((s) => `${s.reps}-${s.repsMax}-${s.weight}`).join('|');
  const reference = stored && !(stored.label === null && last && values(stored.sets) === values(last.sets)) ? stored : null;

  return (
    <div className="screen no-nav">
      <header className="top">
        <div className="topbar">
          <button type="button" className="icon-btn" aria-label="Back to home" onClick={() => back([''])}><Icon name="back" /></button>
          <h1>{session.title}</h1>
          <button type="button" className="btn sm" onClick={() => setSheet('finish')}>Finish</button>
        </div>
        <div className="progress" role="tablist" aria-label="Exercises">
          {session.exercises.map((e, i) => (
            <button key={i} type="button" role="tab" aria-selected={i === index} aria-label={`Exercise ${i + 1}: ${byId.get(e.exerciseId)?.name ?? ''}`} className={i === index ? 'cur' : doneCount(e) > 0 ? 'done' : ''} onClick={() => goTo(i)} />
          ))}
        </div>
        <div className="row between" style={{ marginTop: -8, position: 'relative', zIndex: 1 }}>
          <button type="button" className="link" onClick={() => setSheet('list')}>Exercise {index + 1} of {n}</button>
          <button type="button" className="link" onClick={() => setSheet('picker')}>+ Add exercise</button>
        </div>
        <div className="ex-head">
          <ExerciseImage ex={ex} />
          <div className="ex-title"><h2><a href={href('exercises', ex.id)} style={{ color: 'inherit', textDecoration: 'none' }}>{ex.name}</a></h2></div>
          <div className="chips">
            {ex.goalKg !== null && <a className="chip" href={href('exercises', ex.id)} style={{ textDecoration: 'none', color: 'inherit' }} aria-label={`Goal ${ex.goalKg} kilograms`}><Icon name="target" size={16} />{formatWeight(ex.goalKg)} kg</a>}
            {se.setup ? (
              <button type="button" className="chip" onClick={() => setSheet('setup')} aria-label={`Machine setup: ${se.setup}. Edit`}>{se.setup} <Icon name="pencil" size={14} /></button>
            ) : (
              <button type="button" className="chip dashed" onClick={() => setSheet('setup')}><Icon name="plus" size={14} /> Setup</button>
            )}
          </div>
        </div>
      </header>

      {se.nextTime && (
        <div className="nudge" role="note">
          <Icon name="note" size={18} />
          <span style={{ flex: 1 }}>{se.nextTime}</span>
          <button type="button" className="link" style={{ color: 'inherit' }} onClick={() => void apply(setExerciseNextTime(session, index, ''))}>Got it</button>
        </div>
      )}

      {last && last.sets.length > 0 && (
        <div className="last-box" aria-label="Last time">
          <div className="lbl">Last<small>{last.date ? dayMonth(last.date) : 'Notebook'}</small></div>
          <div className="sets">{last.sets.map((s, i) => <RepsWeight key={i} s={s} />)}</div>
        </div>
      )}

      {reference && (
        <div className="last-box" aria-label="Reference">
          <div className="lbl">Ref{reference.label && <small>{reference.label}</small>}</div>
          <div className="sets"><ReferenceLine reference={{ ...reference, label: null }} /></div>
        </div>
      )}

      <SetsTable key={`${session.id}-${index}`} session={session} index={index} ex={ex} se={se} apply={apply} onRecord={setRecord} />

      <div className="actions3">
        <button type="button" className="btn" onClick={() => setSheet('add')}><Icon name="plus" size={18} /> Add set</button>
        <button type="button" className="btn" onClick={() => setSheet('note')}><Icon name="note" size={18} /> Note</button>
        <button type="button" className="btn" onClick={() => setSheet('or')} disabled={se.options.length === 0 && !se.slotId}><Icon name="swap" size={18} /> OR</button>
      </div>

      <div className="sticky-cta">
        <RestBar />
        {isLast ? (
          <button type="button" className="btn primary big" onClick={() => setSheet('finish')}>Finish workout</button>
        ) : (
          <button type="button" className="btn primary big" onClick={() => goTo(index + 1)}>Next exercise</button>
        )}
      </div>

      {record && <RecordBanner record={record} name={ex.name} onClose={() => setRecord(null)} />}
      {sheet === 'add' && <AddSetSheet onClose={() => setSheet(null)} onPick={(t) => { setSheet(null); void apply(addTypedSet(session, index, t)); }} />}
      {sheet === 'note' && <NoteSheet initial={se.nextTime ?? ''} onClose={() => setSheet(null)} onSave={async (t) => { if (await apply(setExerciseNextTime(session, index, t))) { setSheet(null); toast(t.trim() ? 'Note saved for next time' : 'Note removed'); } }} />}
      {sheet === 'setup' && (
        <SetupSheet
          ex={ex}
          initial={se.setup ?? ''}
          onClose={() => setSheet(null)}
          onSave={async (text) => {
            const clean = setDefaultSetup(ex, text.trim() === '' ? null : text);
            if (!clean.ok) return toast(clean.error, true);
            if (await apply(setExerciseSetup(session, index, clean.exercise.defaultSetup))) {
              await repo.upsertExercise(clean.exercise);
              await reload();
              setSheet(null);
            }
          }}
        />
      )}
      {sheet === 'or' && <OrSheet session={session} index={index} onClose={() => setSheet(null)} apply={apply} />}
      {sheet === 'picker' && (
        <ExercisePicker
          title="Add an exercise"
          exclude={session.exercises.flatMap((e) => [e.exerciseId, ...e.options])}
          onClose={() => setSheet(null)}
          onPick={async (e) => {
            const r = addExercise(session, e.id, { setup: e.defaultSetup });
            if (await apply(r.ok ? goToExercise(r.session, session.exercises.length) : r)) setSheet(null);
          }}
        />
      )}
      {sheet === 'list' && (
        <Sheet title="Exercises" onClose={() => setSheet(null)}>
          <div className="card flush divided">
            {session.exercises.map((e, i) => {
              const x = byId.get(e.exerciseId);
              return (
                <div key={i} className="list-row" style={{ cursor: 'default' }}>
                  <button type="button" className="list-row" style={{ padding: 0, flex: 1 }} onClick={() => { goTo(i); setSheet(null); }}>
                    <span className="slot-num">{i + 1}</span>
                    <span className="meta"><span className="name">{x?.name}</span><br /><span className="sub">{doneCount(e)} set{doneCount(e) === 1 ? '' : 's'}</span></span>
                  </button>
                  <button type="button" className="icon-btn plain danger" aria-label={`Remove ${x?.name ?? 'exercise'}`} onClick={() => void apply(removeExercise(session, i))}><Icon name="trash" size={18} /></button>
                </div>
              );
            })}
          </div>
        </Sheet>
      )}
      {sheet === 'finish' && (
        <Sheet title="Finish workout" onClose={() => setSheet(null)}>
          <p className="muted" style={{ margin: 0 }}>{session.exercises.reduce((n2, e) => n2 + doneCount(e), 0)} sets logged. Empty sets and untouched exercises are left out.</p>
          <button type="button" className="btn primary big" onClick={finish}>Finish workout</button>
          <button type="button" className="btn big danger" onClick={() => setSheet('discard')}>Discard workout</button>
        </Sheet>
      )}
      {sheet === 'discard' && <ConfirmSheet title="Discard this workout?" text="Everything logged in this workout will be deleted." confirm="Discard workout" onConfirm={discard} onClose={() => setSheet(null)} />}
    </div>
  );
}

/* --------------------------------------------------------------- séries */

type SetPatch = { reps: number | null; repsMax: number | null; approx: boolean; weight: number | null };
const isBlank = (s: SetEntry): boolean => s.weight === null && s.reps === null;

function SetsTable({ session, index, ex, se, apply, onRecord }: { session: Session; index: number; ex: Exercise; se: SessionExercise; apply: (r: Result) => Promise<boolean>; onRecord: (r: LiveRecord) => void }) {
  const [editing, setEditing] = useState<number | null>(null);
  const { toast, history, data } = useStore();
  /** Valide une série : elle est enregistrée, le repos démarre si elle était vide, un record se fête. */
  const save = async (i: number, patch: SetPatch): Promise<boolean> => {
    const wasBlank = isBlank(se.sets[i]!);
    const r = updateSet(session, index, i, patch);
    if (!(await apply(r)) || !r.ok) return false;
    if (wasBlank && !isBlank(r.session.exercises[index]!.sets[i]!) && data.settings.restSeconds !== null) startRest(data.settings.restSeconds);
    const best = liveRecord(history, r.session, index, i);
    if (best) onRecord(best);
    return true;
  };
  const keys = useStableKeys(se.sets);
  const listId = `steps-${ex.id}`;
  let workNo = 0;
  const labels = se.sets.map((s) => setPrefix(s) ?? String(++workNo));
  const firstBlank = se.sets.findIndex(isBlank);

  return (
    <div className="sets-table" aria-label="Sets">
      {ex.weightSteps && <datalist id={listId}>{ex.weightSteps.map((w) => <option key={w} value={w} />)}</datalist>}
      <div className="sets-head" aria-hidden="true"><span /><span>Reps</span><span className="w">Weight kg</span><span /></div>
      {se.sets.length === 0 && <p className="muted small" style={{ margin: '14px 2px' }}>No sets yet. Tap “Add set”.</p>}
      {se.sets.map((s, i) => {
        const edit = editing === keys[i] || isBlank(s);
        return (
          <SetRow
            key={keys[i]}
            label={labels[i]!}
            s={s}
            editing={edit}
            autoFocus={i === firstBlank}
            listId={ex.weightSteps ? listId : undefined}
            onEdit={() => setEditing(keys[i]!)}
            onDelete={() => void apply(removeSet(session, index, i))}
            ex={ex}
            same={isBlank(s) ? sameAsLast(history, ex.id, se.sets, i) : null}
            onConfirm={async (patch) => {
              if (await save(i, patch)) setEditing(null);
              else toast('Check the numbers.', true);
            }}
          />
        );
      })}
    </div>
  );
}

/**
 * Une clé par série qui la suit quand une autre est ajoutée ou supprimée : ce qu'on est en train
 * de taper dans une ligne ne passe jamais dans une autre.
 */
function useStableKeys(sets: readonly SetEntry[]): number[] {
  const mem = useRef<{ sets: readonly SetEntry[]; keys: number[]; next: number }>({ sets: [], keys: [], next: 0 });
  const m = mem.current;
  if (m.sets !== sets) {
    const old = new Map(m.sets.map((s, i) => [s, m.keys[i]!]));
    const sameLength = m.sets.length === sets.length;
    m.keys = sets.map((s, i) => old.get(s) ?? (sameLength ? m.keys[i]! : m.next++));
    m.sets = sets;
  }
  return m.keys;
}

function SetRow({ label, s, ex, same, editing, autoFocus, listId, onEdit, onDelete, onConfirm }: { label: string; s: SetEntry; ex: Exercise; same: SetEntry | null; editing: boolean; autoFocus: boolean; listId: string | undefined; onEdit: () => void; onDelete: () => void; onConfirm: (p: SetPatch) => void }) {
  const p = formatSetParts(s);
  const [reps, setReps] = useState(p.reps);
  const [weight, setWeight] = useState(p.weight);
  const [err, setErr] = useState('');
  const [plates, setPlates] = useState(false);
  const bar = useBar(ex);
  const first = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (editing && autoFocus) first.current?.focus();
  }, [editing, autoFocus]);

  const submit = () => {
    const r = parseRepsInput(reps);
    const w = parseWeightInput(weight);
    if (r === null) return setErr('Reps: a number such as 12 or 8-10.');
    if (w === undefined) return setErr('Weight: a number such as 45 or 22.5.');
    setErr('');
    onConfirm({ ...r, weight: w });
  };
  const mark = { W: 'Warm-up', D: 'Drop set', E: 'Eccentric set' }[label] ?? `Set ${label}`;
  const key = (e: React.KeyboardEvent) => e.key === 'Enter' && submit();

  if (editing) {
    const typed = parseWeightInput(weight);
    const again = same && reps === '' && weight === '' ? formatSetParts(same) : null;
    const helped = again !== null || bar !== null;
    return (
      <>
        <div className={`set-row editing${helped ? ' helped' : ''}${s.kind === 'warmup' ? ' warm' : ''}`}>
          <span className={`mark${autoFocus ? ' cur' : ''}`} aria-label={mark}>{label}</span>
          <input ref={first} className="input num" inputMode="numeric" aria-label={`${mark} reps`} value={reps} onChange={(e) => setReps(e.target.value)} onKeyDown={key} />
          <input className="input num" inputMode="decimal" list={listId} aria-label={`${mark} weight in kilograms`} value={weight} onChange={(e) => setWeight(e.target.value)} onKeyDown={key} />
          <span className="acts"><button type="button" className="btn primary" aria-label={`Save ${mark}`} onClick={submit}><Icon name="check" size={20} /></button><button type="button" className="icon-btn plain" aria-label={`Delete ${mark}`} onClick={onDelete}><Icon name="trash" size={18} /></button></span>
        </div>
        {err && <p className="error" role="alert" style={{ margin: '0 0 6px 38px' }}>{err}</p>}
        {helped && (
          <div className="set-help">
            {again && same && (
              <button type="button" className="chip" aria-label={`Same as last time: ${[again.reps && `${again.reps} reps`, again.weight && `${again.weight} kilograms`].filter(Boolean).join(', ')}`} onClick={() => { setReps(again.reps); setWeight(again.weight); onConfirm({ reps: same.reps, repsMax: same.repsMax, approx: same.approx, weight: same.weight }); }}>
                <Icon name="again" size={16} /> Same as last <b>{[again.reps, again.weight].filter(Boolean).join(' × ')}</b>
              </button>
            )}
            {bar !== null && <button type="button" className="chip" onClick={() => setPlates(true)}><Icon name="dumbbell" size={16} /> {platesText(typed ?? null, bar) ?? 'Plates'}</button>}
          </div>
        )}
        {plates && <PlatesSheet ex={ex} initial={weight || (same?.weight != null ? String(same.weight) : '')} onClose={() => setPlates(false)} onUse={(kg) => { setWeight(kg); setPlates(false); }} />}
      </>
    );
  }
  return (
    <>
      <div className={`set-row${s.kind === 'warmup' ? ' warm' : ''}`}>
        <span className="mark" aria-label={mark}>{label}</span>
        <span className="reps">{p.reps || '–'}</span>
        <span className="wt">{p.weight || '–'}</span>
        <span className="acts">
          <button type="button" className="icon-btn plain" aria-label={`Edit ${mark}`} onClick={onEdit}><Icon name="pencil" size={18} /></button>
          <button type="button" className="icon-btn plain" aria-label={`Delete ${mark}`} onClick={onDelete}><Icon name="trash" size={18} /></button>
        </span>
      </div>
      {visibleNote(s.note) && <p className="set-note">{visibleNote(s.note)}</p>}
    </>
  );
}

/* --------------------------------------------------------------- repos */

function RestBar() {
  const rest = useRest();
  if (!rest) return null;
  const over = rest.left === 0;
  return (
    <div className={`rest${over ? ' over' : ''}`} role="timer" aria-label={over ? 'Rest is over' : 'Rest'}>
      {!over && <span className="fill" style={{ width: `${(rest.left / rest.total) * 100}%` }} />}
      <b>{over ? 'Go' : clock(rest.left)}</b>
      {!over && <button type="button" onClick={() => addRest(15)} aria-label="Add 15 seconds">+15 s</button>}
      <button type="button" onClick={stopRest}>{over ? 'OK' : 'Skip'}</button>
    </div>
  );
}

/* --------------------------------------------------------------- feuilles */

function AddSetSheet({ onClose, onPick }: { onClose: () => void; onPick: (t: SetType) => void }) {
  return (
    <Sheet title="Add a set" onClose={onClose}>
      <div className="stack">
        <button type="button" className="opt" onClick={() => onPick('warmup')}><b>W</b> Warm-up</button>
        <button type="button" className="opt" onClick={() => onPick('drop')}><b>D</b> Drop set</button>
        <button type="button" className="opt" onClick={() => onPick('eccentric')}><b>E</b> Eccentric focus</button>
        <button type="button" className="opt" onClick={() => onPick('work')}><b>#</b> Work set</button>
      </div>
    </Sheet>
  );
}

function NoteSheet({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (t: string) => void }) {
  const [t, setT] = useState(initial);
  return (
    <Sheet title="Note for next time" onClose={onClose}>
      <textarea className="input" aria-label="Note for next time" maxLength={500} value={t} onChange={(e) => setT(e.target.value)} />
      <button type="button" className="btn primary big" onClick={() => onSave(t)}>Save</button>
    </Sheet>
  );
}

const SETUP_SHORTCUTS = ['Seat', 'Back', 'Height', 'Handle', 'Pad'];

function SetupSheet({ ex, initial, onClose, onSave }: { ex: Exercise; initial: string; onClose: () => void; onSave: (t: string) => void }) {
  const [t, setT] = useState(initial);
  const add = (w: string) => setT((x) => (x.trim() ? `${x.trim()} · ${w} ` : `${w} `));
  return (
    <Sheet title={`${ex.name} setup`} onClose={onClose}>
      <input className="input" aria-label="Machine setup" maxLength={80} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave(t)} />
      <div className="chips">{SETUP_SHORTCUTS.map((w) => <button key={w} type="button" className="chip outline" onClick={() => add(w)}>+ {w}</button>)}</div>
      <button type="button" className="btn primary big" onClick={() => onSave(t)}>Save</button>
      {initial && <button type="button" className="btn big ghost danger" onClick={() => onSave('')}>Clear setup</button>}
    </Sheet>
  );
}

function OrSheet({ session, index, onClose, apply }: { session: Session; index: number; onClose: () => void; apply: (r: Result) => Promise<boolean> }) {
  const { data, repo, reload, toast } = useStore();
  const se = session.exercises[index]!;
  const [asDefault, setAsDefault] = useState(false);
  const [pick, setPick] = useState(false);
  const [refFor, setRefFor] = useState<Exercise | null>(null);
  const byId = new Map(data.exercises.map((e) => [e.id, e]));
  const playlist = data.playlists.find((p) => p.id === session.playlistId);

  const slot = playlist?.slots.find((s) => s.id === se.slotId);

  const use = async (to: string) => {
    if (!(await apply(swapExercise(session, index, to)))) return;
    if (asDefault && playlist && se.slotId) {
      const r = makeDefaultAlternative(playlist, se.slotId, to, nowISO());
      if (r.ok) {
        await repo.savePlaylist(r.playlist);
        await reload();
      }
    }
    onClose();
  };
  const addOption = async (e: Exercise) => {
    // l'alternative rejoint le créneau de la playlist ET cette séance
    if (playlist && se.slotId) {
      const r = addAlternative(playlist, data.exercises, se.slotId, e.id, nowISO());
      if (!r.ok) return toast(r.error, true);
      await repo.savePlaylist(r.playlist);
    }
    const next: Session = { ...session, exercises: session.exercises.map((x, k) => (k === index ? { ...x, options: [...x.options, e.id] } : x)) };
    await apply({ ok: true, session: next });
    await reload();
    setPick(false);
  };
  if (pick) return <ExercisePicker title="Add an alternative" exclude={[se.exerciseId, ...se.options, ...session.exercises.map((x) => x.exerciseId)]} onClose={() => setPick(false)} onPick={addOption} />;
  if (refFor && playlist && slot) {
    return (
      <ReferenceSheet
        ex={refFor}
        reference={slotReference(slot, refFor.id)}
        onClose={() => setRefFor(null)}
        onSave={async (sets, label) => {
          const r = setReference(playlist, slot.id, refFor.id, sets, label, nowISO());
          if (!r.ok) return toast(r.error, true);
          await repo.savePlaylist(r.playlist);
          await reload();
          setRefFor(null);
        }}
      />
    );
  }
  return (
    <Sheet title={`Replace ${byId.get(se.exerciseId)?.name ?? ''}`} onClose={onClose}>
      {se.options.length === 0 && <p className="muted" style={{ margin: 0 }}>No alternative yet.</p>}
      <div className="card flush divided">
        {se.options.map((id, i) => {
          const o = byId.get(id);
          if (!o) return null;
          const ref = slot ? slotReference(slot, id) : null;
          const editable = slot?.exerciseIds.includes(id);
          return (
            <div key={id} className="list-row">
              <ExerciseImage ex={o} />
              <span className="meta"><span className="name">{o.name}</span>{i === 0 && <><br /><span className="sub">Default</span></>}{ref && <ReferenceLine reference={ref} />}</span>
              {editable && <button type="button" className="icon-btn plain" aria-label={`Reference sets for ${o.name}`} onClick={() => setRefFor(o)}><Icon name="pencil" size={18} /></button>}
              <button type="button" className={`btn sm ${i === 0 ? 'primary' : ''}`} onClick={() => void use(id)}>Use</button>
            </div>
          );
        })}
      </div>
      {se.options.length > 0 && playlist && se.slotId && <label className="check"><input type="checkbox" checked={asDefault} onChange={(e) => setAsDefault(e.target.checked)} /> Make it the default</label>}
      <button type="button" className="btn big" onClick={() => setPick(true)}><Icon name="plus" size={18} /> Add an alternative</button>
    </Sheet>
  );
}
