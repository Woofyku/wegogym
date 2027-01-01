import { dec, t, tn } from '../../i18n';
import { useMemo, useState } from 'react';
import { setDefaultSetup, toggleFavorite } from '../../domain/exercise-editor';
import { exerciseDescription } from '../../domain/library-info';
import { equipmentLabel, formatWeight, muscleLabel } from '../../domain/format';
import { setGoal, goalProgress } from '../../domain/goals';
import { sameEverywhere, withGoalAt } from '../../domain/gyms';
import { exerciseSeries } from '../../domain/insights';
import { bests, roundHalf } from '../../domain/live';
import { addSlot } from '../../domain/playlist-editor';
import { plateaus } from '../../domain/plateau';
import { topSets } from '../../domain/stats';
import type { Exercise } from '../../domain/types';
import { nextStep, prevStep, nearestStep } from '../../domain/weights';
import { ConfirmSheet, exerciseModel, RepsWeight, Sheet } from '../components';
import { LadderChart } from '../Chart';
import { Studio } from '../Model3D';
import { PlateChart } from '../PlateChart';
import { PlateauCard } from '../Plateau';
import { Icon } from '../icons';
import { Plate } from '../PlaylistTag';
import { back, go, href } from '../router';
import { ExerciseRank } from '../Rank';
import { StrengthCard } from '../Strength';
import { useStore } from '../store';
import { dayMonth, nowISO, todayISO } from '../lib/time';
import { otherSide } from '../../domain/one-side';
import { ExerciseForm } from './Exercises';
import { sideLabel } from './Workout';

/** Combien de séances sous la courbe, avant « Tout voir ». */
const SHOWN = 3;

