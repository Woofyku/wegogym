import type { MediaRow, WegogymDB } from './db';
import {
  BACKUP_MAX_IMAGES,
  BACKUP_PHOTO_BUDGET,
  BodySchema,
  ExerciseSchema,
  FoodSchema,
  FriendSchema,
  IntakeSchema,
  MealSchema,
  PlanSchema,
  PlaylistSchema,
  ProfileSchema,
  RunSchema,
  ShoeSchema,
  SessionSchema,
  TargetSchema,
  createBackup,
  parseBackup,
} from './backup';
import { FRIENDS_MAX, type Friend, type Profile } from '../domain/friends';
import { mergeProfile } from '../domain/profile';
import type { DayTarget } from '../domain/nutrition';
import { LIBRARY } from '../domain/library';
import { fromBase64, toBase64, validateImage } from '../domain/media';
import { GYMS_MAX, readGyms, type Gyms } from '../domain/gyms';
import { exerciseHistory as computeHistory, personalRecords } from '../domain/stats';
import { cleanData, type DataSet } from '../domain/import/cleanup';
import type { ImportResult } from '../domain/import/importer';
import { emptyPlan, sanitizePlan } from '../domain/planning';
import type { BodyEntry, Exercise, Intake, Meal, MyFood, Plan, Playlist, PlaylistSlot, Run, Session, Shoe } from '../domain/types';

export interface ImportCounts {
  exercisesAdded: number;
  exercisesUpdated: number;
  playlistsAdded: number;
  sessionsAdded: number;
}

const DATA_VERSION_KEY = 'dataVersion';
const DATA_VERSION = 2;

const LIB_BY_ID = new Map(LIBRARY.map((e) => [e.id, e]));
const union = (a: string[], b: string[]): string[] => [...new Set([...a, ...b])];

/** Fusion d'un exo importé dans un exo existant, sans écraser les choix de l'utilisateur. */
function mergeIncoming(existing: Exercise, incoming: Exercise): Exercise {
  const lib = LIB_BY_ID.get(existing.id);
  const untouched = lib !== undefined && existing.name === lib.name; // jamais renommé
  const name = untouched ? incoming.name : existing.name;
  return {
    ...existing,
    name,
    aliases: union(existing.aliases, incoming.aliases).filter((a) => a !== name),
    muscle: existing.muscle ?? incoming.muscle,
    secondary: existing.secondary.length ? existing.secondary : incoming.secondary,
    goalKg: existing.goalKg ?? incoming.goalKg,
    equipment: existing.equipment ?? incoming.equipment,
    bodyweight: existing.bodyweight || incoming.bodyweight,
    defaultSetup: existing.defaultSetup ?? incoming.defaultSetup,
  };
}

/** Remplace un exo par un autre dans les créneaux : il n'y apparaît ensuite qu'une fois, avec une seule référence. */
function mergeInSlots(slots: PlaylistSlot[], fromId: string, toId: string): PlaylistSlot[] {
  const seen = new Set<string>();
  const out: PlaylistSlot[] = [];
  for (const sl of slots) {
    const exerciseIds = [...new Set(sl.exerciseIds.map((i) => (i === fromId ? toId : i)))].filter((i) => !seen.has(i));
    if (exerciseIds.length === 0) continue;
    for (const i of exerciseIds) seen.add(i);
    const references = sl.references
      ?.map((r) => (r.exerciseId === fromId ? { ...r, exerciseId: toId } : r))
      .filter((r, i, all) => exerciseIds.includes(r.exerciseId) && all.findIndex((x) => x.exerciseId === r.exerciseId) === i);
    out.push({ ...sl, exerciseIds, supersetWithPrevious: sl.supersetWithPrevious && out.length > 0, ...(references && { references }) });
  }
  return out;
}

