import { dec, t } from '../../i18n';
import { useState, type ReactNode } from 'react';
import { bodyStat, newBodyEntry } from '../../domain/body';
import { cleanName, NAME_MAX, volumeOf } from '../../domain/friends';
import { ageOn, AIM_LABEL, AIMS, BIO_MAX, BIRTH_MIN, GYM_MAX, readDetails, type Aim } from '../../domain/profile';
import { stepOf, type Scale } from '../../domain/rank';
import { Avatar, MyAvatar, PhotoSheet } from '../Avatar';
import { BackButton, useUserImage } from '../components';
import { Icon } from '../icons';
import { todayISO } from '../lib/time';
import { useBytesUrl } from '../Meal';
import { gradeName, RankBadge, RankBar, useRank } from '../Rank';
import { back, href } from '../router';
import { useStore } from '../store';
import { ScalePick } from './Rank';

/** Un total tient sur une ligne : une décimale, puis plus aucune à partir de 100. */
const short = (n: number): string => dec(n < 100 ? Math.round(n * 10) / 10 : Math.round(n));

/** Mon profil : qui je suis, mon grade, mes totaux, mes détails. Seul ce qui est rempli s'affiche. */
export function ProfileScreen() {
  const { data, history } = useStore();
  const r = useRank();
  const p = data.profile;
  const age = p?.birthDate ? ageOn(p.birthDate, todayISO()) : null;
  const weight = bodyStat(data.body, 'weight');
  const rows: [string, ReactNode][] = [];
  if (age !== null) rows.push([t('Age'), t('{0} years', age)]);
  if (p?.heightCm) rows.push([t('Height|person'), `${p.heightCm} cm`]);
  if (weight) rows.push([t('Weight'), <a className="link" href={href('body')}>{dec(weight.value)} {t('kg')}</a>]);
  if (p?.aim) rows.push([t('Goal'), t(AIM_LABEL[p.aim])]);
  if (p?.gym) rows.push([t('Gym'), p.gym]);
  if (p?.since) rows.push([t('Training since'), p.since]);
  const filled = !!(p && (p.name || p.bio || p.photoId));
  const km = data.runs.reduce((n, x) => n + (x.distanceKm ?? 0), 0);
  return (
    <div className="screen">
      <header className="top"><div className="topbar"><BackButton to={href()} />{filled && <a className="btn sm" href={href('profile', 'edit')}><Icon name="pencil" size={18} /> {t('Edit')}</a>}</div></header>
      <section className="profile-id" aria-label={t('My profile')}>
        <MyAvatar size={112} />
        <h1>{p?.name || t('My profile')}</h1>
        {p?.bio && <p>{p.bio}</p>}
      </section>
      {!filled && <a className="btn primary big" href={href('profile', 'edit')}>{t('Fill in my profile')}</a>}
      {r && (
        <a className="card home-rank" href={href('rank')} aria-label={t('My grade')}>
          <RankBadge step={stepOf(r.score)} size={88} />
          <span className="meta"><b>{gradeName(stepOf(r.score))}</b><RankBar score={r.score} /></span>
        </a>
      )}
      <section className="card stat3" aria-label={t('Totals')}>
        <div><b>{history.length}</b><span>{t('workouts')}</span></div>
        <div><b>{short(history.reduce((n, s) => n + volumeOf(s), 0) / 1000)} t</b><span>{t('lifted|total')}</span></div>
        <div><b>{short(km)} km</b><span>{t('run|total')}</span></div>
      </section>
      {rows.length > 0 && <dl className="card flush divided facts">{rows.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
    </div>
  );
}

/** Le formulaire. Rien n'est enregistré avant « Enregistrer ». */
export function ProfileEdit() {
  const { data, repo, reload, saveProfile, toast } = useStore();
  const p = data.profile;
  const lastKg = bodyStat(data.body, 'weight');
  const kgText = lastKg ? dec(lastKg.value) : '';
  const [name, setName] = useState(p?.name ?? '');
  const [bio, setBio] = useState(p?.bio ?? '');
  const [birthDate, setBirthDate] = useState(p?.birthDate ?? '');
  const [height, setHeight] = useState(p?.heightCm ? String(p.heightCm) : '');
  const [kg, setKg] = useState(kgText);
  const [since, setSince] = useState(p?.since ? String(p.since) : '');
  const [aim, setAim] = useState<Aim | null>(p?.aim ?? null);
  const [gym, setGym] = useState(p?.gym ?? '');
  const [scale, setScale] = useState<Scale | null>(p?.scale ?? null);
  /** Nouvelle photo ; null = retirée ; undefined = inchangée. */
  const [photo, setPhoto] = useState<Uint8Array | null | undefined>(undefined);
  const [picking, setPicking] = useState(false);
  const [busy, setBusy] = useState(false);
  const saved = useUserImage(p?.photoId ?? null);
  const fresh = useBytesUrl(photo ?? null);
  const url = photo === undefined ? saved : fresh;
  const today = todayISO();

  const save = async () => {
    const clean = cleanName(name);
    // mes amis me connaissent sous ce pseudo : il se change, il ne disparaît pas
    if (clean === '' && p?.name) return toast(t('Enter your nickname.'), true);
    const r = readDetails({ bio, birthDate, height, aim, gym, since }, today);
    if (!r.ok) return toast(r.error, true);
    // une nouvelle valeur est une pesée d'aujourd'hui ; le reste de l'historique ne bouge pas
    const weighed = kg.trim() === '' || kg.trim() === kgText ? null : newBodyEntry(today, { weightKg: Number(kg.replace(',', '.')), parts: data.body.find((b) => b.date === today)?.parts ?? {} });
    if (weighed && !weighed.ok) return toast(weighed.error, true);
    setBusy(true);
    try {
      await saveProfile({ name: clean, scale, ...r.details, ...(photo === null && { photoId: undefined }) }, photo ?? undefined);
      if (weighed) {
        await repo.saveBody(weighed.entry);
        await reload();
      }
    } catch {
      setBusy(false);
      return toast(t('Could not save. The phone may be out of space.'), true);
    }
    toast(t('Profile saved'));
    back(['profile']);
  };
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('profile')} /><h1>{t('Edit my profile')}</h1><span style={{ width: 44 }} /></div></header>
      <button type="button" className="avatar-pick" aria-label={t('Profile picture')} onClick={() => setPicking(true)}><Avatar url={url} name={cleanName(name)} size={112} /><i><Icon name="camera" size={20} /></i></button>
      <form className="stack profile-form" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label className="field"><span>{t('Nickname')}</span><input className="input" value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => setName(e.target.value)} /></label>
        <label className="field"><span>{t('Description')}</span><textarea className="input" value={bio} maxLength={BIO_MAX} onChange={(e) => setBio(e.target.value)} /></label>
        <div className="grid2">
          <label className="field"><span>{t('Date of birth')}</span><input className="input" type="date" value={birthDate} min={BIRTH_MIN} max={today} autoComplete="bday" onChange={(e) => setBirthDate(e.target.value)} /></label>
          <label className="field"><span>{t('Training since (year)')}</span><input className="input" inputMode="numeric" maxLength={4} value={since} onChange={(e) => setSince(e.target.value)} /></label>
          <label className="field"><span>{t('Height (cm)')}</span><input className="input" inputMode="decimal" value={height} onChange={(e) => setHeight(e.target.value)} /></label>
          <label className="field"><span>{t('Weight (kg)')}</span><input className="input" inputMode="decimal" value={kg} onChange={(e) => setKg(e.target.value)} /></label>
        </div>
        <span className="field"><span>{t('Goal')}</span>
          <div className="chips" role="group" aria-label={t('Goal')}>
            {AIMS.map((a) => <button key={a} type="button" className={`chip tall${aim === a ? ' on' : ' outline'}`} aria-pressed={aim === a} onClick={() => setAim(aim === a ? null : a)}>{t(AIM_LABEL[a])}</button>)}
          </div>
        </span>
        <label className="field"><span>{t('Gym')}</span><input className="input" value={gym} maxLength={GYM_MAX} onChange={(e) => setGym(e.target.value)} /></label>
        <span className="field"><span>{t('Strength scale')}</span><ScalePick value={scale} onPick={setScale} /></span>
        <button type="submit" className="btn primary big" disabled={busy}>{t('Save')}</button>
      </form>
      {picking && <PhotoSheet has={photo === undefined ? !!p?.photoId : photo !== null} onClose={() => setPicking(false)} onRemove={() => { setPhoto(null); setPicking(false); }} onPhoto={(b) => { setPhoto(b); setPicking(false); }} />}
    </div>
  );
}
