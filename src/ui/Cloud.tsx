import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { t, tn } from '../i18n';
import { deleteCopy, downloadCopy, driveEmail, listCopies, uploadCopy, type DriveFailure } from '../data/drive';
import { driveDue, foreignCopy, KEEP_COPIES, readDrive, type DriveCopy } from '../domain/cloud';
import { ConfirmSheet, Sheet } from './components';
import { Icon } from './icons';
import { clientId, dropToken, getToken, takeArrival, visitGoogle, welcomeBack, type Errand } from './lib/google';
import { dayMonth, nowISO, toISODate, todayISO } from './lib/time';
import { useStore } from './store';

const FAILURE = {
  offline: 'Google Drive cannot be reached. Check your connection.',
  login: 'Google asks you to sign in again.',
  full: 'Your Google Drive is full.',
  setup: 'Google Drive is not turned on for this app yet.',
  failed: 'Google Drive did not accept this. Try again later.',
} as const satisfies Record<DriveFailure, string>;

interface Cloud {
  busy: boolean;
  /** Dernier échec, affiché dans les réglages jusqu'au prochain essai. */
  problem: string | null;
  /** Ce qui n'est pas encore dans le Drive ; null aussi quand Drive n'est pas branché. */
  due: { workouts: number; meals: number } | null;
  connect: () => void;
  save: () => void;
  restore: () => void;
}
const Ctx = createContext<Cloud | null>(null);
export const useCloud = (): Cloud => {
  const c = useContext(Ctx);
  if (!c) throw new Error('useCloud outside <CloudProvider>');
  return c;
};

const when = (c: DriveCopy): string => `${dayMonth(toISODate(new Date(c.at)))}, ${new Date(c.at).toTimeString().slice(0, 5)}`;
const size = (c: DriveCopy): string => (c.workouts === null ? '' : tn(c.workouts, '{0} workout', '{0} workouts'));

