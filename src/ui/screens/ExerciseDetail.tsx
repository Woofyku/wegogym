import { useMemo, useState } from 'react';
import { setDefaultSetup } from '../../domain/exercise-editor';
import { exerciseDescription } from '../../domain/library-info';
import { equipmentLabel, formatWeight, muscleLabel } from '../../domain/format';
import { setGoal, goalProgress, goalSteps } from '../../domain/goals';
import { exerciseSeries } from '../../domain/insights';
import { bests, roundHalf } from '../../domain/live';
import { addSlot } from '../../domain/playlist-editor';
import { nextStep, prevStep, nearestStep } from '../../domain/weights';
import { ConfirmSheet, ExerciseImage, RepsWeight, Segments, Sheet } from '../components';
import { LadderChart } from '../Chart';
import { Model3D } from '../Model3D';
import { Icon } from '../icons';
import { back, go, href } from '../router';
import { useStore } from '../store';
import { dayMonth, nowISO } from '../lib/time';
import { ExerciseForm } from './Exercises';

export function ExerciseDetail({ id }: { id: string }) {
  const { data, history, repo, reload, toast } = useStore();
  const ex = data.exercises.find((e) => e.id === id);
  const [sheet, setSheet] = useState<null | 'goal' | 'setup' | 'playlist' | 'edit' | 'delete'>(null);
  const [how, setHow] = useState(false);
  const series = useMemo(() => exerciseSeries(history, id), [history, id]);
  const [selected, setSelected] = useState<string | null>(null);
  if (!ex) return <div className="screen"><h1 className="page-title">Exercise not found</h1><a className="btn primary" href={href('exercises')}>Back to exercises</a></div>;

  const steps = goalSteps(ex, history);
  const prog = goalProgress(ex, history);
  const lastPoint = [...series.points].reverse().find((p) => p.topWeight !== null);
  const pick = series.points.find((p) => p.sessionId === (selected ?? lastPoint?.sessionId));
  const pickSession = pick ? history.find((s) => s.id === pick.sessionId) : undefined;
  const pickSets = pickSession?.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets).filter((s) => s.kind === 'work') ?? [];
  const nextKg = prog && ex.weightSteps ? ex.weightSteps.find((w) => w > (prog.bestKg ?? 0) + 0.05 && w <= prog.goalKg + 0.05) : undefined;
  const description = exerciseDescription(ex);
  const best = bests(history.flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets)));

  return (
    <div className="screen">
      <header className="top">
        <div className="topbar">
          <button type="button" className="icon-btn" aria-label="Back" onClick={() => back(['exercises'])}><Icon name="back" /></button>
          <button type="button" className="icon-btn" aria-label="Edit" onClick={() => setSheet('edit')}><Icon name="pencil" size={18} /></button>
        </div>
        {ex.imageId === null ? <Model3D ex={ex} /> : <ExerciseImage ex={ex} hero />}
        <h1 className="page-title">{ex.name}</h1>
        <div className="chips">
          {ex.muscle && <span className="chip on">{muscleLabel(ex.muscle)}</span>}
          {ex.secondary.map((m) => <span key={m} className="chip">{muscleLabel(m)}</span>)}
          <span className="chip">{equipmentLabel(ex.equipment)}</span>
          {ex.defaultSetup ? (
            <button type="button" className="chip" onClick={() => setSheet('setup')}>{ex.defaultSetup} <Icon name="pencil" size={14} /></button>
          ) : (
            <button type="button" className="chip dashed" onClick={() => setSheet('setup')}><Icon name="plus" size={14} /> Setup</button>
          )}
        </div>
      </header>

      <section className="card" aria-label="Goal">
        <div className="row between" style={{ marginBottom: 10 }}>
          <h2 className="sep-title">Goal</h2>
          {prog ? (
            <span className="row" style={{ gap: 10 }}>
              <span><span className="wt" style={{ fontSize: 22 }}>{formatWeight(prog.bestKg ?? 0)}</span> <span className="muted">/ {formatWeight(prog.goalKg)} kg</span></span>
              <button type="button" className="icon-btn plain" aria-label="Edit goal" onClick={() => setSheet('goal')}><Icon name="pencil" size={18} /></button>
            </span>
          ) : (
            <button type="button" className="link" onClick={() => setSheet('goal')}>Set a goal</button>
          )}
        </div>
        {prog && (steps ? (
          <>
            <Segments total={steps.steps.length} on={steps.done} label={`${steps.done} of ${steps.steps.length} steps to ${prog.goalKg} kilograms`} thick />
            <div className="seg-labels"><span>{steps.steps[0]}</span><span>{prog.reached ? 'Goal reached' : nextKg ? `Next step ${nextKg} kg` : ''}</span><span>{prog.goalKg}</span></div>
          </>
        ) : <div className="bar" role="img" aria-label={`${prog.pct}% of the goal`}><i style={{ width: `${prog.pct}%` }} /></div>)}
        {!prog && <p className="muted small" style={{ margin: 0 }}>No goal yet.</p>}
      </section>

      {best.weight > 0 && (
        <section className="card grid2" aria-label="Records">
          <div><span className="eyebrow">Best weight</span><div><span className="wt" style={{ fontSize: 26 }}>{formatWeight(best.weight)}</span> <span className="muted small">kg</span></div></div>
          {best.oneRepMax > 0 && <div><span className="eyebrow">Estimated 1RM</span><div><span className="wt" style={{ fontSize: 26 }}>{formatWeight(roundHalf(best.oneRepMax))}</span> <span className="muted small">kg</span></div></div>}
        </section>
      )}

      <section className="card" aria-label="Progress chart">
        <h2 className="sep-title" style={{ marginBottom: 10 }}>Heaviest set</h2>
        <LadderChart series={series} steps={ex.weightSteps} goalKg={ex.goalKg} selected={pick?.sessionId ?? null} onSelect={setSelected} />
        {pick && pickSession && (
          <a className="row between" href={href('history', pickSession.id)} style={{ marginTop: 12, padding: '10px 12px', background: 'var(--tint)', borderRadius: 12, textDecoration: 'none', color: 'inherit' }}>
            <span style={{ display: 'flex', gap: 10, flexWrap: 'wrap', alignItems: 'baseline' }}>
              <b style={{ fontSize: 13 }}>{pickSession.date ? dayMonth(pickSession.date) : 'Notebook'}</b>
              {pickSets.slice(0, 3).map((s, i) => <span key={i}><RepsWeight s={s} /></span>)}
            </span>
            <Icon name="chevron" size={18} />
          </a>
        )}
      </section>

      <button type="button" className="card row between" style={{ cursor: 'pointer', fontWeight: 600, fontSize: 16 }} aria-expanded={how} onClick={() => setHow((h) => !h)}>
        How to <Icon name={how ? 'up' : 'chevron'} size={20} />
      </button>
      {how && (
        <ol className="card" style={{ margin: 0, paddingLeft: 36 }}>
          {description.length === 0 ? <li className="muted">No description yet. Add yours with Edit.</li> : description.map((l, i) => <li key={i} style={{ marginBottom: 6 }}>{l}</li>)}
        </ol>
      )}
      <button type="button" className="btn big" onClick={() => setSheet('playlist')}><Icon name="plus" size={20} /> Add to a playlist</button>

      {sheet === 'goal' && <GoalSheet exId={ex.id} onClose={() => setSheet(null)} />}
      {sheet === 'setup' && (
        <Sheet title={`${ex.name} setup`} onClose={() => setSheet(null)}>
          <SetupForm initial={ex.defaultSetup ?? ''} onSave={async (t) => {
            const r = setDefaultSetup(ex, t.trim() === '' ? null : t);
            if (!r.ok) return toast(r.error, true);
            await repo.upsertExercise(r.exercise);
            await reload();
            setSheet(null);
          }} />
        </Sheet>
      )}
      {sheet === 'playlist' && (
        <Sheet title="Add to a playlist" onClose={() => setSheet(null)}>
          {data.playlists.length === 0 && <p className="muted" style={{ margin: 0 }}>Create a playlist first.</p>}
          <div className="stack">
            {data.playlists.map((p) => {
              const inside = p.slots.some((s) => s.exerciseIds.includes(ex.id));
              return (
                <button key={p.id} type="button" className="opt" disabled={inside} onClick={async () => {
                  const r = addSlot(p, data.exercises, ex.id, {}, nowISO());
                  if (!r.ok) return toast(r.error, true);
                  await repo.savePlaylist(r.playlist);
                  await reload();
                  setSheet(null);
                  toast(`Added to ${p.name}`);
                }}>{p.name}{inside && <span className="muted small" style={{ marginLeft: 'auto' }}>already in</span>}</button>
              );
            })}
          </div>
        </Sheet>
      )}
      {sheet === 'edit' && (
        <>
          <ExerciseForm ex={ex} onClose={() => setSheet(null)} />
        </>
      )}
      {sheet === 'delete' && <ConfirmSheet title="Delete this exercise?" text="It is removed from the dictionary. Exercises used in a workout or playlist cannot be deleted." confirm="Delete" onClose={() => setSheet(null)} onConfirm={async () => { const r = await repo.deleteExercise(ex.id); if (!r.ok) return toast('This exercise is used in a workout or playlist.', true); await reload(); go('exercises'); }} />}
      {ex.custom && sheet === null && <button type="button" className="link" style={{ alignSelf: 'center', color: 'var(--danger)' }} onClick={() => setSheet('delete')}>Delete exercise</button>}
    </div>
  );
}

