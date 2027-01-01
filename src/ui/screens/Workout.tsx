import { dec, t, tn, type Key } from '../../i18n';
import { useEffect, useMemo, useRef, useState } from 'react';
import { setDefaultSetup } from '../../domain/exercise-editor';
import { formatReps, formatSetParts, setPrefix } from '../../domain/format';
import { liveRecord, sameAsLast, type LiveRecord } from '../../domain/live';
import { substitutes } from '../../domain/machine-taken';
import { HOME_GYM, dialOf, gymById, gymOf, hasAddOns, loadOf, sameEverywhere, usedWeights, viewFrom, type Gym } from '../../domain/gyms';
import { upTo } from '../../domain/insights';
import { compareSessions, lastHeavySets } from '../../domain/stats';
import { addAlternative, makeDefaultAlternative, promoteAlternative, setReference, slotReference } from '../../domain/playlist-editor';
import {
  addExercise,
  addTypedSet,
  afterCurrent,
  blankSets,
  correctExercise,
  currentExercise,
  editedSession,
  finishSession,
  goToExercise,
  moveExercise,
  moveSessionTo,
  removeExercise,
  removeSet,
  setExerciseNextTime,
  setExerciseSetup,
  replaceExercise,
  updateSet,
  type SetType,
} from '../../domain/session-builder';
import { clock, exerciseSeconds, logged, read, startSet, stopSet } from '../../domain/stopwatch';
import type { Exercise, Session, SessionExercise, SetEntry } from '../../domain/types';
import { CancelWorkout } from '../CancelWorkout';
import { ExerciseImage, RepsWeight, Sheet } from '../components';
import { Icon } from '../icons';
import { PlateOf } from '../PlaylistTag';
import { back, go, href } from '../router';
import { useStore } from '../store';
import { ExercisePicker } from '../Pickers';
import { parseRepsInput, parseWeightInput } from '../lib/inputs';
import { GymMenu } from '../GymMenu';
import { Studio } from '../Model3D';
import { barOf } from '../lib/bar';
import { BarLoader, BarSheet, DialWheel, FreeWeight, Keypad, RackWheel, RepsWheel, StackWheel } from '../Weights';
import { LightWeekNote } from '../LightWeek';
import { isLightWeek, lightTarget } from '../../domain/light-week';
import { RecordBanner } from '../Record';
import { ReferenceLine, ReferenceSheet } from '../Reference';
import { otherSide, type OtherSide } from '../../domain/one-side';
import { useReorder } from '../lib/reorder';
import { longDay, nowISO, todayISO } from '../lib/time';

type Result = { ok: true; session: Session } | { ok: false; error: string };

