import { t, tr, type Lang } from '../../i18n';
import { useEffect, useRef, useState } from 'react';
import { BACKUP_MAX_BYTES } from '../../data/backup';
import { docxToText } from '../../data/docx';
import { importNotebooks } from '../../domain/import/cleanup';
import type { ImportInput, ImportResult } from '../../domain/import/importer';
import { AiSettings } from '../AiSettings';
import { CloudSettings } from '../Cloud';
import { BackButton, ConfirmSheet, Sheet } from '../components';
import { leaveFriends } from '../../data/friends-server';
import { Icon } from '../icons';
import { MyAvatar } from '../Avatar';
import { PalettePicker } from '../PalettePicker';
import { go, href } from '../router';
import { useStore } from '../store';
import { protectStorage, useBackup } from '../lib/backup-file';
import { clock } from '../lib/rest';
import { REST_CHOICES, THEMES } from '../lib/settings';
import { dayMonth, nowISO, toISODate } from '../lib/time';

const TEXT_MAX = 5 * 1024 * 1024;

const LANGUAGES: [Lang, string][] = [['fr', 'Français'], ['en', 'English']];
const THEME_LABEL = { light: 'Light', dark: 'Night', auto: 'Phone' } as const;

export function Settings() {
  const { repo, reload, toast, data, saveSettings } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [wipe, setWipe] = useState(false);

  const backup = useBackup();
  const [safe, setSafe] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setSafe, () => setSafe(false));
  }, []);
  const last = data.settings.backup.lastAt;
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > BACKUP_MAX_BYTES) return toast(t('This file is too large for a backup.'), true);
    try {
      setPending(await f.text());
    } catch {
      // fichier resté dans le nuage, ou déplacé entre-temps
      toast(t('This file cannot be read. Download it to the phone first.'), true);
    }
  };
  const restore = async (mode: 'merge' | 'replace') => {
    if (pending === null) return;
    const r = await repo.importBackup(pending, mode);
    setPending(null);
    if (!r.ok) return toast(r.error, true);
    // le fichier contient déjà tout ce qui est maintenant sur le téléphone
    if (mode === 'replace') await repo.setSetting('backup', { lastAt: nowISO(), snoozedAt: null });
    await reload();
    toast(t('Restored {0} workouts, {1} exercises', r.counts.sessions, r.counts.exercises));
  };
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href()} /><h1>{t('Settings')}</h1><span style={{ width: 44 }} /></div></header>
      <a className="card row profile-link" href={href('profile')}><MyAvatar size={48} /><b className="meta">{t('My profile')}</b><Icon name="chevron" size={18} /></a>
      <section className="card stack">
        <span className="row"><Icon name="globe" /><b>{t('Language')}</b></span>
        <div className="chips" role="group" aria-label={t('Language')}>
          {LANGUAGES.map(([id, name]) => <button key={id} type="button" lang={id} className={`chip${data.settings.language === id ? ' on' : ' outline'}`} aria-pressed={data.settings.language === id} onClick={() => void saveSettings({ language: id })}>{name}</button>)}
        </div>
        <span className="row" style={{ marginTop: 6 }}><Icon name="sun" /><b>{t('Appearance')}</b></span>
        <div className="chips" role="group" aria-label={t('Appearance')}>
          {THEMES.map((id) => <button key={id} type="button" className={`chip${data.settings.theme === id ? ' on' : ' outline'}`} aria-pressed={data.settings.theme === id} onClick={() => void saveSettings({ theme: id })}>{t(THEME_LABEL[id])}</button>)}
        </div>
        <PalettePicker />
      </section>
      <section className="card stack" aria-label={t('Rest timer')}>
        <span className="row"><Icon name="timer" /><b>{t('Rest timer')}</b></span>
        <div className="chips" role="group" aria-label={t('Rest between sets')}>
          <button type="button" className={`chip${data.settings.restSeconds === null ? ' on' : ' outline'}`} aria-pressed={data.settings.restSeconds === null} onClick={() => void saveSettings({ restSeconds: null })}>{t('Off')}</button>
          {REST_CHOICES.map((n) => <button key={n} type="button" className={`chip${data.settings.restSeconds === n ? ' on' : ' outline'}`} aria-pressed={data.settings.restSeconds === n} onClick={() => void saveSettings({ restSeconds: n })}>{clock(n)}</button>)}
        </div>
      </section>
      <a className="card row between" href={href('friends')} style={{ textDecoration: 'none', color: 'inherit' }}><span className="row"><Icon name="users" /><b>{t('Friends')}</b></span><Icon name="chevron" size={18} /></a>
      <a className="card row between" href={href('home')} style={{ textDecoration: 'none', color: 'inherit' }}><span className="row"><Icon name="home" /><b>{t('My home screen')}</b></span><Icon name="chevron" size={18} /></a>
      <a className="card row between" href={href('outfit')} style={{ textDecoration: 'none', color: 'inherit' }}><span className="row"><Icon name="shirt" /><b>{t('My character')}</b></span><Icon name="chevron" size={18} /></a>
      <CloudSettings />
      <AiSettings />
      <section className="card flush divided">
        <a className="list-row" href={href('import')}><Icon name="upload" /><span className="meta"><span className="name">{t('Import notebooks')}</span><br /><span className="sub">{t('Word (.docx) or text files')}</span></span><Icon name="chevron" size={18} /></a>
        {backup.canSend && <button type="button" className="list-row" disabled={backup.busy} onClick={() => void backup.send()}><Icon name="share" /><span className="meta"><span className="name">{t('Send a backup')}</span><br /><span className="sub">{t('Drive, iCloud, mail…')}</span></span></button>}
        <button type="button" className="list-row" disabled={backup.busy} onClick={() => void backup.save()}><Icon name="download" /><span className="meta"><span className="name">{t('Export a backup')}</span><br /><span className="sub">{last ? t('Last one: {0}', dayMonth(toISODate(new Date(last)))) : t('Everything in one file')}</span></span></button>
        <button type="button" className="list-row" onClick={() => fileRef.current?.click()}><Icon name="upload" /><span className="meta"><span className="name">{t('Restore a backup')}</span><br /><span className="sub">{t('Merge into, or replace, your data')}</span></span></button>
        <div className="list-row" style={{ cursor: 'default' }}><Icon name="shield" /><span className="meta"><span className="name">{t('Protected storage')}</span><br /><span className="sub">{safe ? t('On: the phone will not clear your workouts') : t('Not granted by the browser yet')}</span></span>{safe === false && <button type="button" className="btn sm" onClick={async () => { const ok = await protectStorage(); setSafe(ok); if (!ok) toast(t('The browser said no for now. Installing the app on your home screen helps.'), true); }}>{t('Turn on')}</button>}</div>
        <input ref={fileRef} type="file" accept="application/json,.json,text/plain,.txt" hidden aria-label={t('Backup file')} onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </section>
      <p className="muted small" style={{ margin: 0 }}>{data.exercises.length} {t('exercises')} · {data.playlists.length} {t('playlists')} · {data.sessions.length} {data.settings.drive ? t('workouts') : t('workouts. Your data stays on this phone.')} <a className="link" href={`${import.meta.env.BASE_URL}models/LICENSE.txt`}>{t('3D models licence')}</a></p>
      <button type="button" className="btn big danger" onClick={() => setWipe(true)}><Icon name="trash" size={18} /> {t('Delete all my data')}</button>
      {backup.sheet}
      {pending !== null && (
        <Sheet title={t('Restore a backup')} onClose={() => setPending(null)}>
          <button type="button" className="btn primary big" onClick={() => void restore('merge')}>{t('Merge with my data')}</button>
          <button type="button" className="btn danger big" onClick={() => void restore('replace')}>{t('Replace my data')}</button>
        </Sheet>
      )}
      {wipe && <ConfirmSheet title={t('Delete everything?')} text={t('All workouts, playlists and settings are erased from this phone. Export a backup first if unsure.')} confirm={t('Delete all my data')} onClose={() => setWipe(false)} onConfirm={async () => { if (data.profile?.secret) void leaveFriends(data.profile.secret); await repo.wipeAll(); await repo.ensureLibrary(); await repo.setSetting('seeded', true); await reload(); setWipe(false); toast(t('All data deleted')); go(); }} />}
    </div>
  );
}