function SetupForm({ initial, onSave }: { initial: string; onSave: (t: string) => void }) {
  const [t, setT] = useState(initial);
  const add = (w: string) => setT((x) => (x.trim() ? `${x.trim()} · ${w} ` : `${w} `));
  return (
    <>
      <input className="input" aria-label="Machine setup" maxLength={80} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave(t)} />
      <div className="chips">{['Seat', 'Back', 'Height', 'Handle', 'Pad'].map((w) => <button key={w} type="button" className="chip outline" onClick={() => add(w)}>+ {w}</button>)}</div>
      <button type="button" className="btn primary big" onClick={() => onSave(t)}>Save</button>
      {initial && <button type="button" className="btn big ghost danger" onClick={() => onSave('')}>Clear setup</button>}
    </>
  );
}

/** Objectif de charge : on le règle échelon par échelon (les poids que la machine propose). */
function GoalSheet({ exId, onClose }: { exId: string; onClose: () => void }) {
  const { data, repo, reload, toast } = useStore();
  const ex = data.exercises.find((e) => e.id === exId)!;
  const ladder = ex.weightSteps;
  const best = Math.max(0, ...data.sessions.flatMap((s) => s.exercises.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets.filter((x) => x.kind === 'work').map((x) => x.weight ?? 0))));
  const [kg, setKg] = useState<number | null>(ex.goalKg ?? (ladder ? (nextStep(ladder, best) ?? nearestStep(ladder, best)) : null));
  const [text, setText] = useState(ex.goalKg === null ? '' : String(ex.goalKg));
  const near = ladder ? ladder.filter((w) => w >= best - 0.05).slice(0, 6) : [];
  const save = async (value: number | null) => {
    const r = setGoal(ex, value);
    if (!r.ok) return toast(r.error, true);
    await repo.upsertExercise(r.exercise);
    await reload();
    onClose();
  };
  if (ladder && kg !== null) {
    const lower = prevStep(ladder, kg);
    const higher = nextStep(ladder, kg);
    return (
      <Sheet title="Goal" onClose={onClose}>
        <div className="row" style={{ justifyContent: 'center', gap: 22 }}>
          <button type="button" className="icon-btn" aria-label="Previous step" disabled={lower === null} onClick={() => lower !== null && setKg(lower)}><Icon name="minus" /></button>
          <div style={{ textAlign: 'center' }}><span className="wt" style={{ fontSize: 56, lineHeight: 1 }} aria-live="polite">{formatWeight(kg)}</span> <span className="muted">kg</span></div>
          <button type="button" className="icon-btn" style={{ background: 'var(--btn)', color: '#fff', borderColor: 'var(--btn)' }} aria-label="Next step" disabled={higher === null} onClick={() => higher !== null && setKg(higher)}><Icon name="plus" /></button>
        </div>
        <div className="chips" style={{ justifyContent: 'center' }}>{near.map((w) => <button key={w} type="button" className={`chip${w === kg ? ' on' : ' outline'}`} aria-pressed={w === kg} onClick={() => setKg(w)}>{w}</button>)}</div>
        <button type="button" className="btn primary big" onClick={() => void save(kg)}>Save</button>
        {ex.goalKg !== null && <button type="button" className="btn big ghost danger" onClick={() => void save(null)}>Remove goal</button>}
      </Sheet>
    );
  }
  return (
    <Sheet title="Goal" onClose={onClose}>
      <label className="field"><span>Goal weight (kg)</span><input className="input num" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button type="button" className="btn primary big" onClick={() => void save(text.trim() === '' ? null : Number(text.replace(',', '.')))}>Save</button>
      {ex.goalKg !== null && <button type="button" className="btn big ghost danger" onClick={() => void save(null)}>Remove goal</button>}
    </Sheet>
  );
}