/** `editing` : une séance finie qu'on corrige. Chaque changement est enregistré aussitôt, sauf les cases encore vides. */
export function Workout({ id, editing = false }: { id: string; editing?: boolean }) {
  const store = useStore();
  const { data, commitSession, toast, repo, reload } = store;
  const saved = data.sessions.find((s) => s.id === id);
  const [draft, setDraft] = useState<Session | null>(null);
  const kept = useRef<Set<SetEntry>>(new Set());
  const session = useMemo(() => (editing && saved ? (draft ?? { ...saved, position: 0 }) : saved), [editing, saved, draft]);
  // une séance passée se lit avec les machines de sa salle, pas de celle d'aujourd'hui
  const there = editing && session ? (gymById(data.settings.gyms, gymOf(session)) ?? store.gym) : store.gym;
  const local = useMemo(() => (there === store.gym ? store.local : viewFrom(there, data.exercises, store.history)), [there, store.gym, store.local, data.exercises, store.history]);
  // tout ce qui compare des charges regarde la salle de la séance
  const history = useMemo(() => (session ? upTo(local.sessions, session).filter((s) => s.id !== session.id) : local.sessions), [local.sessions, session]);
  const [sheet, setSheet] = useState<null | 'note' | 'or' | 'setup' | 'finish' | 'list' | 'picker' | 'cancel' | 'date'>(null);
  const [record, setRecord] = useState<LiveRecord | null>(null);
  const byId = useMemo(() => new Map(local.exercises.map((e) => [e.id, e])), [local.exercises]);

  useEffect(() => {
    if (!editing && session && session.endedAt !== null) go('history', session.id);
  }, [session, editing]);

  if (!session || !saved || (editing && saved.endedAt === null && saved.source === 'app')) {
    return (
      <div className="screen no-nav">
        <h1 className="page-title">{t('Workout not found')}</h1>
        <a className="btn primary" href={href()}>{t('Back to home')}</a>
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
    if (!editing) {
      await commitSession(r.session);
      return true;
    }
    if (!draft) kept.current = blankSets(session);
    const e = editedSession(saved, r.session, nowISO(), kept.current);
    if (!e.ok) {
      toast(e.error, true);
      return false;
    }
    setDraft(r.session);
    // passer d'un exo à l'autre n'est pas une correction
    const changed = JSON.stringify([e.session.exercises, e.session.date, e.session.gym]) !== JSON.stringify([saved.exercises, saved.date, saved.gym]);
    if (changed) await commitSession(e.session);
    return true;
  };

  const leave = () => back(['history', session.id]);
  const add = async (e: Exercise) => {
    const at = afterCurrent(session);
    const r = addExercise(session, e.id, { at, setup: byId.get(e.id)?.defaultSetup ?? null });
    if (await apply(r.ok ? goToExercise(r.session, at) : r)) setSheet(null);
  };

  const goTo = (i: number) => void apply(goToExercise(session, i));

  const finish = async () => {
    const r = finishSession(session, nowISO());
    if (!r.ok) return toast(r.error, true);
    await commitSession(r.session); // une séance finie ouvre son récap (effet plus haut), une seule fois
    setSheet(null);
  };

  if (!se) {
    return (
      <div className="screen no-nav">
        <header className="top"><div className="topbar"><button type="button" className="icon-btn" aria-label={t('Back')} onClick={() => go()}><Icon name="back" /></button><h1><PlateOf session={session} />{session.title}</h1><span style={{ width: 44 }} /></div></header>
        <p className="muted">{t('This workout has no exercises.')}</p>
        <button type="button" className="btn primary big" onClick={() => setSheet('picker')}>{t('Add an exercise')}</button>
        <button type="button" className="btn big ghost danger" onClick={() => setSheet('cancel')}>{t('Cancel workout')}</button>
        {sheet === 'cancel' && <CancelWorkout session={session} onClose={() => setSheet(null)} onDone={() => go()} />}
        {sheet === 'picker' && <ExercisePicker title={t('Add an exercise')} onClose={() => setSheet(null)} onPick={add} />}
      </div>
    );
  }
  const ex = byId.get(se.exerciseId);
  const raw = data.exercises.find((e) => e.id === se.exerciseId);
  if (!ex || !raw) return <div className="screen no-nav"><p className="error">{t('Unknown exercise.')}</p></div>;

  const side = otherSide(raw, data.exercises);
  const flip = side && !session.exercises.some((e) => e.exerciseId === side.exercise.id) ? side : null;

  const here = lastHeavySets(history, ex.id, 3);
  const last = here ?? lastHeavySets(upTo(store.history, session).filter((s) => s.id !== session.id), ex.id, 3);
  const doneCount = (e: SessionExercise): number => e.sets.filter((x) => !isBlank(x)).length;
  const slot = data.playlists.find((p) => p.id === session.playlistId)?.slots.find((s) => s.id === se.slotId);
  const stored = slot ? slotReference(slot, ex.id) : null;
  // inutile d'afficher deux fois les mêmes séries quand la référence est aussi la dernière fois
  const values = (sets: readonly SetEntry[]): string => sets.filter((s) => s.kind === 'work').map((s) => `${s.reps}-${s.repsMax}-${s.weight}`).join('|');
  const reference = stored && !(stored.label === null && last && values(stored.sets) === values(last.sets)) ? stored : null;
  const away = last && !here ? store.data.sessions.find((s) => s.id === last.sessionId) : undefined;

  return (
    <div className="session">
      <Studio ex={ex}>
        <div className="over">
          <button type="button" className="icon-btn" aria-label={editing ? t('Back') : t('Back to home')} onClick={editing ? leave : () => back([''])}><Icon name="back" /></button>
          <span className="spring" />
          <button type="button" className="icon-btn" aria-label={t('Replace')} onClick={() => setSheet('or')}><Icon name="swap" /></button>
          <button type="button" className={`icon-btn${se.nextTime ? ' marked' : ''}`} aria-label={t('Note')} onClick={() => setSheet('note')}><Icon name="note" /></button>
          {!se.setup && <button type="button" className="icon-btn" aria-label={t('Setup')} onClick={() => setSheet('setup')}><Icon name="sliders" /></button>}
          {editing ? <button type="button" className="btn" onClick={leave}>{t('Done')}</button> : <button type="button" className="btn" onClick={() => setSheet('finish')}>{t('Finish')}</button>}
        </div>
        <div className="under">
          {!editing && data.settings.stopwatch && <Watch session={session} />}
          {editing && session.date && <button type="button" className="when" aria-label={t('Date: {0}. Change', longDay(session.date))} onClick={() => setSheet('date')}>{longDay(session.date)} <Icon name="pencil" size={16} /></button>}
          {!editing && session.startedAt === null && session.date && <span className="when">{longDay(session.date)}</span>}
        </div>
      </Studio>

      <div className="board">
        <div className="progress-row">
        <Progress
          steps={session.exercises.map((e, i) => ({ id: e.exerciseId, name: byId.get(e.exerciseId)?.name ?? '', state: i === index ? 'cur' : doneCount(e) > 0 ? 'done' : '' }))}
          onPick={goTo}
          onMove={(from, to) => apply(moveExercise(session, from, to))}
        />
        <button type="button" className="add-ex" aria-label={t('Add an exercise')} onClick={() => setSheet('picker')}><Icon name="plus" size={20} /></button>
        </div>
        <div className="title-row">
          <h1><a href={href('exercises', ex.id)}>{ex.name}</a></h1>
          <button type="button" className="count" aria-label={t('Exercise {0} of {1}. See the list', index + 1, n)} onClick={() => setSheet('list')}>{index + 1}/{n}<Icon name="fold" size={16} /></button>
        </div>
        <div className="meta-row">
          {last && last.sets.length > 0 ? (
            <div className="last" aria-label={t('Last time')}><span>{away ? gymName(data.settings.gyms.list, away) : t('Last')}</span>{last.sets.map((s, i) => <RepsWeight key={i} s={s} />)}</div>
          ) : <span />}
          {editing ? <GymMenu of={there} onPick={(g) => void apply({ ok: true, session: { ...session, gym: g } })} /> : <GymMenu />}
        </div>
        {reference && <div className="last ref" aria-label={t('Reference')}><span>{t('Ref')}</span><ReferenceLine reference={reference} /></div>}
        {se.setup && <button type="button" className="setup-line" onClick={() => setSheet('setup')} aria-label={t('Machine setup: {0}. Edit', se.setup)}><Icon name="sliders" size={18} />{se.setup}</button>}
        {!editing && se.nextTime && (
          <div className="nudge" role="note">
            <Icon name="note" size={18} />
            <span style={{ flex: 1 }}>{se.nextTime}</span>
            <button type="button" className="link" style={{ color: 'inherit' }} onClick={() => void apply(setExerciseNextTime(session, index, ''))}>{t('Got it')}</button>
          </div>
        )}
        {!editing && <LightWeekNote exerciseId={ex.id} date={session.date} />}

        <Sets
          editing={editing}
          key={`${session.id}-${index}-${ex.id}`}
          session={session}
          index={index}
          ex={ex}
          se={se}
          history={history}
          apply={apply}
          onRecord={setRecord}
          next={index === n - 1 ? editing ? { label: t('Done'), go: leave } : { label: t('Finish workout'), go: () => setSheet('finish') } : { label: t('Next exercise'), go: () => goTo(index + 1) }}
        />
      </div>

      {record && <RecordBanner record={record} name={ex.name} onClose={() => setRecord(null)} />}
      {sheet === 'note' && <NoteSheet initial={se.nextTime ?? ''} onClose={() => setSheet(null)} onSave={async (text) => { if (await apply(setExerciseNextTime(session, index, text))) { setSheet(null); toast(text.trim() ? t('Note saved for next time') : t('Note removed')); } }} />}
      {sheet === 'setup' && (
        <SetupSheet
          ex={ex}
          initial={se.setup ?? ''}
          onClose={() => setSheet(null)}
          onSave={async (text) => {
            const clean = setDefaultSetup(raw, text.trim() === '' ? null : text);
            if (!clean.ok) return toast(clean.error, true);
            if (await apply(setExerciseSetup(session, index, clean.exercise.defaultSetup))) {
              // ailleurs, le réglage se retrouve dans la dernière séance faite là-bas : celui de la première salle ne bouge pas
              if (!editing && (store.gym.id === HOME_GYM || sameEverywhere(raw))) {
                await repo.upsertExercise(clean.exercise);
                await reload();
              }
              setSheet(null);
            }
          }}
        />
      )}
      {sheet === 'date' && <DateSheet initial={session.date ?? todayISO()} onClose={() => setSheet(null)} onSave={async (d) => { if (await apply(moveSessionTo(session, d, todayISO()))) setSheet(null); }} />}
      {sheet === 'or' && editing && (
        <ExercisePicker
          title={t('Replace {0}', ex.name)}
          exclude={session.exercises.map((e) => e.exerciseId)}
          near={ex.muscle}
          extra={flip && <button type="button" className="btn" onClick={async () => {
            if (flip.isNew) { await repo.upsertExercise(flip.exercise); await reload(); }
            if (await apply(correctExercise(session, index, flip.exercise.id, flip.exercise.defaultSetup))) setSheet(null);
          }}><Icon name="swap" size={18} /> {sideLabel(flip)}</button>}
          onClose={() => setSheet(null)}
          onPick={async (e) => { if (await apply(correctExercise(session, index, e.id, byId.get(e.id)?.defaultSetup ?? null))) setSheet(null); }}
        />
      )}
      {sheet === 'or' && !editing && <OrSheet session={session} index={index} onClose={() => setSheet(null)} apply={apply} />}
      {sheet === 'picker' && (
        <ExercisePicker
          title={t('Add an exercise')}
          exclude={session.exercises.flatMap((e) => [e.exerciseId, ...e.options])}
          onClose={() => setSheet(null)}
          onPick={add}
        />
      )}
      {sheet === 'list' && (
        <Sheet title={session.title} onClose={() => setSheet(null)}>
          <div className="pile">
            {session.exercises.map((e, i) => {
              const x = byId.get(e.exerciseId);
              const done = doneCount(e);
              return (
                <div key={i} className={`slab-row${done > 0 || i === index ? '' : ' pale'}`}>
                  <button type="button" className="slab-main" aria-current={i === index || undefined} onClick={() => { goTo(i); setSheet(null); }}><span className="name">{x?.name}</span><span className="sub">{[tn(done, '{0} set', '{0} sets'), exerciseSeconds(e.sets)].filter((v) => v !== null).map((v) => (typeof v === 'number' ? clock(v) : v)).join(' · ')}</span></button>
                  <button type="button" className="slab-act" aria-label={t('Remove {0}', x?.name ?? t('exercise'))} onClick={() => void apply(removeExercise(session, i))}><Icon name="trash" size={18} /></button>
                </div>
              );
            })}
          </div>
          <button type="button" className="btn big" onClick={() => setSheet('picker')}><Icon name="plus" size={18} /> {t('Add an exercise')}</button>
        </Sheet>
      )}
      {sheet === 'finish' && (
        <Sheet title={t('Finish workout')} onClose={() => setSheet(null)}>
          <p className="muted" style={{ margin: 0 }}>{session.exercises.reduce((n2, e) => n2 + doneCount(e), 0)} {t('sets logged. Empty sets and untouched exercises are left out.')}</p>
          <button type="button" className="btn primary big" onClick={finish}>{t('Finish workout')}</button>
          <button type="button" className="btn big danger" onClick={() => setSheet('cancel')}>{t('Cancel workout')}</button>
        </Sheet>
      )}
      {sheet === 'cancel' && <CancelWorkout session={session} onClose={() => setSheet(null)} onDone={() => go()} />}
    </div>
  );
}

/** Un trait par exo : toucher pour y aller, maintenir puis glisser pour changer l'ordre. */
function Progress({ steps, onPick, onMove }: { steps: { id: string; name: string; state: string }[]; onPick: (i: number) => void; onMove: (from: number, to: number) => Promise<unknown> }) {
  // un vieux carnet peut avoir deux fois le même exo
  const ids = steps.map((s, i) => `${s.id}#${steps.slice(0, i).filter((x) => x.id === s.id).length}`);
  const drag = useReorder(ids, (id, to) => onMove(ids.indexOf(id), to), 'x');
  return (
    <>
      <div className="progress" role="tablist" aria-label={t('Exercises')} ref={drag.list}>
        {steps.map((s, i) => {
          const row = drag.row(i);
          return <button key={i} {...row} type="button" role="tab" aria-selected={s.state === 'cur'} aria-label={t('Exercise {0}: {1}', i + 1, s.name)} className={`${row.className} ${s.state}`} onClick={() => onPick(i)} />;
        })}
      </div>
      {drag.held && <div className="moving" aria-live="polite"><span>{drag.held.to + 1}. {steps[drag.held.from]?.name}</span></div>}
    </>
  );
}

/** Ce qu'on obtient en changeant de côté : « One arm », « Both legs »… */
export const sideLabel = ({ one, limb }: Pick<OtherSide, 'one' | 'limb'>): string => (limb === 'arm' ? (one ? t('One arm') : t('Both arms')) : one ? t('One leg') : t('Both legs'));

const gymName = (list: readonly Gym[], s: Session): string => list.find((g) => g.id === gymOf(s))?.name ?? t('Other gym');

/* --------------------------------------------------------------- séries */

const isBlank = (s: SetEntry): boolean => s.weight === null && s.reps === null;

/** Nom d'une série : « Série 2 », « Échauffement », « Drop set »… */
function setNames(sets: readonly SetEntry[]): { mark: string; name: string }[] {
  let n = 0;
  return sets.map((s) => {
    const p = setPrefix(s);
    if (p === null) return { mark: '', name: t('Set {0}', ++n) };
    return { mark: p, name: { W: t('Warm-up'), D: t('Drop set'), E: t('Eccentric set') }[p] };
  });
}

function Sets({ editing, session, index, ex, se, history, apply, onRecord, next }: { editing: boolean; session: Session; index: number; ex: Exercise; se: SessionExercise; history: Session[]; apply: (r: Result) => Promise<boolean>; onRecord: (r: LiveRecord) => void; next: { label: string; go: () => void } }) {
  const { data, gym, history: everywhere } = useStore();
  const [picked, setPicked] = useState<number | null>(null);
  const [adding, setAdding] = useState(false);
  const [more, setMore] = useState(0);
  const row = useRef<HTMLDivElement>(null);
  // les séries prévues, autant que la dernière fois et trois au plus (moitié moins en semaine légère) : elles n'entrent dans la séance qu'une fois faites
  const done = se.sets.filter(planned).length;
  const light = session.date !== null && isLightWeek(data.plan, session.date) ? lightTarget(everywhere, data.plan, ex.id) : null;
  const usual = session.endedAt === null || se.sets.length === 0 ? (light?.sets ?? workSets(history, ex.id)) : done;
  const ahead = Math.max(0, usual + more - done);
  const sets = useMemo(() => [...se.sets, ...PLANNED.slice(0, ahead)], [se.sets, ahead]);
  const real = se.sets.length;
  const keys = useStableKeys(se.sets);
  const names = setNames(sets);
  const firstBlank = sets.findIndex(isBlank);
  const chosen = picked === null ? -1 : keys.indexOf(picked);
  const at = chosen >= 0 ? chosen : firstBlank;

  useEffect(() => {
    row.current?.querySelector('.cur')?.scrollIntoView?.({ block: 'nearest', inline: 'center' });
  }, [at, sets.length]);

  const timed = !editing && data.settings.stopwatch && session.startedAt !== null;
  const running = timed && session.timer?.phase === 'set' && session.timer.exerciseId === ex.id;

  /** Valide une série : elle est enregistrée avec sa durée, le repos part, un record se fête. */
  const save = async (i: number, patch: SetPatch): Promise<void> => {
    const wasBlank = isBlank(sets[i]!);
    const base = i < real ? { ok: true as const, session } : addTypedSet(session, index, 'work');
    const u = base.ok ? updateSet(base.session, index, i, patch) : base;
    const r = u.ok && timed && wasBlank && !isBlank(u.session.exercises[index]!.sets[i]!) ? { ok: true as const, session: logged(u.session, index, i, nowISO()) } : u;
    if (!(await apply(r)) || !r.ok) return;
    setPicked(null);
    if (editing && i >= real && real > 0) setMore(Math.max(0, more - 1)); // la série ajoutée est faite
    if (editing) return; // pas de fête sur une séance passée
    const best = liveRecord(history, r.session, index, i);
    if (best) onRecord(best);
  };
  const remove = (i: number): void => {
    setPicked(null);
    if (i >= real) return setMore(more - 1);
    if (!editing && more > 0 && planned(sets[i]!) && !isBlank(sets[i]!)) setMore(more - 1); // une série en plus ne revient pas, vide
    void apply(removeSet(session, index, i));
  };
  /** Quitter la série sans rien enregistrer : une série rouverte se referme, une série ajoutée s'en va. */
  const leave = at < 0 ? null
    : !isBlank(sets[at]!) ? () => setPicked(null)
    : at >= real ? (more > 0 ? () => remove(at) : null)
    : sets[at]!.note === null ? () => remove(at) : null;
  const add = (type: SetType): void => {
    setAdding(false);
    setPicked(null);
    if (type === 'work') setMore(done + ahead + 1 - usual);
    else void apply(addTypedSet(session, index, type));
  };

  return (
    <>
      <div className="set-chips" role="group" aria-label={t('Sets')} ref={row}>
        {se.sets.length === 0 && <button type="button" className="set-chip warm" onClick={() => add('warmup')}><Icon name="plus" size={16} />{t('Warm-up')}</button>}
        {sets.map((s, i) => {
          const p = formatSetParts(s);
          const done = !isBlank(s);
          const text = [p.reps, p.weight].filter(Boolean).join(' × ');
          return (
            <button key={i} type="button" disabled={i > real && i !== at} aria-pressed={i === at} aria-label={done ? `${names[i]!.name}: ${text}` : names[i]!.name} className={`set-chip${i === at ? ' cur' : done ? ' done' : ''}${done && p.reps && p.reps.length > 2 ? ' long' : ''}`} onClick={() => setPicked(keys[i] ?? null)}>
              {done ? <>{names[i]!.mark && <small>{names[i]!.mark}</small>}{text}</> : names[i]!.name}
            </button>
          );
        })}
        <button type="button" className="set-chip more" aria-label={t('Add set')} onClick={() => setAdding(true)}><Icon name="plus" size={18} /></button>
      </div>

      {at >= 0 ? (
        <SetEditor
          key={`${keys[at] ?? `p${at}`}-${gym.id}`}
          ex={ex}
          set={sets[at]!}
          name={names[at]!.name}
          start={startValues(sets, at, history, ex)}
          used={usedWeights([...history, session], ex.id)}
          onSave={(patch) => void save(at, patch)}
          onDelete={isBlank(sets[at]!) ? null : () => remove(at)}
          onLeave={leave}
          addOns={hasAddOns(ex, gym)}
          watch={timed && isBlank(sets[at]!) ? { running, toggle: () => void apply({ ok: true, session: running ? stopSet(session, nowISO()) : startSet(session, index, nowISO()) }) } : null}
        />
      ) : (
        <div className="cta">
          <button type="button" className="btn big" onClick={() => add('work')}><Icon name="plus" size={18} /> {t('Set|one')}</button>
          <button type="button" className="btn primary big" onClick={next.go}>{next.label}</button>
        </div>
      )}
      {adding && <AddSetSheet onClose={() => setAdding(false)} onPick={add} remove={at >= 0 && isBlank(sets[at]!) ? { name: names[at]!.name, go: () => { setAdding(false); remove(at); } } : null} />}
    </>
  );
}

/** Au-delà, on ajoute une série d'un toucher : mieux que des séries en trop à l'écran. */
const MOST = 3;
/** Une dégressive prolonge une série, elle n'en prend pas la place. */
const planned = (s: SetEntry): boolean => s.kind === 'work' && !s.drop;
const PLANNED: readonly SetEntry[] = Array.from({ length: 50 }, () => ({ kind: 'work', reps: null, repsMax: null, approx: false, weight: null, drop: false, tags: [], note: null }));

/** Combien de séries de travail la dernière fois, sur cet exo ; 3 la première fois. */
function workSets(history: readonly Session[], exerciseId: string): number {
  const last = [...history].sort(compareSessions).filter((s) => s.exercises.some((e) => e.exerciseId === exerciseId && e.sets.some((x) => planned(x) && !isBlank(x)))).at(-1);
  return last ? Math.min(MOST, last.exercises.filter((e) => e.exerciseId === exerciseId).flatMap((e) => e.sets).filter((x) => planned(x) && !isBlank(x)).length) : MOST;
}

/** De quoi partir : la série elle-même, celle de la dernière fois, ou celle qu'on vient de faire si on a changé de poids aujourd'hui. */
function startValues(sets: readonly SetEntry[], i: number, history: readonly Session[], ex: Exercise): SetEntry | null {
  const s = sets[i]!;
  if (!isBlank(s)) return s;
  const type = setPrefix(s);
  if (type === 'W') return null; // un échauffement se choisit au ressenti : aucun poids proposé
  const before = sets.slice(0, i).filter((x) => setPrefix(x) === type && !isBlank(x)).at(-1) ?? null;
  const same = sameAsLast(history, ex.id, sets, i);
  if (!before) return same;
  const then = sameAsLast(history, ex.id, sets, sets.indexOf(before));
  return same && then && then.weight === before.weight ? same : before;
}

/** Reps et poids de la série en cours, notés comme la machine se charge : pile, barre et disques, haltères ou poids libre. */
function SetEditor({ ex, set, name, start, used, addOns, watch, onSave, onDelete, onLeave }: { ex: Exercise; set: SetEntry; name: string; start: SetEntry | null; used: number[]; addOns: boolean; watch: { running: boolean; toggle: () => void } | null; onSave: (p: SetPatch) => void; onDelete: (() => void) | null; onLeave: (() => void) | null }) {
  const { data, saveSettings, toast } = useStore();
  const load = loadOf(ex);
  const dial = dialOf(ex);
  const steps = ex.weightSteps;
  const warm = set.kind === 'warmup';
  const goal = warm ? null : ex.goalKg;
  const bar = barOf(ex, data.settings.bars) ?? data.settings.bars.machine ?? 0;
  const [reps, setReps] = useState(() => (start ? formatSetParts(start).reps : '10') || (isBlank(set) ? '10' : ''));
  const [weight, setWeight] = useState(() => {
    if (start?.weight != null) return dec(start.weight);
    if (!isBlank(set) || warm) return '';
    if (steps) return dec(steps[Math.min(3, steps.length - 1)]!);
    return load === 'discs' && bar > 0 ? dec(bar) : '';
  });
  const [typing, setTyping] = useState<'reps' | 'weight' | null>(null);
  const [barSheet, setBarSheet] = useState(false);

  const r = parseRepsInput(reps);
  const w = parseWeightInput(weight);
  const kg = w ?? null;
  const text = [reps, kg !== null && kg > 0 ? dec(kg) : ''].filter(Boolean).join(' × ');
  const submit = (): void => {
    if (r === null) return toast(t('Reps: a number such as 12 or 8-10.'), true);
    if (w === undefined) return toast(t('Weight: a number such as 45 or 22.5.'), true);
    if (r.reps === null && w === null) return toast(t('Check the numbers.'), true);
    onSave({ ...r, weight: w === 0 ? null : w });
  };
  const pickKg = (n: number): void => setWeight(n > 0 ? dec(n) : '');
  // ce qu'il y avait avant d'ouvrir le clavier : on y revient si on le referme sans valider
  const before = useRef({ reps, weight });
  const type = (f: 'reps' | 'weight') => (): void => { before.current = { reps, weight }; setTyping(f); };
  const undo = typing ? () => { setReps(before.current.reps); setWeight(before.current.weight); setTyping(null); } : onLeave;

  return (
    <>
      <div className={`work ${typing ? 'typing' : `${dial}-mode${dial === 'stack' || dial === 'typed' ? '' : ' wide'}`}`} role="group" aria-label={name}>
        {typing ? (
          <Keypad reps={reps} weight={weight} field={typing} onReps={setReps} onWeight={setWeight} onField={setTyping} onDone={submit} />
        ) : (
          <>
            <RepsWheel value={r ?? { reps: null, repsMax: null, approx: false }} onChange={(v) => setReps(formatReps(v.reps, v.repsMax, v.approx))} onType={type('reps')} />
            {dial === 'stack' ? (
              <StackWheel addOns={addOns} steps={steps!} value={kg} goal={goal} onChange={pickKg} onType={type('weight')} />
            ) : dial === 'rack' ? (
              <RackWheel steps={steps!} value={kg} goal={goal} onChange={pickKg} onType={type('weight')} />
            ) : dial === 'dial' ? (
              <DialWheel steps={steps!} value={kg} goal={goal} onChange={pickKg} onType={type('weight')} />
            ) : dial === 'discs' ? (
              <BarLoader total={kg} bar={bar} sled={ex.equipment === 'machine'} goal={goal} onChange={pickKg} onType={type('weight')} onBar={() => setBarSheet(true)} />
            ) : (
              <FreeWeight value={kg} plates={ex.equipment === 'cable'} used={warm ? [] : used} goal={goal} empty={ex.bodyweight ? t('Bodyweight|free') : t('Weight|field')} onChange={pickKg} onType={type('weight')} />
            )}
          </>
        )}
      </div>
      <div className="cta">
        {undo && <button type="button" className="btn big square" aria-label={t('Go back without saving')} onClick={undo}><Icon name="back" /></button>}
        {onDelete && !typing && <button type="button" className="btn big square" aria-label={t('Delete {0}', name)} onClick={onDelete}><Icon name="trash" /></button>}
        {watch && !typing && <button type="button" className={`btn big square watch-btn${watch.running ? ' on' : ''}`} aria-label={watch.running ? t('Stop the set') : t('Start the set')} onClick={watch.toggle}><Icon name={watch.running ? 'stop' : 'play'} /></button>}
        <button type="button" className="btn primary big" onClick={submit}>{isBlank(set) ? t('Log|set') : t('Save')} {text}{kg === null || kg === 0 ? ` ${t('reps')}` : ''}</button>
      </div>
      {barSheet && <BarSheet bar={bar} onClose={() => setBarSheet(false)} onPick={(b) => { setBarSheet(false); void saveSettings({ bars: { ...data.settings.bars, [ex.equipment ?? 'barbell']: b } }); if (kg !== null) pickKg(Math.max(b, kg - bar + b)); }} />}
    </>
  );
}

type SetPatch = { reps: number | null; repsMax: number | null; approx: boolean; weight: number | null };

/**
 * Une clé par série qui la suit quand une autre est ajoutée ou supprimée : ce qu'on est en train
 * de régler pour une série ne passe jamais dans une autre.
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

/* --------------------------------------------------------------- chronomètre */

/** La série et son repos, à la seconde ; l'heure de départ est dans la séance, il reprend donc où il en est. */
function Watch({ session }: { session: Session }) {
  const [, tick] = useState(0);
  const on = session.timer !== undefined;
  useEffect(() => {
    if (!on) return;
    const every = setInterval(() => tick((n) => n + 1), 500);
    return () => clearInterval(every);
  }, [on]);
  const r = read(session, nowISO());
  if (!r) return null;
  const cells: [Key, number | null][] = r.running
    ? [['Set|timer', r.work], ['Exercise|timer', r.exercise]]
    : [['Set|timer', r.work], ['Rest', r.rest], ['Exercise|timer', r.exercise]];
  return (
    <div className={`watch${r.running ? ' on' : ''}`} role="timer" aria-label={t('Stopwatch')}>
      {cells.map(([k, v]) => v !== null && <span key={k}><small>{t(k)}</small> <b>{clock(v)}</b></span>)}
    </div>
  );
}

/* --------------------------------------------------------------- feuilles */

function AddSetSheet({ onClose, onPick, remove }: { onClose: () => void; onPick: (t: SetType) => void; remove: { name: string; go: () => void } | null }) {
  return (
    <Sheet title={t('Add a set')} onClose={onClose}>
      <div className="stack">
        <button type="button" className="opt" onClick={() => onPick('warmup')}><b>W</b> {t('Warm-up')}</button>
        <button type="button" className="opt" onClick={() => onPick('drop')}><b>D</b> {t('Drop set')}</button>
        <button type="button" className="opt" onClick={() => onPick('eccentric')}><b>E</b> {t('Eccentric focus')}</button>
        <button type="button" className="opt" onClick={() => onPick('work')}><b>#</b> {t('Work set')}</button>
      </div>
      {remove && <button type="button" className="btn big ghost danger" onClick={remove.go}>{t('Delete {0}', remove.name)}</button>}
    </Sheet>
  );
}

function DateSheet({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (d: string) => void }) {
  const [date, setDate] = useState(initial);
  return (
    <Sheet title={t('Date')} onClose={onClose}>
      <input className="input" type="date" aria-label={t('Date')} value={date} max={todayISO()} onChange={(e) => setDate(e.target.value)} />
      <button type="button" className="btn primary big" onClick={() => onSave(date)}>{t('Save')}</button>
    </Sheet>
  );
}

function NoteSheet({ initial, onClose, onSave }: { initial: string; onClose: () => void; onSave: (t: string) => void }) {
  const [text, setT] = useState(initial);
  return (
    <Sheet title={t('Note for next time')} onClose={onClose}>
      <textarea className="input" aria-label={t('Note for next time')} maxLength={500} value={text} onChange={(e) => setT(e.target.value)} />
      <button type="button" className="btn primary big" onClick={() => onSave(text)}>{t('Save')}</button>
    </Sheet>
  );
}

export const SETUP_SHORTCUTS: readonly Key[] = ['Seat|pad', 'Back|pad', 'Height|pad', 'Handle|pad', 'Pad|pad'];

function SetupSheet({ ex, initial, onClose, onSave }: { ex: Exercise; initial: string; onClose: () => void; onSave: (t: string) => void }) {
  const [text, setT] = useState(initial);
  const add = (w: string) => setT((x) => (x.trim() ? `${x.trim()} · ${w} ` : `${w} `));
  return (
    <Sheet title={t('{0} setup', ex.name)} onClose={onClose}>
      <input className="input" aria-label={t('Machine setup')} maxLength={80} value={text} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave(text)} />
      <div className="chips">{SETUP_SHORTCUTS.map((k) => t(k)).map((w) => <button key={w} type="button" className="chip outline" onClick={() => add(w)}>+ {w}</button>)}</div>
      <button type="button" className="btn primary big" onClick={() => onSave(text)}>{t('Save')}</button>
      {initial && <button type="button" className="btn big ghost danger" onClick={() => onSave('')}>{t('Clear setup')}</button>}
    </Sheet>
  );
}

