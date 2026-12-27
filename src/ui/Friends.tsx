import { dec, t } from '../i18n';
import { useEffect, useMemo, useState } from 'react';
import { cleanName, knownPartners, myCard, NAME_MAX, setPartners, sharedSession, together, type SharedSession } from '../domain/friends';
import { commonLifts, LOG_LIFTS } from '../domain/friends-live';
import { stepOf } from '../domain/rank';
import type { Partner, Session } from '../domain/types';
import { encodeCard } from '../data/friend-link';
import { friendsUrl, keyOf, newSecret } from '../data/friends-server';
import { RepsWeight, Sheet } from './components';
import { Icon } from './icons';
import { qrPath } from './lib/qr';
import { longDay, nowISO, todayISO } from './lib/time';
import { gradeName, useRank } from './Rank';
import { useStore } from './store';

export const tonnes = (kg: number): string => `${dec((kg / 1000).toFixed(1))} t`;
/** « avec Léo et Sam ». */
export const withNames = (names: readonly string[]): string => t('with {0}', names.length > 1 ? `${names.slice(0, -1).join(', ')} ${t('and')} ${names.at(-1)!}` : names[0]!);

/** Ce que l'ami lira dans son message. */
function shareText(s: SharedSession | null, step: number | null): string {
  const lines = [];
  if (s) lines.push([s.title, s.minutes ? `${s.minutes} min` : '', `${s.sets} ${t('sets')}`, s.volume > 0 ? tonnes(s.volume) : ''].filter(Boolean).join(' · ') + (s.with.length > 0 ? ` ${withNames(s.with)}` : ''));
  if (step !== null) lines.push(t('My grade: {0}', gradeName(step)));
  return lines.join('\n');
}

/** Mon pseudo, demandé une fois. */
export function NameSheet({ onDone, onClose }: { onDone: () => void; onClose: () => void }) {
  const { data, saveProfile, toast } = useStore();
  const [name, setName] = useState(data.profile?.name ?? '');
  const save = async () => {
    const clean = cleanName(name);
    if (clean === '') return toast(t('Enter your nickname.'), true);
    await saveProfile({ name: clean });
    onDone();
  };
  return (
    <Sheet title={t('Your nickname')} onClose={onClose}>
      <form className="stack" onSubmit={(e) => { e.preventDefault(); void save(); }}>
        <label className="field"><span>{t('How your friends see you')}</span><input className="input" value={name} maxLength={NAME_MAX} autoComplete="nickname" onChange={(e) => setName(e.target.value)} /></label>
        <button type="submit" className="btn primary big">{t('Next')}</button>
      </form>
    </Sheet>
  );
}

