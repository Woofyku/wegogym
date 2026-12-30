import { t } from '../../i18n';
import { useState } from 'react';
import { bodyStat, newBodyEntry } from '../../domain/body';
import { gradedNames, LAST_STEP, muscleRanks, needFor, RANK_MUSCLES, SCALES, stepOf, TIER_LABEL, TIERS, type ExerciseGrade, type Need, type RankMuscle, type Scale } from '../../domain/rank';
import { formatWeight } from '../../domain/format';
import { BackButton, RepsWeight, Sheet } from '../components';
import { Icon } from '../icons';
import { todayISO } from '../lib/time';
import { gradeName, muscleName, RankBar, RankBadge, toNext, useRank } from '../Rank';
import { href } from '../router';
import { SpinBadge } from '../SpinBadge';
import { useStore } from '../store';

const SCALE_LABEL = { men: 'Men', women: 'Women' } as const satisfies Record<Scale, string>;

export function ScalePick({ value, onPick }: { value: Scale | null; onPick: (s: Scale) => void }) {
  return (
    <div className="chips" role="group" aria-label={t('Strength scale')}>
      {SCALES.map((s) => <button key={s} type="button" className={`chip${value === s ? ' on' : ' outline'}`} aria-pressed={value === s} onClick={() => onPick(s)}>{t(SCALE_LABEL[s])}</button>)}
    </div>
  );
}

/** Ce qu'il faut pour noter : un barème et un poids. */
function RankSetup() {
  const { data, repo, reload, saveProfile, toast } = useStore();
  const [scale, setScale] = useState<Scale | null>(data.profile?.scale ?? null);
  const [kg, setKg] = useState('');
  const weighed = bodyStat(data.body, 'weight') !== null;
  const save = async () => {
    if (!scale) return toast(t('Choose a scale.'), true);
    if (!weighed) {
      const mine = data.body.find((b) => b.date === todayISO());
      const r = newBodyEntry(todayISO(), { weightKg: kg.trim() === '' ? null : Number(kg.replace(',', '.')), parts: mine?.parts ?? {} });
      if (!r.ok || r.entry.weightKg === null) return toast(r.ok ? 'Weight must be between 20 and 400 kg.' : r.error, true);
      await repo.saveBody(r.entry);
    }
    await saveProfile({ scale });
    await reload();
  };
  return (
    <section className="card stack" aria-label={t('Find out my grades')}>
      <span className="field"><span>{t('Strength scale')}</span><ScalePick value={scale} onPick={setScale} /></span>
      {!weighed && <label className="field"><span>{t('Weight (kg)')}</span><input className="input num" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} aria-label={t('Body weight in kilograms')} /></label>}
      <button type="button" className="btn primary big" onClick={() => void save()}>{t('See my grades')}</button>
    </section>
  );
}

/** Ce qu'il faut soulever pour ce grade, au poids et au barème de la personne : ses exos d'abord, puis les autres du muscle. */
function Needs({ muscle, step, graded }: { muscle: RankMuscle; step: number; graded: readonly ExerciseGrade[] }) {
  const { data, local } = useStore();
  const scale = data.profile?.scale;
  const kg = bodyStat(data.body, 'weight')?.value;
  if (!scale || !kg) return null;
  if (step === 0) return <p className="muted needs-note">{t('One logged set is enough.')}</p>;
  const mine = new Map(graded.map((g) => [g.exerciseId, g]));
  const others = gradedNames(muscle).flatMap((n) => local.exercises.find((e) => e.name === n && !mine.has(e.id)) ?? []);
  const rows = [...graded.flatMap((g) => local.exercises.find((e) => e.id === g.exerciseId) ?? []), ...others];
  return (
    <section aria-label={t('To lift for {0}', gradeName(step))}>
      <div className="row between needs-head"><b>{t('To lift')}</b><span className="muted small">{t(SCALE_LABEL[scale])} · {formatWeight(kg)} {t('kg')}</span></div>
      <div className="lines">
        {rows.map((e) => {
          const need = needFor(e, step, scale, kg);
          const g = mine.get(e.id);
          if (!need) return null;
          return (
            <a key={e.id} className="line rank-line" href={href('exercises', e.id)}>
              <span className="grow">{e.name}{g && <><br /><span className="sub">{t('You|person')} <RepsWeight s={g.set} /></span></>}</span>
              {g && stepOf(g.score) >= step ? <span className="got" role="img" aria-label={t('Reached')}><Icon name="check" size={20} /></span> : <span className="end"><b><NeedSet need={need.set} added={e.bodyweight} /></b><br /><span className="sub">{t('or|sets')} <NeedSet need={need.one} added={e.bodyweight} /></span></span>}
            </a>
          );
        })}
      </div>
    </section>
  );
}
/** « 8 × 80 » ; au poids du corps, « 8 reps » ou « 8 × +10 » de lest. */
function NeedSet({ need: { reps, weight }, added }: { need: Need; added: boolean }) {
  return <span className="ref-set"><span className="reps">{reps}{weight === null && <small> {t('reps')}</small>}</span>{weight !== null && <><small>×</small><span className="wt">{added && '+'}{formatWeight(weight)}</span></>}</span>;
}