function OrSheet({ session, index, onClose, apply }: { session: Session; index: number; onClose: () => void; apply: (r: Result) => Promise<boolean> }) {
  const { data, local, repo, reload, toast } = useStore();
  const history = local.sessions;
  const se = session.exercises[index]!;
  const [asDefault, setAsDefault] = useState(false);
  const [pick, setPick] = useState(false);
  const [refFor, setRefFor] = useState<Exercise | null>(null);
  const byId = new Map(local.exercises.map((e) => [e.id, e]));
  const playlist = data.playlists.find((p) => p.id === session.playlistId);

  const slot = playlist?.slots.find((s) => s.id === se.slotId);
  const cur = byId.get(se.exerciseId);
  const others = session.exercises.map((x) => x.exerciseId);
  const side = cur ? otherSide(data.exercises.find((e) => e.id === cur.id)!, data.exercises) : null;
  const flip = side && !others.includes(side.exercise.id) ? side : null;
  const options = se.options.filter((id) => !others.includes(id) && id !== flip?.exercise.id);
  const same = useMemo(() => (cur ? substitutes(cur, data.exercises, history, [...others, ...se.options]) : []), [cur, data.exercises, history, se.options, others.join()]);

  const use = async (to: string) => {
    if (!(await apply(replaceExercise(session, index, to, byId.get(to)?.defaultSetup ?? null)))) return;
    if (asDefault && playlist && se.slotId) {
      const r = makeDefaultAlternative(playlist, se.slotId, to, nowISO());
      if (r.ok) {
        await repo.savePlaylist(r.playlist);
        await reload();
      }
    }
    onClose();
  };
  /** Un seul côté, ou les deux : la variante entre au dictionnaire la première fois. */
  const turn = async ({ exercise: to, isNew }: OtherSide) => {
    if (isNew) await repo.upsertExercise(to);
    if (await apply(replaceExercise(session, index, to.id, to.defaultSetup)) && asDefault && playlist && slot) {
      const all = isNew ? [...data.exercises, to] : data.exercises;
      const a = slot.exerciseIds.includes(to.id) ? { ok: true as const, playlist } : addAlternative(playlist, all, slot.id, to.id, nowISO());
      const r = a.ok ? promoteAlternative(a.playlist, slot.id, to.id, nowISO()) : a;
      if (r.ok) await repo.savePlaylist(r.playlist);
      else toast(r.error, true);
    }
    await reload();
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
  if (pick) return <ExercisePicker title={t('Add an alternative')} near={cur?.muscle} exclude={[se.exerciseId, ...se.options, ...session.exercises.map((x) => x.exerciseId)]} onClose={() => setPick(false)} onPick={addOption} />;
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
    <Sheet title={t('Replace {0}', byId.get(se.exerciseId)?.name ?? '')} onClose={onClose}>
      {options.length > 0 && <div className="card flush divided">
        {options.map((id, i) => {
          const o = byId.get(id);
          if (!o) return null;
          const ref = slot ? slotReference(slot, id) : null;
          const editable = slot?.exerciseIds.includes(id);
          return (
            <div key={id} className="list-row">
              <ExerciseImage ex={o} />
              <span className="meta"><span className="name">{o.name}</span>{i === 0 && <><br /><span className="sub">{t('Default')}</span></>}{ref && <ReferenceLine reference={ref} />}</span>
              {editable && <button type="button" className="icon-btn plain" aria-label={t('Reference sets for {0}', o.name)} onClick={() => setRefFor(o)}><Icon name="pencil" size={18} /></button>}
              <button type="button" className={`btn sm ${i === 0 ? 'primary' : ''}`} aria-label={t('Use {0}', o.name)} onClick={() => void use(id)}>{t('Use')}</button>
            </div>
          );
        })}
      </div>}
      {flip && (
        <div className="card flush"><div className="list-row">
          <ExerciseImage ex={flip.exercise} />
          <span className="meta"><span className="name">{sideLabel(flip)}</span><br /><span className="sub">{flip.exercise.name}</span></span>
          <button type="button" className="btn sm primary" aria-label={t('Use {0}', flip.exercise.name)} onClick={() => void turn(flip)}>{t('Use')}</button>
        </div></div>
      )}
      {(options.length > 0 || flip) && playlist && slot && <label className="check"><input type="checkbox" checked={asDefault} onChange={(e) => setAsDefault(e.target.checked)} /> {t('Make it the default')}</label>}
      {same.length > 0 && (
        <section aria-label={t('Same muscle')}>
          <h3 className="section-title">{t('Same muscle')}</h3>
          <div className="card flush divided">
            {same.map(({ exercise: o, last }) => (
              <div key={o.id} className="list-row">
                <ExerciseImage ex={o} />
                <span className="meta"><span className="name">{o.name}</span><br />{last ? <span className="last-sets">{last.sets.map((s, i) => <RepsWeight key={i} s={s} />)}</span> : <span className="sub">{t('Never done')}</span>}</span>
                <button type="button" className="btn sm" aria-label={t('Use {0}', o.name)} onClick={() => void use(o.id)}>{t('Use')}</button>
              </div>
            ))}
          </div>
        </section>
      )}
      <button type="button" className="btn big" onClick={() => setPick(true)}><Icon name="plus" size={18} /> {t('Add an alternative')}</button>
    </Sheet>
  );
}