export function ExerciseDetail({ id }: { id: string }) {
  const { data, local, gym, repo, reload, toast } = useStore();
  // les poids, l'objectif et les séances de la salle où l'on est ; `raw` est l'exo tel qu'il s'enregistre
  const raw = data.exercises.find((e) => e.id === id);
  const ex = local.exercises.find((e) => e.id === id);
  const history = local.sessions;
  const [sheet, setSheet] = useState<null | 'goal' | 'setup' | 'playlist' | 'edit' | 'delete' | 'all'>(null);
  const [how, setHow] = useState(false);
  const [picked, setPicked] = useState<string | null>(null); // la séance touchée sur la courbe
  const series = useMemo(() => exerciseSeries(history, id), [history, id]);
  const plateau = useMemo(() => plateaus({ ...data, exercises: local.exercises, sessions: history, today: todayISO() }).find((p) => p.exerciseId === id), [data, local, history, id]);
  const best = useMemo(() => topSets(history).get(id), [history, id]);
  if (!ex || !raw) return <div className="screen"><h1 className="page-title">{t('Exercise not found')}</h1><a className="btn primary" href={href('exercises')}>{t('Back to exercises')}</a></div>;

  const side = otherSide(raw, data.exercises);
  const prog = goalProgress(ex, history);
  const max = bests(history.flatMap((s) => s.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets)));
  const description = exerciseDescription(ex);
  const done = series.points.filter((p) => p.workSets > 0).reverse();
  const rows = (list: typeof done) => (
    <div className="lines">
      {list.map((p) => {
        const s = history.find((x) => x.id === p.sessionId);
        const sets = s?.exercises.filter((e) => e.exerciseId === id).flatMap((e) => e.sets).filter((x) => x.kind === 'work') ?? [];
        return (
          <a key={p.sessionId} className="line" href={href('history', p.sessionId)}>
            <span className="date">{p.date ? dayMonth(p.date) : t('Notebook')}</span>
            <span className="sets">{sets.slice(0, 4).map((x, i) => <RepsWeight key={i} s={x} />)}</span>
            <Icon name="chevron" size={16} />
          </a>
        );
      })}
    </div>
  );

  return (
    <div className="screen flat">
      <Studio ex={ex} labels>
        <div className="over">
          <button type="button" className="icon-btn" aria-label={t('Back')} onClick={() => back(['exercises'])}><Icon name="back" /></button>
          <span className="row">
            <button type="button" className={`icon-btn star${raw.favorite ? ' on' : ''}`} aria-pressed={!!raw.favorite} aria-label={t('Favourite: {0}', ex.name)} onClick={async () => { await repo.upsertExercise(toggleFavorite(raw)); await reload(); }}><Icon name={raw.favorite ? 'starred' : 'star'} size={20} /></button>
            <button type="button" className="icon-btn" aria-label={t('Edit')} onClick={() => setSheet('edit')}><Icon name="pencil" size={20} /></button>
          </span>
        </div>
        {ex.imageId === null && <div className="side"><a className="icon-btn" href={href('outfit')} aria-label={t('My character')}><Icon name="shirt" size={20} /></a></div>}
      </Studio>

      <div className="board page">
        <h1 className="page-title">{ex.name}</h1>
        <div className="under-title">
          <span className="muted">{[...(exerciseModel(ex) && ex.imageId === null ? [] : [ex.muscle, ...ex.secondary].filter((m) => m !== null).map(muscleLabel)), equipmentLabel(ex.equipment)].join(' · ')}</span>
          <button type="button" className="setup-line" onClick={() => setSheet('setup')} aria-label={ex.defaultSetup ? t('Machine setup: {0}. Edit', ex.defaultSetup) : t('Setup')}><Icon name="sliders" size={18} />{ex.defaultSetup ?? t('Setup')}</button>
          {side && <button type="button" className="setup-line" onClick={async () => { if (side.isNew) { await repo.upsertExercise(side.exercise); await reload(); } go('exercises', side.exercise.id); }}><Icon name="swap" size={18} />{sideLabel(side)}</button>}
        </div>
        <div className="figures3">
          {best && <div><span>{t('Best set')}</span><b><RepsWeight s={best} /></b></div>}
          {max.oneRepMax > 0 && <div><span>{t('Estimated 1RM')}</span><b>{formatWeight(roundHalf(max.oneRepMax))} <small>{t('kg')}</small></b></div>}
          <button type="button" onClick={() => setSheet('goal')} aria-label={prog ? t('Edit goal') : t('Set a goal')}><span>{t('Goal')}</span><b>{prog ? <>{formatWeight(prog.goalKg)} <small>{t('kg')}</small></> : <Icon name="plus" size={26} />}</b></button>
        </div>

        <section aria-label={t('Progress chart')}>
          <div className="row between"><h2 className="section-title">{missing(ex, prog)}</h2>{!sameEverywhere(ex) && <span className="gym-here"><Icon name="pin" size={18} />{gym.name}</span>}</div>
          {done.some((p) => p.topWeight !== null) ? <PlateChart series={series} steps={ex.equipment === 'cable' ? ex.weightSteps : null} goalKg={ex.goalKg} /> : <p className="muted">{t('Nothing logged at {0} yet.', gym.name)}</p>}
        </section>

        {done.length > 0 && (
          <section aria-label={t('Workouts')}>
            <h2 className="section-title">{t('Workouts')}{done.length > SHOWN && <button type="button" className="link" onClick={() => setSheet('all')}>{t('See all')}</button>}</h2>
            {rows(done.slice(0, SHOWN))}
          </section>
        )}

        {plateau && <PlateauCard plateau={plateau} nameOf={(x) => data.exercises.find((e) => e.id === x)?.name ?? ''} />}
        <ExerciseRank exerciseId={id} />
        <StrengthCard exerciseId={id} />

        <button type="button" className="line how" aria-expanded={how} onClick={() => setHow((h) => !h)}>{t('How to')} <Icon name={how ? 'up' : 'fold'} size={18} /></button>
        {how && (
          <ol className="how-to">
            {description.length === 0 ? <li className="muted">{t('No description yet. Add yours with Edit.')}</li> : description.map((l, i) => <li key={i}>{l}</li>)}
          </ol>
        )}
        <button type="button" className="btn big" onClick={() => setSheet('playlist')}><Icon name="plus" size={20} /> {t('Add to a playlist')}</button>
      </div>

      {sheet === 'all' && (
        <Sheet title={ex.name} onClose={() => setSheet(null)}>
          <section aria-label={t('Progress chart')}>
            <LadderChart series={series} steps={ex.weightSteps} goalKg={ex.goalKg} selected={picked} onSelect={setPicked} />
            {rows(done.filter((p) => p.sessionId === (picked ?? done[0]!.sessionId)))}
          </section>
          <h2 className="section-title">{t('Workouts')}</h2>
          {rows(done)}
        </Sheet>
      )}
      {sheet === 'goal' && <GoalSheet exId={ex.id} onClose={() => setSheet(null)} />}
      {sheet === 'setup' && (
        <Sheet title={t('{0} setup', ex.name)} onClose={() => setSheet(null)}>
          <SetupForm initial={ex.defaultSetup ?? ''} onSave={async (t) => {
            const r = setDefaultSetup(raw, t.trim() === '' ? null : t);
            if (!r.ok) return toast(r.error, true);
            await repo.upsertExercise(r.exercise);
            await reload();
            setSheet(null);
          }} />
        </Sheet>
      )}
      {sheet === 'playlist' && (
        <Sheet title={t('Add to a playlist')} onClose={() => setSheet(null)}>
          {data.playlists.length === 0 && <p className="muted" style={{ margin: 0 }}>{t('Create a playlist first.')}</p>}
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
                  toast(t('Added to {0}', p.name));
                }}><Plate color={p.color} />{p.name}{inside && <span className="muted small" style={{ marginLeft: 'auto' }}>{t('already in')}</span>}</button>
              );
            })}
          </div>
        </Sheet>
      )}
      {sheet === 'edit' && (
        <ExerciseForm ex={raw} onClose={() => setSheet(null)} />
      )}
      {sheet === 'delete' && <ConfirmSheet title={t('Delete this exercise?')} text={t('It is removed from the dictionary. Exercises used in a workout or playlist cannot be deleted.')} confirm={t('Delete')} onClose={() => setSheet(null)} onConfirm={async () => { const r = await repo.deleteExercise(ex.id); if (!r.ok) return toast(t('This exercise is used in a workout or playlist.'), true); await reload(); go('exercises'); }} />}
      {ex.custom && sheet === null && <button type="button" className="link" style={{ alignSelf: 'center', margin: '4px 0 24px', color: 'var(--danger)' }} onClick={() => setSheet('delete')}>{t('Delete exercise')}</button>}
    </div>
  );
}