/** Sauvegarde dans le Drive : envoi seul après une séance tant que l'accès est valable, sinon en un appui. Jamais d'écrasement d'une version venue d'ailleurs sans demander. */
export function CloudProvider({ children }: { children: ReactNode }) {
  const { repo, data, active, reload, settled, saveSettings, toast } = useStore();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [foreign, setForeign] = useState<DriveCopy | null>(null);
  const [copies, setCopies] = useState<DriveCopy[] | null>(null);
  const [chosen, setChosen] = useState<DriveCopy | null>(null);
  const running = useRef(false);
  /** Envoi automatique déjà tenté pour cet état, ou à ne pas retenter tout seul après un échec ou un refus. */
  const tried = useRef('');
  const hush = useRef(false);
  const drive = data.settings.drive;
  // relu à chaque étape : un envoi peut durer, l'utilisateur a pu se déconnecter entre-temps
  const now = useRef(drive);
  const shown = useRef(drive);
  // seulement quand le réglage change vraiment : un affichage en retard ne doit pas effacer une connexion toute neuve
  if (shown.current !== drive) {
    shown.current = drive;
    now.current = drive;
  }
  const due = drive && clientId() ? driveDue(data.sessions, data.meals, drive.lastAt) : null;

  const leave = (errand: Errand) => {
    if (navigator.onLine === false) return say(t(FAILURE.offline));
    if (!visitGoogle(errand, now.current?.email ?? null)) say(t(FAILURE.failed));
  };
  const say = (text: string, detail = '') => {
    toast(text, true);
    setProblem(detail ? `${text} (${detail})` : text);
  };
  const failed = ({ why, detail }: { why: DriveFailure; detail?: string }) => {
    if (why === 'login') dropToken();
    say(t(FAILURE[why]), detail);
  };
  /** Une seule opération à la fois. */
  const alone = async (job: () => Promise<void>) => {
    if (running.current) return;
    running.current = true;
    hush.current = true;
    setBusy(true);
    setProblem(null);
    document.documentElement.dataset.busy = 'drive'; // une mise à jour de l'appli attend la fin de l'envoi
    try {
      await job();
    } catch (e) {
      say(t(FAILURE.failed), e instanceof Error ? e.name : '');
    } finally {
      running.current = false;
      delete document.documentElement.dataset.busy;
      setBusy(false);
    }
  };

  const send = async (token: string, accept: DriveCopy | null) => {
    const d = now.current;
    if (!d) return;
    const list = await listCopies(token);
    if (!list.ok) return failed(list);
    const other = foreignCopy(list.value, { device: d.device, seenId: accept?.id ?? d.seenId });
    if (other) return setForeign(other);
    await settled(); // la dernière série est bien écrite avant la copie
    const at = nowISO();
    const { json, skippedPhotos } = await repo.exportAll();
    const workouts = (await repo.listSessions()).length;
    const sent = await uploadCopy(token, json, { name: `wegogym-backup-${todayISO()}.json`, workouts, device: d.device });
    if (!sent.ok) return failed(sent);
    // les plus anciennes partent seulement une fois la nouvelle arrivée ; un échec ici ne perd rien
    for (const old of list.value.slice(KEEP_COPIES - 1)) await deleteCopy(token, old.id);
    hush.current = false; // envoyé : la prochaine séance pourra partir seule
    if (!now.current) return;
    await saveSettings({ drive: { ...now.current, lastAt: at, seenId: accept?.id ?? now.current.seenId }, backup: { lastAt: at, snoozedAt: null } });
    toast(skippedPhotos > 0 ? `${t('Saved to Google Drive')}, ${tn(skippedPhotos, 'without the oldest meal photo', 'without the {0} oldest meal photos')}` : t('Saved to Google Drive'));
  };
  const show = async (token: string) => {
    const list = await listCopies(token);
    if (!list.ok) return failed(list);
    if (list.value.length === 0) return toast(t('No backup in your Google Drive yet.'), true);
    setCopies(list.value.slice(0, KEEP_COPIES));
  };
  const bring = (copy: DriveCopy, mode: 'merge' | 'replace') =>
    alone(async () => {
      const token = getToken();
      if (!token) return failed({ why: 'login' });
      const file = await downloadCopy(token, copy.id);
      if (!file.ok) return failed(file);
      await settled();
      const r = await repo.importBackup(file.value, mode);
      if (!r.ok) return toast(r.error, true);
      setForeign(null);
      setChosen(null);
      setCopies(null);
      // remplacé : le téléphone est identique à cette version. Fusionné : il en sait plus qu'elle, et le prochain envoi peut passer.
      const at = mode === 'replace' ? nowISO() : null;
      if (now.current) await saveSettings({ drive: { ...now.current, seenId: copy.id, lastAt: at ?? now.current.lastAt }, ...(at ? { backup: { lastAt: at, snoozedAt: null } } : {}) });
      await reload();
      toast(t('Restored {0} workouts, {1} exercises', r.counts.sessions, r.counts.exercises));
      if (mode === 'merge') await send(token, copy);
    });

  const run = (errand: Errand) => {
    const token = getToken();
    if (!token) return leave(errand);
    void alone(() => (errand === 'restore' ? show(token) : send(token, null)));
  };

  // retour de chez Google : on reprend ce qui était demandé
  const land = () => {
    const a = takeArrival();
    if (!a) return;
    const token = getToken();
    if (!a.ok || !token) {
      delete document.documentElement.dataset.busy;
      return say(!a.ok && a.why === 'cancelled' ? t('Google Drive was not connected.') : t(FAILURE.failed), a.ok ? 'token' : a.why === 'cancelled' ? '' : 'login');
    }
    void alone(async () => {
      if (!now.current) {
        const d = { device: crypto.randomUUID(), email: await driveEmail(token), lastAt: null, seenId: null };
        now.current = d;
        await saveSettings({ drive: d });
      }
      await (a.errand === 'restore' ? show(token) : send(token, null));
    });
  };
  const landing = useRef(land);
  landing.current = land;
  useEffect(() => {
    landing.current();
    // Android peut garder l'appli ouverte derrière la page de Google : au retour seule l'adresse change, rien ne redémarre
    const moved = () => {
      if (!welcomeBack()) return;
      landing.current();
      window.dispatchEvent(new HashChangeEvent('hashchange')); // l'écran se recale sur l'adresse remise en place
    };
    // ou finir la connexion dans une autre fenêtre : on relit le réglage en revenant à l'écran
    const seen = () => {
      if (document.visibilityState !== 'visible' || running.current) return;
      void repo.getSetting<unknown>('drive', null).then(async (x) => { if (JSON.stringify(readDrive(x)) !== JSON.stringify(now.current) && !running.current) await reload(); }).catch(() => undefined);
    };
    window.addEventListener('hashchange', moved);
    document.addEventListener('visibilitychange', seen);
    return () => {
      window.removeEventListener('hashchange', moved);
      document.removeEventListener('visibilitychange', seen);
    };
  }, [repo, reload]);

  // une séance vient de finir et l'accès est encore valable : l'envoi part seul, une fois par changement
  const mark = due ? `${due.workouts}-${due.meals}` : '';
  useEffect(() => {
    if (busy || running.current) return;
    if (hush.current) tried.current = mark;
    hush.current = false;
    if (!mark) tried.current = '';
    if (!mark || active || mark === tried.current || navigator.onLine === false || foreign) return;
    const token = getToken();
    if (!token) return;
    tried.current = mark;
    void alone(() => send(token, null));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mark, active, busy, foreign]);

  const cloud: Cloud = { busy, problem, due, connect: () => run('connect'), save: () => run('save'), restore: () => run('restore') };
  const pick = foreign ?? chosen;
  return (
    <Ctx.Provider value={cloud}>
      {children}
      {copies && !pick && (
        <Sheet title={t('Restore from Google Drive')} onClose={() => setCopies(null)}>
          <div className="card flush divided">
            {copies.map((c) => <button key={c.id} type="button" className="list-row" onClick={() => setChosen(c)}><span className="meta"><span className="name">{when(c)}</span><br /><span className="sub">{size(c)}</span></span><Icon name="chevron" size={18} /></button>)}
          </div>
        </Sheet>
      )}
      {pick && (
        <Sheet key={pick.id} title={foreign ? t('A backup is already in your Drive') : t('Restore from Google Drive')} onClose={() => { setForeign(null); setChosen(null); }}>
          <p className="muted" style={{ margin: 0 }}>{[when(pick), size(pick)].filter(Boolean).join(' · ')}</p>
          <button type="button" className="btn primary big" disabled={busy} onClick={() => void bring(pick, 'merge')}>{t('Merge with my data')}</button>
          <button type="button" className="btn danger big" disabled={busy} onClick={() => void bring(pick, 'replace')}>{t('Replace my data')}</button>
          {foreign && <button type="button" className="btn big ghost" disabled={busy} onClick={() => { const token = getToken(); if (!token) return failed({ why: 'login' }); setForeign(null); void alone(() => send(token, foreign)); }}>{t('Keep only what is on this phone')}</button>}
        </Sheet>
      )}
    </Ctx.Provider>
  );
}

