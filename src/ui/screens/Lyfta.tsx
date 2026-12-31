import { useEffect, useMemo, useRef, useState } from 'react';
import { friendsUrl } from '../../data/friends-server';
import { fetchLyfta, looksLikeLyftaKey, type LyftaFailure } from '../../data/lyfta-server';
import { guessMuscle } from '../../domain/library';
import { isKnown, matchNames, planLyfta, readLyftaCsv, type LyftaWorkout, type Unit } from '../../domain/lyfta';
import { t, tn, tr, type Key } from '../../i18n';
import { BackButton } from '../components';
import { Icon } from '../icons';
import { dayMonth, toISODate } from '../lib/time';
import { ExercisePicker } from '../Pickers';
import { go, href } from '../router';
import { useStore } from '../store';

const FAILURE: Record<LyftaFailure, Key> = {
  key: 'Lyfta refused this key. Create a new one, then paste it here.',
  busy: 'Too many requests to Lyfta. Try again in a minute.',
  offline: 'Your server does not answer. Check the connection, then try again.',
  lyfta: 'Lyfta does not answer as expected. Try again later, or use a file.',
};
const FILE_MAX = 5 * 1024 * 1024;

interface Found { workouts: LyftaWorkout[]; unit: Unit | null }

export function Lyfta() {
  const { data, gym, repo, reload, saveSettings, toast } = useStore();
  const key = data.settings.lyfta;
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [found, setFound] = useState<Found | null>(null);
  const [unit, setUnit] = useState<Unit>('kg');
  const [where, setWhere] = useState(gym.id);
  /** Ce que la personne a corrigé ; null = créer l'exo. */
  const [mine, setMine] = useState<ReadonlyMap<string, string | null>>(new Map());
  const [picking, setPicking] = useState<string | null>(null);
  const file = useRef<HTMLInputElement>(null);

  const show = (f: Found): void => {
    setMine(new Map());
    setUnit(f.unit ?? 'kg');
    setFound(f);
  };
  const load = async (k: string, isNew: boolean): Promise<void> => {
    setBusy(true);
    setError(null);
    const r = await fetchLyfta(k);
    if (r.ok) {
      if (isNew) await saveSettings({ lyfta: k });
      setText('');
      show(r);
    } else setError(t(FAILURE[r.why]));
    setBusy(false);
  };
  const latest = useRef(load);
  useEffect(() => {
    if (key) void latest.current(key, false);
    // une seule fois, à l'ouverture : la clé enregistrée relit Lyfta toute seule
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const read = async (f: File): Promise<void> => {
    setError(null);
    setFound(null);
    if (f.size > FILE_MAX) return setError(t('{0}: too large (5 MB maximum).', f.name));
    const r = readLyftaCsv(await f.text());
    if (r.ok) show(r);
    else setError(tr(r.error));
  };

  const fresh = useMemo(() => (found?.workouts ?? []).filter((w) => !isKnown(w, data.sessions)), [found, data.sessions]);
  const names = useMemo(() => matchNames(fresh.flatMap((w) => w.exercises.map((e) => e.name)), data.exercises), [fresh, data.exercises]);
  const choice = (n: string): string | null => (mine.has(n) ? mine.get(n)! : (names.get(n) ?? null));
  const nameOf = new Map(data.exercises.map((e) => [e.id, e.name]));
  const all = [...names.keys()].sort((a, b) => a.localeCompare(b));
  const unsure = all.filter((n) => names.get(n) === null);
  const sure = all.filter((n) => names.get(n) !== null);
  const days = fresh.map((w) => toISODate(w.start)).sort();

  const save = async (): Promise<void> => {
    setBusy(true);
    try {
      const plan = planLyfta(fresh, new Map(all.map((n) => [n, choice(n)])), data.exercises, { unit, gym: where });
      const c = await repo.applyImport({ ...plan, playlists: [] });
      await reload();
      toast(tn(c.sessionsAdded, '{0} workout imported', '{0} workouts imported'));
      go('history');
    } catch {
      setBusy(false);
      toast(t('Could not save.'), true);
    }
  };
  const row = (n: string) => (
    <button key={n} type="button" className="list-row" aria-label={t('{0}: {1}. Change', n, nameOf.get(choice(n) ?? '') ?? t('New exercise'))} onClick={() => setPicking(n)}>
      <span className="meta"><span className="name">{nameOf.get(choice(n) ?? '') ?? n}</span><br /><span className="sub">{choice(n) === null ? t('New exercise') : n}</span></span><Icon name="swap" size={18} />
    </button>
  );
  const chips = (label: string, options: readonly (readonly [string, string])[], on: string, pick: (id: string) => void) => (
    <div className="stack" style={{ gap: 6 }}>
      <b>{label}</b>
      <div className="chips" role="group" aria-label={label}>{options.map(([id, name]) => <button key={id} type="button" className={`chip${on === id ? ' on' : ' outline'}`} aria-pressed={on === id} onClick={() => pick(id)}>{name}</button>)}</div>
    </div>
  );

  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('settings')} /><h1>Lyfta</h1><span style={{ width: 44 }} /></div></header>
      {error && <p className="error" role="alert">{error}</p>}
      {busy && !found && <p className="muted" role="status">{t('Reading…')}</p>}

      {friendsUrl() && !found && !busy && (key
        ? <button type="button" className="btn primary big" onClick={() => void load(key, false)}>{t('Try again')}</button>
        : (
          <form className="card stack" onSubmit={(e) => { e.preventDefault(); const k = text.trim(); if (looksLikeLyftaKey(k)) void load(k, true); else setError(t(FAILURE.key)); }}>
            <ol className="steps">
              <li><a className="link" href="https://my.lyfta.app/community/api" target="_blank" rel="noopener noreferrer">{t('Create a key on Lyfta')}</a></li>
              <li>{t('Paste it here. It stays on this phone and only goes through your server.')}</li>
            </ol>
            <input className="input" type="password" autoComplete="off" spellCheck={false} aria-label={t('Lyfta key')} value={text} maxLength={512} onChange={(e) => setText(e.target.value)} />
            <button type="submit" className="btn primary big" disabled={!text.trim()}>{t('Connect')}</button>
          </form>
        ))}

      {found && (
        <>
          <section className="card flush divided" aria-label={t('Import summary')}>
            <div className="row between fact"><span>{t('New workouts')}</span><b>{fresh.length}</b></div>
            {found.workouts.length > fresh.length && <div className="row between fact"><span>{t('Already there')}</span><b>{found.workouts.length - fresh.length}</b></div>}
            {days.length > 0 && <div className="row between fact"><span>{t('Dates')}</span><b>{[...new Set([days[0]!, days.at(-1)!])].map((d) => `${dayMonth(d)} ${d.slice(0, 4)}`).join(' – ')}</b></div>}
          </section>
          {fresh.length > 0 && (
            <>
              <section className="card stack">
                {chips(t('Gym'), data.settings.gyms.list.map((g) => [g.id, g.name] as const), where, setWhere)}
                {chips(t('Weights in'), [['kg', 'kg'], ['lbs', 'lbs']], unit, (u) => setUnit(u as Unit))}
              </section>
              {unsure.length > 0 && <section className="stack" aria-label={t('To check')}><h2 className="section-title">{t('To check')}</h2><div className="card flush divided">{unsure.map(row)}</div></section>}
              {sure.length > 0 && <section className="stack" aria-label={t('Recognised')}><h2 className="section-title">{t('Recognised')}</h2><div className="card flush divided">{sure.map(row)}</div></section>}
              <button type="button" className="btn primary big" disabled={busy} onClick={() => void save()}>{tn(fresh.length, 'Import {0} workout', 'Import {0} workouts')}</button>
            </>
          )}
        </>
      )}

      {!busy && <button type="button" className="btn big" onClick={() => file.current?.click()}><Icon name="upload" size={20} /> {t('Choose a Lyfta file (.csv)')}</button>}
      <input ref={file} type="file" hidden aria-label={t('Lyfta file')} onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ''; if (f) void read(f); }} />
      {key && <div className="row between"><span className="muted small">{t('Key ending in {0}', key.slice(-4))}</span><button type="button" className="btn sm danger" onClick={() => void saveSettings({ lyfta: null })}>{t('Remove the key')}</button></div>}

      {picking !== null && (
        <ExercisePicker title={picking} near={guessMuscle(picking)} onClose={() => setPicking(null)} onPick={(e) => { setMine(new Map(mine).set(picking, e.id)); setPicking(null); }}
          extra={<button type="button" className="btn" onClick={() => { setMine(new Map(mine).set(picking, null)); setPicking(null); }}><Icon name="plus" size={18} /> {t('New exercise')}</button>} />
      )}
    </div>
  );
}