function SetupForm({ initial, onSave }: { initial: string; onSave: (t: string) => void }) {
  const [text, setT] = useState(initial);
  const add = (w: string) => setT((x) => (x.trim() ? `${x.trim()} · ${w} ` : `${w} `));
  return (
    <>
      <input className="input" aria-label={t('Machine setup')} maxLength={80} value={text} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => e.key === 'Enter' && onSave(text)} />
      <div className="chips">{(['Seat|pad', 'Back|pad', 'Height|pad', 'Handle|pad', 'Pad|pad'] as const).map((k) => t(k)).map((w) => <button key={w} type="button" className="chip outline" onClick={() => add(w)}>+ {w}</button>)}</div>
      <button type="button" className="btn primary big" onClick={() => onSave(text)}>{t('Save')}</button>
      {initial && <button type="button" className="btn big ghost danger" onClick={() => onSave('')}>{t('Clear setup')}</button>}
    </>
  );
}

/** « Encore 2 plaques », « Encore 5 kg », ou ce que montre la courbe quand il n'y a pas d'objectif. */
function missing(ex: Exercise, prog: ReturnType<typeof goalProgress>): string {
  if (!prog) return t('Heaviest set');
  if (prog.reached) return t('Goal reached');
  const from = prog.bestKg ?? 0;
  const plates = ex.weightSteps?.filter((w) => w > from + 0.05 && w <= prog.goalKg + 0.05).length ?? 0;
  if (ex.equipment === 'cable' && plates > 0 && from > 0) return tn(plates, '{0} plate to go', '{0} plates to go');
  return t('{0} kg to go', Math.round((prog.goalKg - from) * 100) / 100);
}

/** Objectif de charge : on le règle échelon par échelon (les poids que la machine propose). */
function GoalSheet({ exId, onClose }: { exId: string; onClose: () => void }) {
  const { data, local, gym, repo, reload, toast } = useStore();
  const ex = local.exercises.find((e) => e.id === exId)!;
  const ladder = ex.weightSteps;
  const best = Math.max(0, ...local.sessions.flatMap((s) => s.exercises.filter((e) => e.exerciseId === exId).flatMap((e) => e.sets.filter((x) => x.kind === 'work').map((x) => x.weight ?? 0))));
  const [kg, setKg] = useState<number | null>(ex.goalKg ?? (ladder ? (nextStep(ladder, best) ?? nearestStep(ladder, best)) : null));
  const [text, setText] = useState(ex.goalKg === null ? '' : dec(ex.goalKg));
  const near = ladder ? ladder.filter((w) => w >= best - 0.05).slice(0, 6) : [];
  const save = async (value: number | null) => {
    const r = setGoal(ex, value);
    if (!r.ok) return toast(r.error, true);
    await repo.upsertExercise(withGoalAt(data.exercises.find((e) => e.id === exId)!, gym.id, r.exercise.goalKg));
    await reload();
    onClose();
  };
  if (ladder && kg !== null) {
    const lower = prevStep(ladder, kg);
    const higher = nextStep(ladder, kg);
    return (
      <Sheet title={t('Goal')} onClose={onClose}>
        <div className="row" style={{ justifyContent: 'center', gap: 22 }}>
          <button type="button" className="icon-btn" aria-label={t('Previous step')} disabled={lower === null} onClick={() => lower !== null && setKg(lower)}><Icon name="minus" /></button>
          <div style={{ textAlign: 'center' }}><span className="wt" style={{ fontSize: 56, lineHeight: 1 }} aria-live="polite">{formatWeight(kg)}</span> <span className="muted">{t('kg')}</span></div>
          <button type="button" className="icon-btn" aria-label={t('Next step')} disabled={higher === null} onClick={() => higher !== null && setKg(higher)}><Icon name="plus" /></button>
        </div>
        <div className="chips" style={{ justifyContent: 'center' }}>{near.map((w) => <button key={w} type="button" className={`chip${w === kg ? ' on' : ' outline'}`} aria-pressed={w === kg} onClick={() => setKg(w)}>{dec(w)}</button>)}</div>
        <button type="button" className="btn primary big" onClick={() => void save(kg)}>{t('Save')}</button>
        {ex.goalKg !== null && <button type="button" className="btn big ghost danger" onClick={() => void save(null)}>{t('Remove goal')}</button>}
      </Sheet>
    );
  }
  return (
    <Sheet title={t('Goal')} onClose={onClose}>
      <label className="field"><span>{t('Goal weight (kg)')}</span><input className="input num" inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} /></label>
      <button type="button" className="btn primary big" onClick={() => void save(text.trim() === '' ? null : Number(text.replace(',', '.')))}>{t('Save')}</button>
      {ex.goalKg !== null && <button type="button" className="btn big ghost danger" onClick={() => void save(null)}>{t('Remove goal')}</button>}
    </Sheet>
  );
}