/** Réglages : brancher Drive, sauvegarder, restaurer. Rien tant que l'appli n'a pas d'identifiant Google. */
export function CloudSettings() {
  const { data, saveSettings } = useStore();
  const cloud = useCloud();
  const [off, setOff] = useState(false);
  const drive = data.settings.drive;
  if (!clientId()) return null;
  return (
    <section className="card stack" aria-label={t('Google Drive')}>
      <span className="row between"><span className="row"><Icon name="cloud" /><b>{t('Google Drive')}</b></span>{drive && <button type="button" className="btn sm" onClick={() => setOff(true)}>{t('Disconnect')}</button>}</span>
      {drive ? (
        <>
          <span className="small muted" style={{ overflowWrap: 'anywhere' }}>{[drive.email, drive.lastAt ? t('Last one: {0}', dayMonth(toISODate(new Date(drive.lastAt)))) : t('Nothing saved yet')].filter(Boolean).join(' · ')}</span>
          <div className="row reminder-row">
            <button type="button" className="btn primary" disabled={cloud.busy} onClick={cloud.save}>{cloud.busy ? t('Saving…') : t('Save now')}</button>
            <button type="button" className="btn" disabled={cloud.busy} onClick={cloud.restore}>{t('Restore')}</button>
          </div>
        </>
      ) : (
        <>
          <span className="small">{t('Your backups go to a private folder in your own Drive. The app sees nothing else there.')}</span>
          <button type="button" className="btn primary big" disabled={cloud.busy} onClick={cloud.connect}>{cloud.busy ? t('Connecting…') : t('Connect Google Drive')}</button>
        </>
      )}
      {cloud.problem && !cloud.busy && <p className="error" role="alert" style={{ margin: 0 }}>{cloud.problem}</p>}
      {off && <ConfirmSheet title={t('Disconnect Google Drive?')} text={t('Your backups stay in your Drive. This phone stops sending new ones.')} confirm={t('Disconnect')} onClose={() => setOff(false)} onConfirm={() => { dropToken(); setOff(false); void saveSettings({ drive: null }); }} />}
    </section>
  );
}

/** Sur l'accueil et le récap d'une séance : un appui suffit quand l'accès d'une heure a expiré. */
export function CloudReminder() {
  const { due, busy, save } = useCloud();
  if (!due) return null;
  return (
    <section className="card reminder" aria-label={t('Backup reminder')}>
      <span className="row"><span style={{ color: 'var(--ac)', display: 'flex' }}><Icon name="cloud" size={24} /></span><b>{[due.workouts > 0 && tn(due.workouts, '{0} workout', '{0} workouts'), due.meals > 0 && tn(due.meals, '{0} meal', '{0} meals')].filter(Boolean).join(` ${t('and')} `)} {t('not backed up yet')}</b></span>
      <button type="button" className="btn primary" disabled={busy} onClick={save}>{busy ? t('Saving…') : t('Save to Google Drive')}</button>
    </section>
  );
}