export function createRepo(db: WegogymDB) {
  const tables = [db.exercises, db.playlists, db.sessions, db.runs, db.body, db.meals, db.intakes, db.shoes, db.friends, db.foods] as const;

  async function getPlan(): Promise<Plan> {
    const row = await db.meta.get('plan');
    const parsed = row ? PlanSchema.safeParse(row.value) : null;
    return parsed?.success ? (parsed.data as Plan) : emptyPlan();
  }

  async function getProfile(): Promise<Profile | null> {
    const row = await db.meta.get('profile');
    const parsed = row ? ProfileSchema.safeParse(row.value) : null;
    return parsed?.success ? (parsed.data as Profile) : null;
  }

  async function getTarget(): Promise<DayTarget | null> {
    const parsed = TargetSchema.safeParse((await db.meta.get('target'))?.value);
    return parsed.success ? parsed.data : null;
  }

  /**
   * Tout dans un fichier. Au-delà de `photoBudget` caractères d'images, les photos de repas les plus anciennes
   * restent sur le téléphone : leur repas est sauvegardé sans elles, et `skippedPhotos` les compte.
   */
  async function exportAll(photoBudget: number = BACKUP_PHOTO_BUDGET): Promise<{ json: string; skippedPhotos: number }> {
    const [exercises, playlists, sessions, plan, runs, body, meals, intakes, shoes, friends, profile, gyms, foods, target] = await Promise.all([
      db.exercises.toArray(),
      db.playlists.toArray(),
      db.sessions.toArray(),
      getPlan(),
      db.runs.toArray(),
      db.body.toArray(),
      db.meals.toArray(),
      db.intakes.toArray(),
      db.shoes.toArray(),
      db.friends.toArray(),
      getProfile(),
      getGyms(),
      db.foods.toArray(),
      getTarget(),
    ]);
    const media: { id: string; mime: MediaRow['mime']; data: string }[] = [];
    let used = 0;
    // une par une : toutes les photos en mémoire d'un coup feraient planter un petit téléphone
    const add = async (id: string): Promise<boolean> => {
      const row = await db.media.get(id);
      if (!row) return false;
      const data = toBase64(row.data);
      if (used + data.length > photoBudget || media.length >= BACKUP_MAX_IMAGES) return false;
      used += data.length;
      media.push({ id, mime: row.mime, data });
      return true;
    };
    const me = profile?.photoId && !(await add(profile.photoId)) ? { ...profile, photoId: undefined } : profile;
    const later = new Set([profile?.photoId, ...meals.map((m) => m.imageId)]);
    const packed = new Set<string>();
    for (const id of await db.media.toCollection().primaryKeys()) if (!later.has(id) && (await add(id))) packed.add(id);
    const kept = foods.map((f) => (f.imageId === null || packed.has(f.imageId) ? f : { ...f, imageId: null }));
    meals.sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time));
    let skippedPhotos = 0;
    const saved: Meal[] = [];
    for (const m of meals) {
      const whole = m.imageId === null || (skippedPhotos === 0 && (await add(m.imageId)));
      if (!whole) skippedPhotos++;
      saved.push(whole ? m : { ...m, imageId: null });
    }
    return { json: JSON.stringify(createBackup({ exercises, playlists, sessions, media, plan, runs, body, meals: saved, intakes, shoes, friends, profile: me, gyms: gyms.list, foods: kept, target })), skippedPhotos };
  }

  /** La liste des salles et celle où l'on est : un réglage, mais la liste part avec la sauvegarde. */
  async function getGyms(): Promise<Gyms> {
    return readGyms((await db.meta.get('gyms'))?.value);
  }

  return {
    /* ---------- bibliothèque ---------- */
    async ensureLibrary(): Promise<number> {
      return db.transaction('rw', db.exercises, async () => {
        const have = new Set(await db.exercises.toCollection().primaryKeys());
        const missing = LIBRARY.filter((e) => !have.has(e.id)).map((e) => ({
          ...e,
          aliases: [...e.aliases],
          secondary: [...e.secondary],
        }));
        if (missing.length) await db.exercises.bulkAdd(missing);
        return missing.length;
      });
    },

    /**
     * Met à jour une fois les données d'un appareil déjà rempli (noms anglais usuels, exos inconnus retirés,
     * séries de référence des « OU »). Les séries saisies dans l'appli sont toujours conservées.
     */
    async migrate(): Promise<boolean> {
      return db.transaction('rw', [db.exercises, db.playlists, db.sessions, db.media, db.meta], async () => {
        if (((await db.meta.get(DATA_VERSION_KEY))?.value ?? 1) === DATA_VERSION) return false;
        const before: DataSet = { exercises: await db.exercises.toArray(), playlists: await db.playlists.toArray(), sessions: await db.sessions.toArray() };
        const after = cleanData(before);
        const changed = <T extends { id: string }>(a: readonly T[], b: readonly T[]): T[] => {
          const old = new Map(a.map((x) => [x.id, x]));
          return b.filter((x) => old.get(x.id) !== x);
        };
        await db.exercises.bulkPut(changed(before.exercises, after.exercises).map((e) => ExerciseSchema.parse(e) as Exercise));
        await db.playlists.bulkPut(changed(before.playlists, after.playlists).map((p) => PlaylistSchema.parse(p) as Playlist));
        await db.sessions.bulkPut(changed(before.sessions, after.sessions).map((s) => SessionSchema.parse(s) as Session));
        const kept = new Set(after.exercises.map((e) => e.id));
        await db.exercises.bulkDelete(before.exercises.filter((e) => !kept.has(e.id)).map((e) => e.id));
        const images = new Set(after.exercises.map((e) => e.imageId));
        await db.media.bulkDelete(before.exercises.flatMap((e) => (e.imageId && !images.has(e.imageId) ? [e.imageId] : [])));
        await db.meta.put({ key: DATA_VERSION_KEY, value: DATA_VERSION });
        return true;
      });
    },

    /* ---------- import des carnets ---------- */
    async applyImport(r: Pick<ImportResult, 'exercises' | 'playlists' | 'sessions'>): Promise<ImportCounts> {
      return db.transaction('rw', db.exercises, db.playlists, db.sessions, async () => {
        const counts: ImportCounts = { exercisesAdded: 0, exercisesUpdated: 0, playlistsAdded: 0, sessionsAdded: 0 };
        for (const inc of r.exercises) {
          const ex = await db.exercises.get(inc.id);
          if (!ex) {
            await db.exercises.add(ExerciseSchema.parse(inc) as Exercise);
            counts.exercisesAdded++;
          } else {
            const merged = mergeIncoming(ex, inc);
            if (JSON.stringify(merged) !== JSON.stringify(ex)) {
              await db.exercises.put(merged);
              counts.exercisesUpdated++;
            }
          }
        }
        for (const p of r.playlists) {
          if (!(await db.playlists.get(p.id))) {
            await db.playlists.add(PlaylistSchema.parse(p) as Playlist);
            counts.playlistsAdded++;
          }
        }
        for (const s of r.sessions) {
          if (!(await db.sessions.get(s.id))) {
            await db.sessions.add(SessionSchema.parse(s) as Session);
            counts.sessionsAdded++;
          }
        }
        return counts;
      });
    },

    /* ---------- exercices ---------- */
    listExercises: (): Promise<Exercise[]> => db.exercises.orderBy('name').toArray(),

    async upsertExercise(e: Exercise): Promise<void> {
      await db.exercises.put(ExerciseSchema.parse(e) as Exercise);
    },

    async deleteExercise(id: string): Promise<{ ok: true } | { ok: false; reason: 'used' }> {
      return db.transaction('rw', db.exercises, db.sessions, db.playlists, db.media, async () => {
        const inSession = await db.sessions.filter((s) => s.exercises.some((x) => x.exerciseId === id)).count();
        const inPlaylist = await db.playlists
          .filter((p) => p.slots.some((sl) => sl.exerciseIds.includes(id)))
          .count();
        if (inSession + inPlaylist > 0) return { ok: false as const, reason: 'used' as const };
        const ex = await db.exercises.get(id);
        await db.exercises.delete(id);
        if (ex?.imageId) await db.media.delete(ex.imageId);
        return { ok: true as const };
      });
    },

    /** Fusionne `fromId` dans `toId` : réécrit séances et playlists, garde le nom en alias. */
    async mergeExercises(fromId: string, toId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
      if (fromId === toId) return { ok: false, reason: 'An exercise cannot be merged into itself.' };
      return db.transaction('rw', db.exercises, db.sessions, db.playlists, db.media, async () => {
        const from = await db.exercises.get(fromId);
        const to = await db.exercises.get(toId);
        if (!from || !to) return { ok: false as const, reason: 'Exercise not found.' };
        const sessions = await db.sessions.filter((s) => s.exercises.some((x) => x.exerciseId === fromId)).toArray();
        for (const s of sessions) {
          await db.sessions.put({
            ...s,
            exercises: s.exercises.map((x) => (x.exerciseId === fromId ? { ...x, exerciseId: toId } : x)),
          });
        }
        const playlists = await db.playlists
          .filter((p) => p.slots.some((sl) => sl.exerciseIds.includes(fromId)))
          .toArray();
        for (const p of playlists) {
          await db.playlists.put({
            ...p,
            slots: mergeInSlots(p.slots, fromId, toId),
          });
        }
        await db.exercises.put({
          ...to,
          aliases: union(to.aliases, [from.name, ...from.aliases]).filter((a) => a !== to.name),
          defaultSetup: to.defaultSetup ?? from.defaultSetup,
          secondary: to.secondary.length ? to.secondary : from.secondary,
          description: to.description ?? from.description,
          goalKg: to.goalKg ?? from.goalKg,
          ...((to.gymGoals || from.gymGoals) && { gymGoals: { ...from.gymGoals, ...to.gymGoals } }),
          imageId: to.imageId ?? from.imageId,
        });
        // l'image de l'exo supprimé n'est conservée que si elle a été reprise par l'autre
        if (from.imageId && to.imageId) await db.media.delete(from.imageId);
        await db.exercises.delete(fromId);
        return { ok: true as const };
      });
    },

    /* ---------- images ajoutées à la main ---------- */
    async saveImage(bytes: Uint8Array): Promise<{ ok: true; id: string } | { ok: false; error: string }> {
      const check = validateImage(bytes);
      if (!check.ok) return check;
      const id = `im-${crypto.randomUUID()}`;
      await db.media.add({ id, mime: check.mime, data: bytes.slice(), createdAt: new Date().toISOString() });
      return { ok: true, id };
    },

    getImage: (id: string): Promise<MediaRow | undefined> => db.media.get(id),

    /** Rattache (ou retire avec null) l'image d'un exo ; l'ancienne image n'est pas laissée orpheline. */
    async setExerciseImage(exerciseId: string, imageId: string | null): Promise<{ ok: true } | { ok: false; error: string }> {
      return db.transaction('rw', db.exercises, db.media, async () => {
        const ex = await db.exercises.get(exerciseId);
        if (!ex) return { ok: false as const, error: 'Exercise not found.' };
        if (imageId !== null && !(await db.media.get(imageId))) return { ok: false as const, error: 'Image not found.' };
        const old = ex.imageId;
        await db.exercises.put({ ...ex, imageId });
        if (old && old !== imageId) await db.media.delete(old);
        return { ok: true as const };
      });
    },

    /* ---------- playlists ---------- */
    listPlaylists: (): Promise<Playlist[]> => db.playlists.orderBy('name').toArray(),
    /** Enregistre une playlist après validation du schéma ET des références (exos connus, sans doublon). */
    async savePlaylist(p: Playlist): Promise<void> {
      const playlist = PlaylistSchema.parse(p) as Playlist;
      const ids = playlist.slots.flatMap((s) => s.exerciseIds);
      if (new Set(ids).size !== ids.length) throw new Error('An exercise appears more than once in the playlist.');
      const found = await db.exercises.bulkGet(ids);
      const missing = ids.filter((_, i) => !found[i]);
      if (missing.length > 0) throw new Error(`Unknown exercise(s) in the playlist: ${missing.join(', ')}`);
      await db.playlists.put(playlist);
    },
    /** Supprime la playlist et la retire du planning. */
    async deletePlaylist(id: string): Promise<void> {
      await db.transaction('rw', db.playlists, db.meta, async () => {
        await db.playlists.delete(id);
        const row = await db.meta.get('plan');
        const parsed = row ? PlanSchema.safeParse(row.value) : null;
        if (parsed?.success) {
          const rest = (await db.playlists.toArray()).map((p) => p.id);
          await db.meta.put({ key: 'plan', value: sanitizePlan(parsed.data as Plan, rest) });
        }
      });
    },

    /* ---------- courses ---------- */
    async saveRun(r: Run): Promise<void> {
      await db.runs.put(RunSchema.parse(r) as Run);
    },
    /** Courses importées, avec leurs nouvelles paires : toutes ou aucune. */
    async saveRuns(runs: readonly Run[], shoes: readonly Shoe[] = []): Promise<void> {
      const clean = runs.map((r) => RunSchema.parse(r) as Run);
      const pairs = shoes.map((s) => ShoeSchema.parse(s) as Shoe);
      await db.transaction('rw', db.runs, db.shoes, async () => {
        await db.shoes.bulkPut(pairs);
        await db.runs.bulkPut(clean);
      });
    },
    deleteRun: (id: string): Promise<void> => db.runs.delete(id),
    async listRuns(): Promise<Run[]> {
      return (await db.runs.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
    },

    listShoes: (): Promise<Shoe[]> => db.shoes.toArray(),
    async saveShoe(s: Shoe): Promise<void> {
      await db.shoes.put(ShoeSchema.parse(s) as Shoe);
    },
    /** Supprime la paire ; ses courses restent, sans chaussures. */
    async deleteShoe(id: string): Promise<void> {
      await db.transaction('rw', db.runs, db.shoes, async () => {
        await db.runs.filter((r) => r.shoeId === id).modify((r) => { delete r.shoeId; });
        await db.shoes.delete(id);
      });
    },

    /* ---------- poids du corps et mensurations ---------- */
    async saveBody(b: BodyEntry): Promise<void> {
      await db.body.put(BodySchema.parse(b) as BodyEntry);
    },
    deleteBody: (id: string): Promise<void> => db.body.delete(id),
    /** De la plus récente à la plus ancienne. */
    async listBody(): Promise<BodyEntry[]> {
      return (await db.body.toArray()).sort((a, b) => b.date.localeCompare(a.date));
    },

    /* ---------- amis ---------- */
    getProfile,
    /** `photo` : nouvelle photo, enregistrée avec le profil (tout ou rien). Celle qui n'est plus utilisée est effacée. */
    async saveProfile(p: Profile, photo?: Uint8Array): Promise<Profile> {
      const check = photo && validateImage(photo);
      if (check && !check.ok) throw new Error(check.error);
      const profile = ProfileSchema.parse({ ...p, ...(check && { photoId: `im-${crypto.randomUUID()}` }) }) as Profile;
      return db.transaction('rw', db.meta, db.media, async () => {
        const old = (await getProfile())?.photoId;
        if (check) await db.media.add({ id: profile.photoId!, mime: check.mime, data: photo!.slice(), createdAt: new Date().toISOString() });
        await db.meta.put({ key: 'profile', value: profile });
        if (old && old !== profile.photoId) await db.media.delete(old);
        return profile;
      });
    },
    listFriends: (): Promise<Friend[]> => db.friends.toArray(),
    async saveFriend(f: Friend): Promise<{ ok: true } | { ok: false; error: string }> {
      const friend = FriendSchema.parse(f) as Friend;
      return db.transaction('rw', db.friends, async () => {
        if (!(await db.friends.get(friend.id)) && (await db.friends.count()) >= FRIENDS_MAX) return { ok: false as const, error: 'Your friends list is full.' };
        await db.friends.put(friend);
        return { ok: true as const };
      });
    },
    /** Retire l'ami ; les séances faites ensemble gardent son nom. */
    deleteFriend: (id: string): Promise<void> => db.friends.delete(id),

    /* ---------- repas ---------- */
    /** `photo` : nouvelle photo, enregistrée avec le repas (tout ou rien). La photo remplacée est effacée. */
    async saveMeal(m: Meal, photo?: Uint8Array): Promise<{ ok: true } | { ok: false; error: string }> {
      const check = photo && validateImage(photo);
      if (check && !check.ok) return check;
      const imageId = check ? `im-${crypto.randomUUID()}` : m.imageId;
      const meal = MealSchema.parse({ ...m, imageId }) as Meal;
      return db.transaction('rw', db.meals, db.media, async () => {
        const old = (await db.meals.get(meal.id))?.imageId;
        if (check) await db.media.add({ id: imageId!, mime: check.mime, data: photo!.slice(), createdAt: new Date().toISOString() });
        else if (imageId && !(await db.media.get(imageId))) return { ok: false as const, error: 'Image not found.' };
        await db.meals.put(meal);
        if (old && old !== imageId) await db.media.delete(old);
        return { ok: true as const };
      });
    },
    async deleteMeal(id: string): Promise<void> {
      await db.transaction('rw', db.meals, db.media, async () => {
        const old = await db.meals.get(id);
        await db.meals.delete(id);
        if (old?.imageId) await db.media.delete(old.imageId);
      });
    },
    /** Du plus récent au plus ancien, sans les octets des photos. */
    async listMeals(): Promise<Meal[]> {
      return (await db.meals.toArray()).sort((a, b) => b.date.localeCompare(a.date) || b.time.localeCompare(a.time) || b.id.localeCompare(a.id));
    },

    /* ---------- aliments ---------- */
    /** `photo` : celle du produit, gardée une fois pour toutes avec l'aliment. */
    async saveFood(f: MyFood, photo?: Uint8Array | null): Promise<MyFood> {
      const check = photo ? validateImage(photo) : null;
      const food = FoodSchema.parse(check?.ok ? { ...f, imageId: `im-${crypto.randomUUID()}` } : f) as MyFood;
      await db.transaction('rw', db.foods, db.media, async () => {
        const old = (await db.foods.get(food.id))?.imageId;
        if (check?.ok) await db.media.add({ id: food.imageId!, mime: check.mime, data: photo!.slice(), createdAt: new Date().toISOString() });
        await db.foods.put(food);
        if (old && old !== food.imageId) await db.media.delete(old);
      });
      return food;
    },
    /** Les repas déjà notés gardent leurs portions. */
    async deleteFood(id: string): Promise<void> {
      await db.transaction('rw', db.foods, db.media, async () => {
        const old = (await db.foods.get(id))?.imageId;
        await db.foods.delete(id);
        if (old) await db.media.delete(old);
      });
    },
    listFoods: (): Promise<MyFood[]> => db.foods.toArray(),
    getTarget,
    async saveTarget(x: DayTarget | null): Promise<void> {
      if (x === null) await db.meta.delete('target');
      else await db.meta.put({ key: 'target', value: TargetSchema.parse(x) });
    },

    /* ---------- compléments ---------- */
    async saveIntake(x: Intake): Promise<void> {
      const ok = IntakeSchema.parse(x);
      if (ok.creatine || ok.whey) await db.intakes.put(ok);
      else await db.intakes.delete(ok.id);
    },
    listIntakes: (): Promise<Intake[]> => db.intakes.orderBy('date').reverse().toArray(),

    /* ---------- planning ---------- */
    getPlan,
    /** Enregistre le planning après validation du schéma ET des références (playlists connues). */
    async savePlan(p: Plan): Promise<void> {
      const plan = PlanSchema.parse(p) as Plan;
      const refs = [...new Set([...plan.template.flat(), ...Object.values(plan.overrides).flat()])];
      const found = await db.playlists.bulkGet(refs);
      const missing = refs.filter((_, i) => !found[i]);
      if (missing.length > 0) throw new Error(`Unknown playlist(s) in the plan: ${missing.join(', ')}`);
      await db.meta.put({ key: 'plan', value: plan });
    },

    /* ---------- séances ---------- */
    /** Enregistre une séance après validation du schéma ET des références (exos connus). */
    async saveSession(s: Session): Promise<void> {
      const session = SessionSchema.parse(s) as Session;
      const refs = [...new Set(session.exercises.flatMap((e) => [e.exerciseId, ...e.options]))];
      const found = await db.exercises.bulkGet(refs);
      const missing = refs.filter((_, i) => !found[i]);
      if (missing.length > 0) throw new Error(`Unknown exercise(s) in the workout: ${missing.join(', ')}`);
      await db.sessions.put(session);
    },
    getSession: (id: string): Promise<Session | undefined> => db.sessions.get(id),
    deleteSession: (id: string): Promise<void> => db.sessions.delete(id),
    async listSessions(): Promise<Session[]> {
      const all = await db.sessions.toArray();
      return all.sort((a, b) => {
        if (a.date === null && b.date === null) return (b.importIndex ?? 0) - (a.importIndex ?? 0);
        if (a.date === null) return 1;
        if (b.date === null) return -1;
        return b.date.localeCompare(a.date) || b.id.localeCompare(a.id);
      });
    },

    async exerciseHistory(exerciseId: string) {
      const sessions = await db.sessions
        .filter((s) => s.exercises.some((x) => x.exerciseId === exerciseId))
        .toArray();
      const stats = computeHistory(sessions, exerciseId);
      return { stats, records: personalRecords(stats) };
    },

    /* ---------- sauvegarde ---------- */
    exportBackup: async (): Promise<string> => (await exportAll()).json,
    exportAll,

    async importBackup(
      raw: string,
      mode: 'merge' | 'replace',
    ): Promise<{ ok: true; counts: { exercises: number; playlists: number; sessions: number; runs: number } } | { ok: false; error: string }> {
      const parsed = parseBackup(raw);
      if (!parsed.ok) return parsed;
      const { media, plan, runs, body, meals, intakes, shoes, friends, profile, gyms, foods, target } = parsed.data;
      // une sauvegarde d'avant le nettoyage des carnets passe par la même mise à jour que l'appareil
      const { exercises, playlists, sessions } = parsed.data.version === 3 ? cleanData(parsed.data) : parsed.data;
      const rows: MediaRow[] = media.map((m) => ({
        id: m.id,
        mime: m.mime,
        data: fromBase64(m.data) as Uint8Array, // déjà validé par parseBackup
        createdAt: new Date().toISOString(),
      }));
      await db.transaction('rw', [db.exercises, db.playlists, db.sessions, db.media, db.runs, db.body, db.meals, db.intakes, db.shoes, db.friends, db.foods, db.meta], async () => {
        const me = await getProfile();
        const myPhoto = me?.photoId ? await db.media.get(me.photoId) : undefined;
        if (mode === 'replace') await Promise.all([...tables.map((t) => t.clear()), db.media.clear(), db.meta.delete('plan'), db.meta.delete('target')]);
        await db.media.bulkPut(rows);
        await db.exercises.bulkPut(exercises);
        await db.playlists.bulkPut(playlists);
        await db.sessions.bulkPut(sessions);
        await db.runs.bulkPut(runs);
        await db.shoes.bulkPut(shoes);
        // la carte la plus récente de chaque ami l'emporte
        const cards = await db.friends.bulkGet(friends.map((f) => f.id));
        await db.friends.bulkPut(friends.filter((f, i) => !cards[i] || cards[i]!.at <= f.at));
        // le même profil d'un téléphone à l'autre ; en fusion, celui-ci garde ce qu'il a déjà
        if (profile) {
          const next = mode === 'replace' ? profile : mergeProfile(me, profile);
          await db.meta.put({ key: 'profile', value: next });
          if (profile.photoId && next.photoId !== profile.photoId) await db.media.delete(profile.photoId);
        } else if (mode === 'replace' && myPhoto) await db.media.put(myPhoto); // fichier d'avant les profils : le mien reste entier
        // en fusion, mes salles restent comme elles sont et celles que je n'ai pas s'ajoutent
        if (gyms.length > 0) {
          const known = await getGyms();
          const list = mode === 'replace' ? gyms : [...known.list, ...gyms.filter((g) => !known.list.some((k) => k.id === g.id || k.name === g.name))].slice(0, GYMS_MAX);
          await db.meta.put({ key: 'gyms', value: readGyms({ list, here: known.here }) });
        }
        await db.body.bulkPut(body);
        // en fusion : un aliment déjà là garde sa photo si le fichier ne l'a pas
        const myFoods = await db.foods.bulkGet(foods.map((f) => f.id));
        await db.foods.bulkPut(foods.map((f, i) => (f.imageId === null && myFoods[i]?.imageId ? { ...f, imageId: myFoods[i]!.imageId } : f)));
        await db.media.bulkDelete(foods.flatMap((f, i) => { const old = myFoods[i]?.imageId; return f.imageId && old && old !== f.imageId ? [old] : []; }));
        if (target && (mode === 'replace' || !(await getTarget()))) await db.meta.put({ key: 'target', value: target });
        await db.intakes.bulkPut(intakes);
        // en fusion : la photo déjà sur le téléphone reste si le fichier ne l'a pas, et n'est pas laissée orpheline s'il en a une autre
        const mine = await db.meals.bulkGet(meals.map((m) => m.id));
        await db.meals.bulkPut(meals.map((m, i) => (m.imageId === null && mine[i]?.imageId ? { ...m, imageId: mine[i]!.imageId } : m)));
        await db.media.bulkDelete(meals.flatMap((m, i) => { const old = mine[i]?.imageId; return m.imageId && old && old !== m.imageId ? [old] : []; }));
        // le planning : remplacé en mode « replace » ; en fusion, on ne touche pas à un planning déjà rempli
        const row = await db.meta.get('plan');
        const current = row ? PlanSchema.safeParse(row.value) : null;
        const empty = !current?.success || (current.data.template.every((d) => d.length === 0) && Object.keys(current.data.overrides).length === 0 && current.data.defaultDays === null && Object.keys(current.data.weekDays).length === 0 && current.data.weeklyRuns === null);
        const goal = mode === 'merge' && current?.success ? current.data.raceGoal : undefined;
        if (mode === 'replace' || empty) await db.meta.put({ key: 'plan', value: goal ? { ...plan, raceGoal: goal } : plan });
      });
      return { ok: true, counts: { exercises: exercises.length, playlists: playlists.length, sessions: sessions.length, runs: runs.length } };
    },

    async wipeAll(): Promise<void> {
      await db.transaction('rw', [db.exercises, db.playlists, db.sessions, db.media, db.runs, db.body, db.meals, db.intakes, db.shoes, db.friends, db.foods, db.meta], async () => {
        await Promise.all([...tables.map((t) => t.clear()), db.media.clear(), db.meta.clear()]);
      });
    },

    /* ---------- paramètres ---------- */
    async getSetting<T>(key: string, fallback: T): Promise<T> {
      const row = await db.meta.get(key);
      return row ? (row.value as T) : fallback;
    },
    async setSetting(key: string, value: unknown): Promise<void> {
      await db.meta.put({ key, value });
    },
  };
}

export type Repo = ReturnType<typeof createRepo>;
