import { t } from '../../i18n';
import { useState } from 'react';
import { bodyStat, newBodyEntry } from '../../domain/body';
import { gradedNames, RANK_GROUP_LABEL, SCALES, stepOf, TIER_LABEL, TIERS, type Scale } from '../../domain/rank';
import { BackButton, RepsWeight } from '../components';
import { Icon } from '../icons';
import { todayISO } from '../lib/time';
import { gradeName, RankBar, RankPlate, toNext, useRank } from '../Rank';
import { href } from '../router';
import { useStore } from '../store';

const SCALE_LABEL = { men: 'Men', women: 'Women' } as const satisfies Record<Scale, string>;

function ScalePick({ value, onPick }: { value: Scale | null; onPick: (s: Scale) => void }) {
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
    <section className="card stack" aria-label={t('Find out my grade')}>
      <span className="field"><span>{t('Strength scale')}</span><ScalePick value={scale} onPick={setScale} /></span>
      {!weighed && <label className="field"><span>{t('Weight (kg)')}</span><input className="input num" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} aria-label={t('Body weight in kilograms')} /></label>}
      <button type="button" className="btn primary big" onClick={() => void save()}>{t('See my grade')}</button>
    </section>
  );
}

/** Mon grade : le global, l'échelle des paliers, puis chaque groupe avec l'exo qui le porte. */
export function RankScreen() {
  const { data, saveProfile } = useStore();
  const r = useRank();
  const step = r && stepOf(r.score);
  const nameOf = (id: string): string => data.exercises.find((e) => e.id === id)?.name ?? '';
  return (
    <div className="screen">
      <header className="top"><div className="topbar"><BackButton to={href()} /><a className="btn sm" href={href('friends')}><Icon name="users" size={18} /> {t('Friends')}</a></div><h1 className="page-title">{t('My grade')}</h1></header>
      {r && step !== null ? (
        <>
          <section className="rank-hero" aria-label={t('My grade')}>
            <RankPlate step={step} size={132} />
            <b>{gradeName(step)}</b>
            <RankBar score={r.score} />
          </section>
          <ol className="ladder" aria-label={t('Grades')}>
            {TIERS.map((tier, i) => <li key={tier} aria-current={i === Math.floor(step / 3) ? 'step' : undefined}><RankPlate step={i === 5 ? 15 : i * 3 + 2} size={32} />{t(TIER_LABEL[tier])}</li>)}
          </ol>
          <div className="card flush divided">
            {r.groups.map(({ group, best }) => {
              const body = (
                <>
                  <RankPlate step={best && stepOf(best.score)} size={44} />
                  <span className="meta">
                    <span className="row between"><span className="name">{t(`${RANK_GROUP_LABEL[group]}|rank`)}</span>{best && <b className="grade">{gradeName(stepOf(best.score))}</b>}</span>
                    {best ? <span className="sub rank-sub"><span>{nameOf(best.exerciseId)} <RepsWeight s={best.set} /></span><span>{toNext(best)}</span></span> : <span className="sub">{gradedNames(group).slice(0, 2).join(', ')}…</span>}
                  </span>
                </>
              );
              return best ? <a key={group} className="list-row" href={href('exercises', best.exerciseId)}>{body}</a> : <div key={group} className="list-row">{body}</div>;
            })}
          </div>
          <div className="row between"><span className="muted">{t('Strength scale')}</span><ScalePick value={data.profile?.scale ?? null} onPick={(scale) => void saveProfile({ scale })} /></div>
        </>
      ) : <RankSetup />}
    </div>
  );
}