/** Mon lien : un QR code à montrer, ou un message à envoyer. `session` : la séance à partager. */
export function ShareSheet({ session, onClose }: { session?: Session; onClose: () => void }) {
  const { data, history, saveProfile, toast } = useStore();
  const rank = useRank();
  const [ready, setReady] = useState<{ url: string; text: string; qr: Awaited<ReturnType<typeof qrPath>> } | null>(null);
  const known = data.profile?.name ?? '';
  const [naming, setNaming] = useState(known === '');

  useEffect(() => {
    if (naming) return;
    let live = true;
    setReady(null);
    void (async () => {
      // le profil existe : il a été créé avec son nom
      const profile = friendsUrl() && !data.profile!.secret ? await saveProfile({ secret: newSecret() }) : data.profile!;
      const card = myCard({ profile, rank, history, exercises: data.exercises, today: todayISO(), now: nowISO(), session });
      if (friendsUrl() && profile.secret) card.key = await keyOf(profile.secret);
      const url = `${window.location.origin}${window.location.pathname}#/friend/${await encodeCard(card)}`;
      const qr = await qrPath(url).catch(() => null);
      if (live) setReady({ url, text: shareText(session ? card.session : null, card.score === null ? null : stepOf(card.score)), qr });
    })();
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [naming, session]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${ready!.text}\n${ready!.url}`);
      toast(t('Link copied'));
    } catch {
      toast(t('This phone refused to copy the link.'), true);
    }
  };
  const send = async () => {
    if (!ready) return;
    if (!navigator.share) return copy();
    try {
      await navigator.share({ text: ready.text, url: ready.url });
      onClose();
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) await copy();
    }
  };
  if (naming) return <NameSheet onClose={onClose} onDone={() => setNaming(false)} />;
  return (
    <Sheet title={session ? t('Share this workout') : t('Invite a friend')} onClose={onClose}>
      <div className="qr">
        {ready?.qr && <svg viewBox={`-4 -4 ${ready.qr.size + 8} ${ready.qr.size + 8}`} role="img" aria-label={t('QR code of your link')} shapeRendering="crispEdges"><path d={ready.qr.d} /></svg>}
      </div>
      <span className="row qr-name"><b>{known}</b><button type="button" className="icon-btn plain" aria-label={t('Change my nickname')} onClick={() => setNaming(true)}><Icon name="pencil" size={18} /></button></span>
      <button type="button" className="btn primary big" disabled={!ready} onClick={() => void send()}><Icon name="share" size={20} /> {t('Send the link')}</button>
      <button type="button" className="btn big ghost" disabled={!ready} onClick={() => void copy()}><Icon name="link" size={18} /> {t('Copy the link')}</button>
    </Sheet>
  );
}

/** Une séance reçue. */
export function SharedWorkout({ s }: { s: SharedSession }) {
  return (
    <section className="card stack" aria-label={t('Workout')}>
      <span><b className="sep-title">{s.title}</b><br /><span className="muted small">{[s.date ? longDay(s.date) : '', s.with.length > 0 ? withNames(s.with) : ''].filter(Boolean).join(' · ')}</span></span>
      <div className="stat3"><div><b>{s.minutes ?? '–'}</b><span>{t('min')}</span></div><div><b>{s.sets}</b><span>{t('sets')}</span></div><div><b>{tonnes(s.volume)}</b><span>{t('volume')}</span></div></div>
      {s.lifts.map((l, i) => <div key={i} className="row between small"><span className="meta">{l.name}</span><BestSet x={l} /></div>)}
    </section>
  );
}

/** À plusieurs : les stats de chacun côte à côte, et le total. */
export function TogetherCard({ session, onEdit }: { session: Session; onEdit: () => void }) {
  const { data } = useStore();
  const [open, setOpen] = useState<Partner | null>(null);
  const mine = useMemo(() => sharedSession(session, data.exercises, LOG_LIFTS), [session, data.exercises]);
  const partners = session.partners;
  if (!partners) return null;
  const { total } = together(session);
  const columns = [{ minutes: mine.minutes, sets: mine.sets, volume: mine.volume as number | null }, ...partners.map((p) => ({ minutes: p.workout?.minutes ?? null, sets: p.workout?.sets ?? null, volume: p.volume }))];
  const lifts = commonLifts(mine, partners.map((p) => p.workout));
  return (
    <section className="card stack" aria-label={t('Together')}>
      <span className="row between"><span className="sep-title">{t('Together')}</span><button type="button" className="icon-btn plain" aria-label={t('Edit who was there')} onClick={onEdit}><Icon name="pencil" size={18} /></button></span>
      <div className="together" tabIndex={0} role="group" aria-label={t('Everyone’s stats')}>
        <table>
          <thead><tr><td /><th scope="col">{t('You|person')}</th>{partners.map((p) => <th key={p.friendId ?? p.name} scope="col">{p.workout ? <button type="button" className="link" onClick={() => setOpen(p)}>{p.name}</button> : p.name}</th>)}</tr></thead>
          <tbody>
            {columns.some((c, i) => i > 0 && c.minutes !== null) && <tr><th scope="row">{t('Duration')}</th>{columns.map((c, i) => <td key={i}>{c.minutes === null ? '–' : `${c.minutes} min`}</td>)}</tr>}
            {columns.some((c, i) => i > 0 && c.sets !== null) && <tr><th scope="row">{t('Sets')}</th>{columns.map((c, i) => <td key={i}>{c.sets ?? '–'}</td>)}</tr>}
            <tr className="strong"><th scope="row">{t('Volume')}</th>{columns.map((c, i) => <td key={i}>{c.volume !== null ? tonnes(c.volume) : <button type="button" className="link" aria-label={t('Add the weight of {0}', partners[i - 1]!.name)} onClick={onEdit}>{t('Add')}</button>}</td>)}</tr>
            {lifts.map((l) => <tr key={l.name}><th scope="row">{l.name}</th>{l.sets.map((x, i) => <td key={i}>{x ? <BestSet x={x} /> : '–'}</td>)}</tr>)}
          </tbody>
        </table>
      </div>
      {total !== null && <div className="row between total"><span>{t('Total lifted')}</span><span className="wt">{tonnes(total)}</span></div>}
      {open?.workout && <Sheet title={open.name} onClose={() => setOpen(null)}><SharedWorkout s={open.workout} /></Sheet>}
    </section>
  );
}

const BestSet = ({ x }: { x: SharedSession['lifts'][number] }) => <RepsWeight s={{ kind: 'work', reps: x.reps, weight: x.weight, repsMax: null, approx: false, drop: false, tags: [], note: null }} />;

type Row = { name: string; friendId?: string; volume: string; workout?: SharedSession };

/** Qui était là : amis, habitués, ou un nouveau prénom ; et le poids total de chacun, si on le connaît. */
export function PartnersSheet({ session, onClose }: { session: Session; onClose: () => void }) {
  const { data, history, commitSession, toast } = useStore();
  const [rows, setRows] = useState<Row[]>(() => (session.partners ?? []).map((p) => ({ ...p, volume: p.volume === null ? '' : String(p.volume) })));
  const [name, setName] = useState('');
  const [removed, setRemoved] = useState<string[]>([]);
  const has = (r: Pick<Row, 'name' | 'friendId'>): boolean => rows.some((x) => (r.friendId ? x.friendId === r.friendId : x.name.toLowerCase() === r.name.toLowerCase()));
  const suggestions: Row[] = [
    ...data.friends.map((f) => {
      const workout = f.session && f.session.date !== null && f.session.date === session.date ? f.session : undefined;
      return { name: f.name, friendId: f.id, volume: workout && workout.volume > 0 ? String(workout.volume) : '', ...(workout && { workout }) };
    }),
    ...knownPartners(history).map((n) => ({ name: n, volume: '' })),
  ].filter((r) => !has(r)).slice(0, 12);
  const add = () => {
    const clean = cleanName(name);
    setName('');
    if (clean !== '' && !has({ name: clean })) setRows((l) => [...l, { name: clean, volume: '' }]);
  };
  const save = async () => {
    const typed = cleanName(name);
    const all = typed !== '' && !has({ name: typed }) ? [...rows, { name: typed, volume: '' }] : rows;
    const list: Partner[] = all.map((r) => ({ name: r.name, ...(r.friendId !== undefined && { friendId: r.friendId }), ...(r.workout && { workout: r.workout }), volume: r.volume.trim() === '' ? null : Number(r.volume.replace(',', '.').replace(/\s/g, '')) }));
    if (list.some((p) => p.volume !== null && !(p.volume >= 0))) return toast(t('Check the weight: numbers only.'), true);
    // arrivé par le serveur pendant que la feuille était ouverte : il reste
    const late = (session.partners ?? []).filter((p) => p.friendId !== undefined && !removed.includes(p.friendId) && !list.some((x) => x.friendId === p.friendId));
    await commitSession(setPartners(session, [...list, ...late], removed));
    onClose();
  };
  return (
    <Sheet title={t('Who was there?')} onClose={onClose} focusField={false}>
      {rows.map((r, i) => (
        <div key={r.friendId ?? r.name} className="row partner">
          <b className="meta">{r.name}</b>
          {r.workout ? <b>{tonnes(r.workout.volume)}</b> : <input className="input num" inputMode="numeric" placeholder={t('kg')} value={r.volume} aria-label={t('Total lifted by {0}, in kilograms', r.name)} onChange={(e) => setRows((l) => l.map((x, k) => (k === i ? { ...x, volume: e.target.value } : x)))} />}
          <button type="button" className="icon-btn plain" aria-label={t('Remove {0}', r.name)} onClick={() => { setRows((l) => l.filter((_, k) => k !== i)); if (r.friendId !== undefined) setRemoved((l) => [...l, r.friendId!]); }}><Icon name="close" size={18} /></button>
        </div>
      ))}
      {suggestions.length > 0 && <div className="chips">{suggestions.map((r) => <button key={r.friendId ?? r.name} type="button" className="chip outline" onClick={() => setRows((l) => [...l, r])}><Icon name="plus" size={14} /> {r.name}</button>)}</div>}
      <form className="row" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <input className="input" value={name} maxLength={NAME_MAX} placeholder={t('First name')} aria-label={t('First name')} onChange={(e) => setName(e.target.value)} />
        <button type="submit" className="btn" disabled={cleanName(name) === ''}>{t('Add')}</button>
      </form>
      <button type="button" className="btn primary big" onClick={() => void save()}>{t('Save')}</button>
    </Sheet>
  );
}
