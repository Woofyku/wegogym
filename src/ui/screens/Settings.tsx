import { useEffect, useRef, useState } from 'react';
import { BACKUP_MAX_BYTES } from '../../data/backup';
import { docxToText } from '../../data/docx';
import { importNotebooks } from '../../domain/import/cleanup';
import type { ImportInput, ImportResult } from '../../domain/import/importer';
import { BackButton, ConfirmSheet, Sheet } from '../components';
import { Icon } from '../icons';
import { go, href } from '../router';
import { useStore } from '../store';
import { protectStorage, useBackup } from '../lib/backup-file';
import { clock } from '../lib/rest';
import { REST_CHOICES } from '../lib/settings';
import { dayMonth, nowISO, toISODate } from '../lib/time';

const TEXT_MAX = 5 * 1024 * 1024;

export function Settings() {
  const { repo, reload, toast, data, saveSettings } = useStore();
  const fileRef = useRef<HTMLInputElement>(null);
  const [pending, setPending] = useState<string | null>(null);
  const [wipe, setWipe] = useState(false);

  const exportAll = useBackup();
  const [safe, setSafe] = useState<boolean | null>(null);
  useEffect(() => {
    void navigator.storage?.persisted?.().then(setSafe, () => setSafe(false));
  }, []);
  const last = data.settings.backup.lastAt;
  const pick = async (f: File | undefined) => {
    if (!f) return;
    if (f.size > BACKUP_MAX_BYTES) return toast('This file is too large for a backup.', true);
    setPending(await f.text());
  };
  const restore = async (mode: 'merge' | 'replace') => {
    if (pending === null) return;
    const r = await repo.importBackup(pending, mode);
    setPending(null);
    if (!r.ok) return toast(r.error, true);
    // le fichier contient déjà tout ce qui est maintenant sur le téléphone
    if (mode === 'replace') await repo.setSetting('backup', { lastAt: nowISO(), snoozedAt: null });
    await reload();
    toast(`Restored ${r.counts.sessions} workouts, ${r.counts.exercises} exercises`);
  };
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href()} /><h1>Settings</h1><span style={{ width: 44 }} /></div></header>
      <section className="card stack" aria-label="Rest timer">
        <span className="row"><Icon name="timer" /><b>Rest timer</b></span>
        <div className="chips" role="group" aria-label="Rest between sets">
          <button type="button" className={`chip${data.settings.restSeconds === null ? ' on' : ' outline'}`} aria-pressed={data.settings.restSeconds === null} onClick={() => void saveSettings({ restSeconds: null })}>Off</button>
          {REST_CHOICES.map((n) => <button key={n} type="button" className={`chip${data.settings.restSeconds === n ? ' on' : ' outline'}`} aria-pressed={data.settings.restSeconds === n} onClick={() => void saveSettings({ restSeconds: n })}>{clock(n)}</button>)}
        </div>
      </section>
      <section className="card flush divided">
        <a className="list-row" href={href('import')}><Icon name="upload" /><span className="meta"><span className="name">Import notebooks</span><br /><span className="sub">Word (.docx) or text files</span></span><Icon name="chevron" size={18} /></a>
        <button type="button" className="list-row" onClick={() => void exportAll()}><Icon name="download" /><span className="meta"><span className="name">Export a backup</span><br /><span className="sub">{last ? `Last one: ${dayMonth(toISODate(new Date(last)))}` : 'Everything in one file'}</span></span></button>
        <button type="button" className="list-row" onClick={() => fileRef.current?.click()}><Icon name="upload" /><span className="meta"><span className="name">Restore a backup</span><br /><span className="sub">Merge into, or replace, your data</span></span></button>
        <div className="list-row" style={{ cursor: 'default' }}><Icon name="shield" /><span className="meta"><span className="name">Protected storage</span><br /><span className="sub">{safe ? 'On: the phone will not clear your workouts' : 'Not granted by the browser yet'}</span></span>{safe === false && <button type="button" className="btn sm" onClick={async () => { const ok = await protectStorage(); setSafe(ok); if (!ok) toast('The browser said no for now. Installing the app on your home screen helps.', true); }}>Turn on</button>}</div>
        <input ref={fileRef} type="file" accept="application/json,.json" hidden aria-label="Backup file" onChange={(e) => { void pick(e.target.files?.[0]); e.target.value = ''; }} />
      </section>
      <p className="muted small" style={{ margin: 0 }}>{data.exercises.length} exercises · {data.playlists.length} playlists · {data.sessions.length} workouts. Your data stays on this phone. <a className="link" href={`${import.meta.env.BASE_URL}models/LICENSE.txt`}>3D models licence</a></p>
      <button type="button" className="btn big danger" onClick={() => setWipe(true)}><Icon name="trash" size={18} /> Delete all my data</button>
      {pending !== null && (
        <Sheet title="Restore a backup" onClose={() => setPending(null)}>
          <button type="button" className="btn primary big" onClick={() => void restore('merge')}>Merge with my data</button>
          <button type="button" className="btn danger big" onClick={() => void restore('replace')}>Replace my data</button>
        </Sheet>
      )}
      {wipe && <ConfirmSheet title="Delete everything?" text="All workouts, playlists and settings are erased from this phone. Export a backup first if unsure." confirm="Delete all my data" onClose={() => setWipe(false)} onConfirm={async () => { await repo.wipeAll(); await repo.ensureLibrary(); await repo.setSetting('seeded', true); await reload(); setWipe(false); toast('All data deleted'); go(); }} />}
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
        else errs.push(`${f.name}: ${r.error}`);
      } else if (f.size <= TEXT_MAX) {
        inputs.push({ name: f.name.replace(/\.\w+$/, ''), text: await f.text() });
      } else errs.push(`${f.name}: too large (5 MB maximum).`);
    }
    setErrors(errs);
    setResult(inputs.length ? importNotebooks(inputs) : null);
    setBusy(false);
  };
  const apply = async () => {
    if (!result) return;
    const c = await repo.applyImport(result);
    await reload();
    toast(`Imported ${c.sessionsAdded} workouts and ${c.playlistsAdded} playlists`);
    go();
  };
  const st = result?.stats;
  return (
    <div className="screen no-nav">
      <header className="top"><div className="topbar"><BackButton to={href('settings')} /><h1>Import notebooks</h1><span style={{ width: 44 }} /></div></header>
      <label className="btn primary big" style={{ cursor: 'pointer' }}>
        <Icon name="upload" size={20} /> {busy ? 'Reading…' : 'Choose files'}
        <input type="file" multiple hidden accept=".docx,.txt,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document" aria-label="Notebook files" onChange={(e) => { void read(e.target.files); e.target.value = ''; }} />
      </label>
      <p className="muted small" style={{ margin: 0 }}>Pick your Word notebooks (.docx) or text files. Nothing leaves your phone. Importing twice never duplicates anything.</p>
      {errors.map((e) => <p key={e} className="error" role="alert">{e}</p>)}
      {result && st && (
        <>
          <section className="card stat3" aria-label="Import summary">
            <div><b>{st.documents}</b><span>notebooks</span></div>
            <div><b>{st.sessions}</b><span>workouts</span></div>
            <div><b>{st.exercises}</b><span>exercises</span></div>
          </section>
          <section className="card stack" aria-label="Playlists to create">
            <span className="sep-title">Playlists</span>
            {result.playlists.map((p) => <div key={p.id} className="row between"><b style={{ fontStretch: '116%', fontWeight: 700, fontSize: 18 }}>{p.name}</b><span className="muted small">{p.slots.length} exercises</span></div>)}
          </section>
          {(result.review.length > 0 || result.mergeSuggestions.length > 0 || result.ambiguousNames.length > 0) && (
            <section className="card stack" aria-label="To check">
              <span className="sep-title">To check ({st.toReview})</span>
              <p className="muted small" style={{ margin: 0 }}>These lines were kept as written. Nothing is lost; fix them later from the exercise page.</p>
              {result.mergeSuggestions.slice(0, 6).map((m, i) => <div key={i} className="review">Same exercise? <code>{m.a}</code> and <code>{m.b}</code></div>)}
              {result.ambiguousNames.slice(0, 4).map((a, i) => <div key={i} className="review">Two meanings: <code>{a.name}</code> ({a.contexts.join(', ')})</div>)}
              {result.review.slice(0, 12).map((r, i) => <div key={i} className="review"><code>{r.raw}</code> <span className="muted">· {r.doc}, line {r.line}</span></div>)}
              {result.review.length > 12 && <span className="muted small">… and {result.review.length - 12} more</span>}
            </section>
          )}
          <button type="button" className="btn primary big" onClick={apply}>Import {st.sessions} workouts</button>
        </>
      )}
    </div>
  );
}
