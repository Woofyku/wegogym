import { lang, t, tr } from '../i18n';
import { widgetState } from '../domain/widget';
import { tellWidgets } from './lib/native';
import { todayISO } from './lib/time';
import { importNotebooks } from '../domain/import/cleanup';
import { dropHeld, holdSession, restoreHeld } from './lib/pending';
import { protectStorage } from './lib/backup-file';
import { applyLook, loadSettings, storeSettings, type Settings } from './lib/settings';
import { gymById, gymHere, gymOf, viewFrom, type Gym, type LocalView } from '../domain/gyms';
import type { ImportInput } from '../domain/import/importer';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { WegogymDB } from '../data/db';
import { createRepo, type Repo } from '../data/repo';
import type { DayTarget } from '../domain/nutrition';
import { emptyPlan } from '../domain/planning';
import type { Friend, Profile } from '../domain/friends';
import { mergeLive, type LiveFriend } from '../domain/friends-live';
import type { BodyEntry, Exercise, Intake, Meal, MyFood, Plan, Playlist, Run, Session, Shoe } from '../domain/types';

export interface AppData {
  exercises: Exercise[];
  playlists: Playlist[];
  /** Toutes les séances, y compris celle en cours. */
  sessions: Session[];
  plan: Plan;
  runs: Run[];
  shoes: Shoe[];
  /** Poids du corps et mensurations, du plus récent au plus ancien. */
  body: BodyEntry[];
  /** Du plus récent au plus ancien ; les photos se lisent une par une avec `repo.getImage`. */
  meals: Meal[];
  intakes: Intake[];
  /** Produits scannés, aliments créés et favoris. */
  foods: MyFood[];
  /** Objectif de la journée ; null = pas choisi. */
  target: DayTarget | null;
  /** Cartes reçues des amis. */
  friends: Friend[];
  /** null tant que rien n'a été choisi ni partagé. */
  profile: Profile | null;
  settings: Settings;
}

interface Toast {
  id: number;
  text: string;
  error: boolean;
}

export interface Store {
  repo: Repo;
  data: AppData;
  /** Séances terminées ou importées (l'historique et les statistiques ne voient pas la séance en cours). */
  history: Session[];
  /** Séance en cours, s'il y en a une. */
  active: Session | null;
  /** Salle où l'on est : celle de la séance en cours, sinon la dernière choisie. */
  gym: Gym;
  /** Les exos et l'historique vus depuis cette salle : tout ce qui compare des charges. */
  local: LocalView;
  /** Change de salle ; la séance en cours suit. */
  setGym: (id: string) => Promise<void>;
  reload: () => Promise<void>;
  /** Attend que les séances modifiées soient vraiment écrites en base. */
  settled: () => Promise<void>;
  /** Remplace une séance en mémoire tout de suite et l'enregistre (écriture en file, dans l'ordre). */
  commitSession: (s: Session) => Promise<void>;
  /** Efface une séance, après les écritures en attente : elle ne peut pas réapparaître. */
  dropSession: (id: string) => Promise<void>;
  /** Change mon profil (créé, avec son identifiant, à la première fois). */
  /** `photo` : une nouvelle photo ; pour l'enlever, `photoId: undefined`. */
  saveProfile: (patch: Partial<Omit<Profile, 'id'>>, photo?: Uint8Array) => Promise<Profile>;
  /** Range ce que le serveur d'amis a donné ; rend les prénoms des nouveaux et de ceux ajoutés à une séance. */
  mergeFriends: (live: readonly LiveFriend[]) => Promise<{ added: string[]; joined: string[] }>;
  /** Change un ou plusieurs réglages, tout de suite à l'écran puis en base. */
  saveSettings: (patch: Partial<Settings>) => Promise<void>;
  toast: (text: string, error?: boolean) => void;
  toasts: Toast[];
}

const Ctx = createContext<Store | null>(null);

export const useStore = (): Store => {
  const s = useContext(Ctx);
  if (!s) throw new Error('useStore outside <StoreProvider>');
  return s;
};