/** Les badges d'un palier : III, puis ce que II et I y ajoutent. */
function TierSheet({ muscle, tier, mine, graded, onClose }: { muscle: RankMuscle; tier: number; mine: number | null; graded: readonly ExerciseGrade[]; onClose: () => void }) {
  const steps = [0, 1, 2].map((k) => tier * 3 + k).filter((s) => s <= LAST_STEP);
  const [step, setStep] = useState(mine !== null && steps.includes(mine) ? mine : steps[0]!);
  return (
    <Sheet title={t(TIER_LABEL[TIERS[tier]!])} onClose={onClose}>
      <div className="rank-hero">
        <SpinBadge muscle={muscle} step={step} size={232} />
        {steps.length > 1 && (
          <div className="badge-steps">
            {steps.map((s) => <button key={s} type="button" aria-pressed={s === step} onClick={() => setStep(s)}><RankBadge muscle={muscle} step={s} size={72} />{gradeName(s)}</button>)}
          </div>
        )}
      </div>
      <Needs muscle={muscle} step={step} graded={graded} />
    </Sheet>
  );
}

/** Mes grades : un badge par muscle, puis le chemin et les exos de celui qu'on regarde. */
export function RankScreen({ muscle: asked }: { muscle?: string }) {
  const { data, saveProfile } = useStore();
  const r = useRank();
  const all = muscleRanks(r);
  const first = RANK_MUSCLES.find((m) => m === asked) ?? all.reduce((a, b) => ((b.best?.score ?? -1) > (a.best?.score ?? -1) ? b : a)).muscle;
  const [muscle, setMuscle] = useState<RankMuscle>(first);
  const [tier, setTier] = useState<number | null>(null);
  const { best, exercises } = all.find((m) => m.muscle === muscle)!;
  const step = best && stepOf(best.score);
  const nameOf = (id: string): string => data.exercises.find((e) => e.id === id)?.name ?? '';
  return (
    <div className="screen">
      <header className="top"><div className="topbar"><BackButton to={href()} /><a className="btn sm" href={href('friends')}><Icon name="users" size={18} /> {t('Friends')}</a></div><h1 className="page-title">{t('My grades')}</h1></header>
      {r ? (
        <>
          <div className="my-badges" role="group" aria-label={t('Muscle')}>
            {all.map((m) => (
              <button key={m.muscle} type="button" aria-pressed={m.muscle === muscle} onClick={() => setMuscle(m.muscle)}>
                <RankBadge muscle={m.muscle} step={m.best && stepOf(m.best.score)} size={56} />
                <b>{muscleName(m.muscle)}</b>
              </button>
            ))}
          </div>
          <section className="rank-hero" aria-label={muscleName(muscle)}>
            {step !== null ? <SpinBadge muscle={muscle} step={step} size={232} /> : <RankBadge muscle={muscle} step={null} size={176} />}
            <b>{step === null ? t('No grade yet') : gradeName(step)}</b>
            {best && <RankBar score={best.score} />}
          </section>
          <ol className="ladder" aria-label={t('Grades')}>
            {TIERS.map((name, i) => <li key={name} aria-current={step !== null && i === Math.floor(step / 3) ? 'step' : undefined}><button type="button" onClick={() => setTier(i)}><RankBadge muscle={muscle} step={Math.min(LAST_STEP, i * 3 + 2)} size={48} />{t(TIER_LABEL[name])}</button></li>)}
          </ol>
          <div className="lines">
            {exercises.map((e) => (
              <a key={e.exerciseId} className="line rank-line" href={href('exercises', e.exerciseId)}>
                <span className="grow">{nameOf(e.exerciseId)}<br /><span className="sub"><RepsWeight s={e.set} /></span></span>
                <span className="end"><b>{gradeName(stepOf(e.score))}</b><br /><span className="sub">{toNext(e)}</span></span>
              </a>
            ))}
            {exercises.length === 0 && gradedNames(muscle).slice(0, 5).map((n) => { const ex = data.exercises.find((e) => e.name === n); return ex ? <a key={n} className="line" href={href('exercises', ex.id)}><span className="grow">{n}</span><Icon name="chevron" size={16} /></a> : null; })}
          </div>
          {tier !== null && <TierSheet muscle={muscle} tier={tier} mine={step} graded={exercises} onClose={() => setTier(null)} />}
          <div className="row between"><span className="muted">{t('Strength scale')}</span><ScalePick value={data.profile?.scale ?? null} onPick={(scale) => void saveProfile({ scale })} /></div>
        </>
      ) : <RankSetup />}
    </div>
  );
}
