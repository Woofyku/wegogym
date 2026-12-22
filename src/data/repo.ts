import type { WegogymDB } from './db';
import {
  ExerciseSchema,
  PlaylistSchema,
  SessionSchema,
  createBackup,
  parseBackup,
} from './backup';
import { LIBRARY } from '../domain/library';
import { exerciseHistory as computeHistory, personalRecords } from '../domain/stats';
import type { ImportResult } from '../domain/import/importer';
import type { Exercise, Playlist, Session } from '../domain/types';

export interface ImportCounts {
  exercisesAdded: number;
  exercisesUpdated: number;
  playlistsAdded: number;
  sessionsAdded: number;
}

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
    equipment: existing.equipment ?? incoming.equipment,
    bodyweight: existing.bodyweight || incoming.bodyweight,
    defaultSetup: existing.defaultSetup ?? incoming.defaultSetup,
  };
}

export function createRepo(db: WegogymDB) {
  const tables = [db.exercises, db.playlists, db.sessions] as const;

  return {
    /* ---------- bibliothèque ---------- */
    async ensureLibrary(): Promise<number> {
      return db.transaction('rw', db.exercises, async () => {
        const have = new Set(await db.exercises.toCollection().primaryKeys());
        const missing = LIBRARY.filter((e) => !have.has(e.id)).map((e) => ({ ...e, aliases: [...e.aliases] }));
        if (missing.length) await db.exercises.bulkAdd(missing);
        return missing.length;
      });
    },

    /* ---------- import des carnets ---------- */
    async applyImport(r: ImportResult): Promise<ImportCounts> {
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
      return db.transaction('rw', db.exercises, db.sessions, db.playlists, async () => {
        const inSession = await db.sessions.filter((s) => s.exercises.some((x) => x.exerciseId === id)).count();
        const inPlaylist = await db.playlists
          .filter((p) => p.slots.some((sl) => sl.exerciseIds.includes(id)))
          .count();
        if (inSession + inPlaylist > 0) return { ok: false as const, reason: 'used' as const };
        await db.exercises.delete(id);
        return { ok: true as const };
      });
    },

    /** Fusionne `fromId` dans `toId` : réécrit séances et playlists, garde le nom en alias. */
    async mergeExercises(fromId: string, toId: string): Promise<{ ok: true } | { ok: false; reason: string }> {
      if (fromId === toId) return { ok: false, reason: 'Impossible de fusionner un exercice avec lui-même.' };
      return db.transaction('rw', db.exercises, db.sessions, db.playlists, async () => {
        const from = await db.exercises.get(fromId);
        const to = await db.exercises.get(toId);
        if (!from || !to) return { ok: false as const, reason: 'Exercice introuvable.' };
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
            slots: p.slots.map((sl) => ({
              ...sl,
              exerciseIds: [...new Set(sl.exerciseIds.map((i) => (i === fromId ? toId : i)))],
            })),
          });
        }
        await db.exercises.put({
          ...to,
          aliases: union(to.aliases, [from.name, ...from.aliases]).filter((a) => a !== to.name),
          defaultSetup: to.defaultSetup ?? from.defaultSetup,
        });
        await db.exercises.delete(fromId);
        return { ok: true as const };
      });
    },

    /* ---------- playlists ---------- */
    listPlaylists: (): Promise<Playlist[]> => db.playlists.orderBy('name').toArray(),
    async savePlaylist(p: Playlist): Promise<void> {
      await db.playlists.put(PlaylistSchema.parse(p) as Playlist);
    },
    deletePlaylist: (id: string): Promise<void> => db.playlists.delete(id),

    /* ---------- séances ---------- */
    async saveSession(s: Session): Promise<void> {
      await db.sessions.put(SessionSchema.parse(s) as Session);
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
      const ex = await db.exercises.get(exerciseId);
      const sessions = await db.sessions
        .filter((s) => s.exercises.some((x) => x.exerciseId === exerciseId))
        .toArray();
      const stats = computeHistory(sessions, exerciseId, ex?.plusKg ?? 2.3);
      return { stats, records: personalRecords(stats) };
    },

    /* ---------- sauvegarde ---------- */
    async exportBackup(): Promise<string> {
      const [exercises, playlists, sessions] = await Promise.all([
        db.exercises.toArray(),
        db.playlists.toArray(),
        db.sessions.toArray(),
      ]);
      return JSON.stringify(createBackup({ exercises, playlists, sessions }));
    },

    async importBackup(
      raw: string,
      mode: 'merge' | 'replace',
    ): Promise<{ ok: true; counts: { exercises: number; playlists: number; sessions: number } } | { ok: false; error: string }> {
      const parsed = parseBackup(raw);
      if (!parsed.ok) return parsed;
      const { exercises, playlists, sessions } = parsed.data;
      await db.transaction('rw', db.exercises, db.playlists, db.sessions, async () => {
        if (mode === 'replace') await Promise.all(tables.map((t) => t.clear()));
        await db.exercises.bulkPut(exercises);
        await db.playlists.bulkPut(playlists);
        await db.sessions.bulkPut(sessions);
      });
      return { ok: true, counts: { exercises: exercises.length, playlists: playlists.length, sessions: sessions.length } };
    },

    async wipeAll(): Promise<void> {
      await db.transaction('rw', db.exercises, db.playlists, db.sessions, db.meta, async () => {
        await Promise.all([...tables.map((t) => t.clear()), db.meta.clear()]);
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