/** Court, pour tenir dans un lien : 12 caractères au hasard. */
const randomId = (): string => btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(9)))).replace(/\+/g, '-').replace(/\//g, '_');

const isFinished = (s: Session): boolean => s.source === 'import' || s.endedAt !== null;

let sharedRepo: Repo | null = null;
const defaultRepo = (): Repo => (sharedRepo ??= createRepo(new WegogymDB()));

export function StoreProvider({ children, repo: given, seed }: { children: ReactNode; repo?: Repo; seed?: ImportInput[] }) {
  const repo = useMemo(() => given ?? defaultRepo(), [given]);
  const [data, setData] = useState<AppData | null>(null);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [fatal, setFatal] = useState<string | null>(null);
  const queue = useRef<Promise<unknown>>(Promise.resolve());
  const seq = useRef(0);
  /** Derniers réglages : deux changements très rapprochés ne s'écrasent pas. */
  const current = useRef<Settings | null>(null);

  const load = useCallback(async (): Promise<AppData> => {
    const [exercises, playlists, sessions, plan, runs, body, meals, intakes, shoes, friends, profile, settings, foods, target] = await Promise.all([repo.listExercises(), repo.listPlaylists(), repo.listSessions(), repo.getPlan(), repo.listRuns(), repo.listBody(), repo.listMeals(), repo.listIntakes(), repo.listShoes(), repo.listFriends(), repo.getProfile(), loadSettings(repo), repo.listFoods(), repo.getTarget()]);
    current.current = settings;
    applyLook(settings);
    return { exercises, playlists, sessions, plan: plan ?? emptyPlan(), runs, body, meals, intakes, shoes, friends, profile, settings, foods, target };
  }, [repo]);

  const reload = useCallback(async () => {
    for (;;) {
      const before = queue.current;
      await before;
      const fresh = await load();
      // modifié pendant la lecture (les amis arrivent en arrière-plan) : ce qu'on a lu est déjà vieux
      if (queue.current === before) return setData(fresh);
    }
  }, [load]);

  const settled = useCallback(async () => { await queue.current; }, []);

  useEffect(() => {
    let live = true;
    (async () => {
      try {
        await repo.ensureLibrary();
        await restoreHeld((s) => repo.saveSession(s));
        await repo.migrate();
        // premier lancement : import automatique des carnets embarqués (une seule fois)
        if (seed && seed.length > 0 && !(await repo.getSetting('seeded', false))) {
          // arrivé par le lien d'un ami : ce n'est pas le téléphone du carnet, l'appli démarre vide
          const invited = window.location.hash.startsWith('#/friend/');
          if (!invited && (await repo.listSessions()).length === 0) await repo.applyImport(importNotebooks(seed));
          await repo.setSetting('seeded', true);
        }
        const d = await load();
        if (live) setData(d);
      } catch (e) {
        if (live) setFatal(e instanceof Error ? e.message : String(e));
      }
    })();
    return () => {
      live = false;
    };
  }, [repo, load, seed]);

  const toast = useCallback((text: string, error = false) => {
    const id = ++seq.current;
    setToasts((t) => [...t.slice(-1), { id, text: tr(text), error }]);
    setTimeout(() => setToasts((t) => t.filter((x) => x.id !== id)), error ? 4500 : 2200);
  }, []);

  const commitSession = useCallback(
    async (s: Session) => {
      const release = holdSession(s);
      setData((d) => (d ? { ...d, sessions: d.sessions.some((x) => x.id === s.id) ? d.sessions.map((x) => (x.id === s.id ? s : x)) : [s, ...d.sessions] } : d));
      queue.current = queue.current.then(() => repo.saveSession(s)).catch((e: unknown) => {
        toast(e instanceof Error ? e.message : t('Could not save.'), true);
      }).then(release);
      await queue.current;
    },
    [repo, toast],
  );

  const dropSession = useCallback(
    async (id: string) => {
      dropHeld();
      queue.current = queue.current.then(() => repo.deleteSession(id)).catch(() => toast(t('Could not save.'), true));
      await reload();
    },
    [repo, reload, toast],
  );

  const hasWork = !!data && (data.meals.length > 0 || data.intakes.length > 0 || data.sessions.some((s) => s.source === 'app'));
  useEffect(() => {
    if (hasWork) void protectStorage();
  }, [hasWork]);

  const saveSettings = useCallback(
    async (patch: Partial<Settings>) => {
      const next = { ...current.current, ...patch } as Settings;
      current.current = next;
      // enregistré d'abord, montré ensuite : ce qu'on voit survit même si l'appli est fermée aussitôt
      await storeSettings(repo, patch);
      applyLook(current.current);
      setData((d) => (d ? { ...d, settings: current.current! } : d));
    },
    [repo],
  );

  const saveProfile = useCallback(
    async (patch: Partial<Omit<Profile, 'id'>>, photo?: Uint8Array) => {
      const known = await repo.getProfile();
      const next = await repo.saveProfile({ ...(known ?? { id: randomId(), name: '', scale: null }), ...patch }, photo);
      setData((d) => (d ? { ...d, profile: next } : d));
      return next;
    },
    [repo],
  );

  const mergeFriends = useCallback(
    async (live: readonly LiveFriend[]) => {
      let done = { added: [] as string[], joined: [] as string[], changed: false };
      // dans la file des enregistrements : part de ce qui vient d'être écrit, jamais d'un écran en retard
      queue.current = queue.current.then(async () => {
        const [friends, sessions, profile] = await Promise.all([repo.listFriends(), repo.listSessions(), repo.getProfile()]);
        const m = mergeLive({ meId: profile?.id ?? '', friends, history: sessions.filter(isFinished), live, now: new Date().toISOString() });
        for (const f of m.friends) await repo.saveFriend(f);
        for (const s of m.sessions) await repo.saveSession(s);
        done = { added: m.added.map((f) => f.name), joined: m.joined, changed: m.friends.length + m.sessions.length > 0 };
      }).catch(() => toast(t('Could not save.'), true));
      await queue.current;
      if (done.changed) await reload();
      return done;
    },
    [repo, reload, toast],
  );

  const history = useMemo(() => (data?.sessions ?? []).filter(isFinished), [data?.sessions]);
  const active = useMemo(() => data?.sessions.find((s) => !isFinished(s)) ?? null, [data?.sessions]);
  // les widgets de l'appli Android suivent ce qui est enregistré, et la couleur choisie
  useEffect(() => {
    if (data) tellWidgets(widgetState({ ...data, sessions: history, active, lang: lang(), today: todayISO() }));
  }, [data, history, active]);
  const activeGym = active ? gymOf(active) : null;
  const gym = useMemo(() => (data ? ((activeGym !== null ? gymById(data.settings.gyms, activeGym) : null) ?? gymHere(data.settings.gyms)) : null), [data?.settings.gyms, activeGym]);
  const local = useMemo(() => (gym ? viewFrom(gym, data?.exercises ?? [], history) : null), [gym, data?.exercises, history]);
  const setGym = useCallback(
    async (id: string) => {
      await saveSettings({ gyms: { ...current.current!.gyms, here: id } });
      if (active) await commitSession({ ...active, gym: id });
    },
    [active, commitSession, saveSettings],
  );

  if (fatal) {
    return (
      <div className="app">
        <div className="screen no-nav">
          <h1 className="page-title">WE GO GYM</h1>
          <p className="error" role="alert">{t('The local database could not be opened:')} {fatal}</p>
          <p className="muted">{t('Private browsing or a full disk can block it. Close this tab, open the app again and retry.')}</p>
        </div>
      </div>
    );
  }
  if (!data || !gym || !local) return <div className="loading" role="status">WE GO GYM</div>;

  const store: Store = { repo, data, history, active, gym, local, setGym, reload, settled, commitSession, dropSession, saveProfile, mergeFriends, saveSettings, toast, toasts };
  return <Ctx.Provider value={store}>{children}</Ctx.Provider>;
}