export function ImportScreen() {
  const { repo, reload, toast } = useStore();
  const [result, setResult] = useState<ImportResult | null>(null);
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);

  const read = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setBusy(true);
    const inputs: ImportInput[] = [];
    const errs: string[] = [];
    for (const f of Array.from(files).slice(0, 20)) {
      if (/\.docx$/i.test(f.name)) {
        const r = await docxToText(await f.arrayBuffer());
        if (r.ok) inputs.push({ name: f.name.replace(/\.docx$/i, ''), text: r.text });
        else errs.push(`${f.name}: ${tr(r.error)}`);
      } else if (f.size <= TEXT_MAX) {
        inputs.push({ name: f.name.replace(/\.\w+$/, ''), text: await f.text() });
      } else errs.push(t('{0}: too large (5 MB maximum).', f.name));
    }
    setErrors(errs);
    setResult(inputs.length ? importNotebooks(inputs) : null);
    setBusy(false);
  };
  const apply = async () => {
    if (!result) return;
    const c = await repo.applyImport(result);
    await reload();
    toast(t('Imported {0} workouts and {1} playlists', c.sessionsAdded, c.playlistsAdded));
    go();
  };
  const st = result?.stats;
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('settings')} /><h1>{t('Import notebooks')}</h1><span style={{ width: 44 }} /></div></header>
      <label className="btn primary big" style={{ cursor: 'pointer' }}>
        <Icon name="upload" size={20} /> {busy ? t('Reading…') : t('Choose files')}
        <input type="file" multiple hidden accept=".docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label={t('Notebook files')} onChange={(e) => { void read(e.target.files); e.target.value = ''; }} />
      </label>
      <p className="muted small" style={{ margin: 0 }}>{t('Pick your Word notebooks (.docx) or text files. Nothing leaves your phone. Importing twice never duplicates anything.')}</p>
      {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
      {result && st && (
        <>
          <section className="card stat3" aria-label={t('Import summary')}>
            <div><b>{st.documents}</b><span>{t('notebooks')}</span></div>
            <div><b>{st.sessions}</b><span>{t('workouts')}</span></div>
            <div><b>{st.exercises}</b><span>{t('exercises')}</span></div>
          </section>
          <section className="card stack" aria-label={t('Playlists to create')}>
            <span className="sep-title">{t('Playlists')}</span>
            {result.playlists.map((p) => <div key={p.id} className="row between"><b style={{ fontStretch: '116%', fontWeight: 700, fontSize: 18 }}>{p.name}</b><span className="muted small">{p.slots.length} {t('exercises')}</span></div>)}
          </section>
          {(result.review.length > 0 || result.mergeSuggestions.length > 0 || result.ambiguousNames.length > 0) && (
            <section className="card stack" aria-label={t('To check')}>
              <span className="sep-title">{t('To check')} ({st.toReview})</span>
              <p className="muted small" style={{ margin: 0 }}>{t('These lines were kept as written. Nothing is lost; fix them later from the exercise page.')}</p>
              {result.mergeSuggestions.slice(0, 6).map((m, i) => <div key={i} className="review">{t('Same exercise?')} <code>{m.a}</code> {t('and')} <code>{m.b}</code></div>)}
              {result.ambiguousNames.slice(0, 4).map((a, i) => <div key={i} className="review">{t('Two meanings:')} <code>{a.name}</code> ({a.contexts.join(', ')})</div>)}
              {result.review.slice(0, 12).map((r, i) => <div key={i} className="review"><code>{r.raw}</code> <span className="muted">· {r.doc}, {t('line')} {r.line}</span></div>)}
              {result.review.length > 12 && <span className="muted small">… {t('and')} {result.review.length - 12} {t('more')}</span>}
            </section>
          )}
          <button type="button" className="btn primary big" onClick={apply}>{t('Import')} {st.sessions} {t('workouts')}</button>
        </>
      )}
    </div>
  );
}
