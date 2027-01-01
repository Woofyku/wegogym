/**
 * Format de sauvegarde (JSON) et validation stricte.
 * Un fichier de sauvegarde est une entrée NON FIABLE : tout est borné et typé.
 */
import { z } from 'zod';
import { ALL_SET_TAGS, type BodyEntry, type Exercise, type Intake, type Meal, type MealOrigin, type MealSize, type MyFood, type Plan, type Playlist, type PlaylistColor, type Run, type Session, type Shoe } from '../domain/types';
import { COOKINGS, FOODS_MAX, FOOD_MAX, MEAL_NAME_MAX, MEAL_TAGS, ORIGINS, SIZES, SOURCES } from '../domain/meals';
import { GRAMS_MAX, KCAL_100_MAX, PORTION_NAME_MAX, PORTIONS_MAX, TARGET_LIMITS, type DayTarget } from '../domain/nutrition';
import { INGREDIENTS_MAX, PRODUCT_BRAND_MAX, PRODUCT_NAME_MAX, cleanBarcode } from '../domain/product';
import { SHOES_MAX, SHOE_NAME_MAX } from '../domain/shoes';
import { PLAYLIST_COLORS } from '../domain/playlist-editor';
import { LOG_LIFTS, LOG_MAX, type LogEntry } from '../domain/friends-live';
import { FRIENDS_MAX, NAME_MAX, PARTNERS_MAX, SHARED_LIFTS, VOLUME_MAX, cleanName, type Friend, type Profile } from '../domain/friends';
import { GYMS_MAX, GYM_NAME_MAX, LOADS, cleanGymName, type Gym, type Load } from '../domain/gyms';
import { LONGEST } from '../domain/stopwatch';
import { emptyPlan } from '../domain/planning';
import { AIMS, BIO_MAX, BIRTH_MIN, GYM_MAX, HEIGHT_MAX, HEIGHT_MIN, SINCE_MIN, cleanBio, cleanLine } from '../domain/profile';
import { RACE_KM } from '../domain/race-goal';
import { LAST_STEP, RANK_GROUPS, SCALES, type Scale } from '../domain/rank';
import { IMAGE_MAX_BASE64, IMAGE_MAX_BYTES, IMAGE_MIMES, fromBase64, sniffImage, type ImageMime } from '../domain/media';

/** v17 : durée des séries et repos. v16 : séances corrigées après coup. v15 : salles. v14 : photo, description et détails du profil. v13 : serveur d'amis. v12 : amis, profil, séances à plusieurs. v11 : couleur des playlists. v10 : objectif de course, semaines légères. v9 : chaussures. v8 : détails des courses (Strava). v7 : détail des repas, produits, compléments. v6 : repas. v5 : poids du corps et mensurations. v4 : séries de référence, position de la séance. Les fichiers à partir de la v3 restent lisibles. */
export const BACKUP_VERSION = 19 as const;
const READABLE_VERSIONS = [3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19] as const;
export const BACKUP_MAX_BYTES = 60 * 1024 * 1024;
/** Place réservée aux photos (base64) dans une sauvegarde : au-delà, les photos de repas les plus anciennes n'y sont pas. */
export const BACKUP_PHOTO_BUDGET = 45 * 1024 * 1024;
export const BACKUP_MAX_IMAGES = 2000;
const FOODS_KEPT_MAX = 5000;

// contrôle C0 (hors \t \n \r), DEL, et surcharges bidirectionnelles (usurpation d'affichage)
// eslint-disable-next-line no-control-regex
const FORBIDDEN_CHARS = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F\u202A-\u202E\u2066-\u2069]/;

const text = (max: number, min = 0) =>
  z
    .string()
    .min(min)
    .max(max)
    .refine((s) => !FORBIDDEN_CHARS.test(s), 'forbidden characters');

const id = z
  .string()
  .min(1)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/, 'invalid id');

const isoDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === s;
  }, 'date impossible');

const muscle = z.enum([
  'chest', 'lats', 'upper_back', 'traps', 'front_delts', 'side_delts', 'rear_delts',
  'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors',
  'abductors', 'calves', 'abs', 'lower_back',
]);
const equipment = z.enum(['barbell', 'dumbbell', 'cable', 'machine', 'smith', 'bodyweight', 'ez_bar', 'plate', 'other']);

export const SetSchema = z
  .object({
    kind: z.enum(['warmup', 'work']),
    weight: z.number().finite().min(0).max(1000).nullable(),
    reps: z.number().int().min(0).max(1000).nullable(),
    repsMax: z.number().int().min(0).max(1000).nullable(),
    approx: z.boolean(),
    drop: z.boolean(),
    tags: z.array(z.enum(ALL_SET_TAGS as [string, ...string[]])).max(12),
    note: text(300).nullable(),
    /** Absents avant la v17, et d'une série faite sans chrono. */
    seconds: z.number().int().min(1).max(LONGEST).optional(),
    rest: z.number().int().min(1).max(LONGEST).optional(),
  })
  .strict();

export const ExerciseSchema = z
  .object({
    id,
    name: text(120, 1),
    aliases: z.array(text(120)).max(50),
    muscle: muscle.nullable(),
    secondary: z.array(muscle).max(8),
    equipment: equipment.nullable(),
    bodyweight: z.boolean(),
    weightSteps: z
      .array(z.number().finite().gt(0).max(1000))
      .min(1)
      .max(60)
      .refine((a) => a.every((v, i) => i === 0 || a[i - 1]! < v), 'weight steps must be strictly increasing')
      .nullable(),
    defaultSetup: text(200).nullable(),
    libraryId: id.nullable(),
    custom: z.boolean(),
    goalKg: z.number().finite().gt(0).max(1000).nullable(),
    description: text(2000).nullable(),
    imageId: id.nullable(),
    /** Absents avant la v15. */
    load: z.enum(LOADS as [Load, ...Load[]]).optional(),
    gymGoals: z.record(id, z.number().finite().gt(0).max(1000)).refine((o) => Object.keys(o).length <= GYMS_MAX, 'too many gyms').optional(),
    /** Absent avant la v18. */
    favorite: z.literal(true).optional(),
  })
  .strict();

export const PlaylistSchema = z
  .object({
    id,
    name: text(120, 1),
    slots: z
      .array(
        z
          .object({
            id,
            exerciseIds: z.array(id).min(1).max(10),
            supersetWithPrevious: z.boolean(),
            references: z
              .array(z.object({ exerciseId: id, label: text(80, 1).nullable(), sets: z.array(SetSchema).min(1).max(20) }).strict())
              .max(10)
              .optional(),
          })
          .strict()
          .refine((s) => {
            const refs = (s.references ?? []).map((r) => r.exerciseId);
            return new Set(refs).size === refs.length && refs.every((r) => s.exerciseIds.includes(r));
          }, 'reference sets must belong to an exercise of the slot, once each'),
      )
      .max(200),
    muscles: z
      .array(muscle)
      .max(18)
      .refine((a) => new Set(a).size === a.length, 'duplicate muscle')
      .nullable(),
    /** Absente avant la v11, ou sans couleur. */
    color: z.enum(PLAYLIST_COLORS as [PlaylistColor, ...PlaylistColor[]]).optional(),
    createdAt: text(40),
    updatedAt: text(40),
  })
  .strict();

/** Un prénom : déjà propre (ni espaces en trop, ni caractère de contrôle), jamais vide. */
const personName = text(NAME_MAX * 2, 1).refine((s) => cleanName(s) === s, 'invalid name');
/** Clé ou secret du serveur d'amis : 32 octets en base64url. */
export const friendToken = z.string().regex(/^[A-Za-z0-9_-]{43}$/, 'invalid key');
const kilos = z.number().int().min(0).max(VOLUME_MAX);

export const ProfileSchema = z
  .object({
    id,
    name: z.union([z.literal(''), personName]),
    scale: z.enum(SCALES as unknown as [Scale, ...Scale[]]).nullable(),
    /** Absent avant la v13, ou sans serveur d'amis. */
    secret: friendToken.optional(),
    /** Tout ce qui suit : absent avant la v14, ou jamais rempli. */
    bio: text(BIO_MAX * 2, 1).refine((s) => cleanBio(s) === s, 'invalid description').optional(),
    photoId: id.optional(),
    birthDate: isoDate.refine((s) => s >= BIRTH_MIN, 'too old').optional(),
    heightCm: z.number().int().min(HEIGHT_MIN).max(HEIGHT_MAX).optional(),
    aim: z.enum(AIMS).optional(),
    gym: text(GYM_MAX * 2, 1).refine((s) => cleanLine(s, GYM_MAX) === s, 'invalid name').optional(),
    since: z.number().int().min(SINCE_MIN).max(2200).optional(),
  })
  .strict();

const sharedWorkout = (lifts: number) =>
  z
    .object({
      title: text(160),
      date: isoDate.nullable(),
      minutes: z.number().int().min(0).max(1440).nullable(),
      sets: z.number().int().min(0).max(1000),
      volume: kilos,
      with: z.array(personName).max(PARTNERS_MAX),
      lifts: z.array(z.object({ name: text(120, 1), reps: z.number().int().min(0).max(1000).nullable(), weight: z.number().finite().min(0).max(1000).nullable() }).strict()).max(lifts),
    })
    .strict();

/** La carte d'un ami, reçue par un lien ou du serveur : entrée NON FIABLE. */
export const FriendSchema = z
  .object({
    id,
    name: personName,
    at: z.iso.datetime(),
    score: z.number().finite().min(0).max(6).nullable(),
    steps: z.array(z.number().int().min(0).max(LAST_STEP).nullable()).length(RANK_GROUPS.length),
    week: z.object({ start: isoDate, sessions: z.number().int().min(0).max(50), volume: z.number().int().min(0).max(10 * VOLUME_MAX) }).strict(),
    session: sharedWorkout(SHARED_LIFTS).nullable(),
    /** Absente avant la v13, ou d'un lien sans serveur. */
    key: friendToken.optional(),
  })
  .strict();

/** Les séances récentes d'un ami, données par le serveur : entrée NON FIABLE. */
export const FriendLogSchema: z.ZodType<LogEntry[]> = z.array(sharedWorkout(LOG_LIFTS).extend({ date: isoDate, startedAt: z.iso.datetime().nullable(), endedAt: z.iso.datetime().nullable(), tags: z.array(id).max(PARTNERS_MAX) })).max(LOG_MAX);

export const SessionSchema = z
  .object({
    id,
    title: text(160),
    date: isoDate.nullable(),
    playlistId: id.nullable(),
    source: z.enum(['app', 'import']),
    importIndex: z.number().int().min(0).max(1_000_000).nullable(),
    exercises: z
      .array(
        z
          .object({
            exerciseId: id,
            setup: text(200).nullable(),
            sets: z.array(SetSchema).max(100),
            notes: z.array(text(500)).max(50),
            supersetWithPrevious: z.boolean(),
            alternativeOfPrevious: z.boolean(),
            slotId: id.nullable(),
            options: z.array(id).max(10),
            nextTime: text(500).nullable(),
          })
          .strict(),
      )
      .max(100),
    notes: z.array(text(500)).max(50),
    nextTime: text(500).nullable(),
    startedAt: text(40).nullable(),
    endedAt: text(40).nullable(),
    /** Absent avant la v16, et d'une séance jamais corrigée. */
    editedAt: text(40).optional(),
    position: z.number().int().min(0).max(100).optional(),
    /** Chrono d'une séance en cours. */
    timer: z.object({ phase: z.enum(['set', 'rest']), exerciseId: id, since: z.iso.datetime(), set: z.number().int().min(0).max(100).optional(), work: z.number().int().min(1).max(LONGEST).optional() }).strict().optional(),
    /** Absent avant la v12, et d'une séance faite seul. */
    partners: z.array(z.object({ name: personName, friendId: id.optional(), volume: kilos.nullable(), workout: sharedWorkout(LOG_LIFTS).optional() }).strict()).min(1).max(PARTNERS_MAX).optional(),
    /** Absent avant la v13. */
    without: z.array(id).min(1).max(FRIENDS_MAX).optional(),
    /** Absent avant la v15 : la première salle. */
    gym: id.optional(),
  })
  .strict();

export const GymSchema = z
  .object({
    id,
    name: text(GYM_NAME_MAX * 2, 1).refine((s) => cleanGymName(s) === s, 'invalid name'),
    weights: z.union([z.enum(['stack', 'free']), z.array(z.number().finite().gt(0).max(1000)).min(1).max(60).refine((a) => a.every((v, i) => i === 0 || a[i - 1]! < v), 'weights must be strictly increasing')]),
  })
  .strict();

export const MediaSchema = z
  .object({
    id,
    mime: z.enum(IMAGE_MIMES as [ImageMime, ...ImageMime[]]),
    /** Octets de l'image en base64 strict. */
    data: z.string().min(4).max(IMAGE_MAX_BASE64),
  })
  .strict();

const days = z
  .array(z.number().int().min(0).max(6))
  .max(7)
  .refine((a) => new Set(a).size === a.length && a.every((v, i) => i === 0 || a[i - 1]! < v), 'days must be sorted and unique');
const isRealMonday = (iso: string): boolean => {
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(t) && new Date(t).getUTCDay() === 1;
};

export const RunSchema = z
  .object({
    id,
    date: isoDate,
    distanceKm: z.number().finite().gt(0).max(300).nullable(),
    durationMin: z.number().finite().gt(0).max(1440).nullable(),
    note: text(200).nullable(),
    /** Absent avant la v8, et des courses notées à la main. */
    detail: z
      .object({
        startedAt: z.iso.datetime().nullable(),
        name: text(100).nullable(),
        elevationM: z.number().int().min(0).max(20000).nullable(),
        avgHr: z.number().int().min(30).max(250).nullable(),
        maxHr: z.number().int().min(30).max(250).nullable(),
        cadence: z.number().int().min(40).max(300).nullable(),
        calories: z.number().int().min(1).max(20000).nullable(),
        splits: z.array(z.number().int().min(1).max(86400)).max(300),
      })
      .strict()
      .optional(),
    /** Absent avant la v9, et quand la paire n'est pas dite. */
    shoeId: id.optional(),
  })
  .strict();

export const ShoeSchema = z
  .object({
    id,
    name: text(SHOE_NAME_MAX, 1),
    startKm: z.number().finite().min(0).max(5000),
    maxKm: z.number().int().min(50).max(5000),
    retired: z.boolean(),
    gear: text(SHOE_NAME_MAX, 1).nullable(),
  })
  .strict();

const cm = z.number().finite().min(5).max(300).optional();
export const BodySchema = z
  .object({
    id,
    date: isoDate,
    weightKg: z.number().finite().min(20).max(400).nullable(),
    parts: z.object({ waist: cm, hips: cm, chest: cm, arm: cm, thigh: cm, calf: cm }).strict(),
  })
  .strict()
  .refine((b) => b.id === `body-${b.date}`, 'one measurement per day');

/** Liste de choix sans doublon. */
const choices = <T extends string>(all: readonly T[]) =>
  z
    .array(z.enum(all as [T, ...T[]]))
    .max(all.length)
    .refine((a) => new Set(a).size === a.length, 'duplicate box');

const MealDetailSchema = z
  .object({
    foods: z.array(z.object({ name: text(FOOD_MAX, 1), produce: z.boolean() }).strict()).max(FOODS_MAX),
    sources: choices(SOURCES),
    cooking: choices(COOKINGS),
    size: z.enum(SIZES as [MealSize, ...MealSize[]]).nullable(),
    origin: z.enum(ORIGINS as [MealOrigin, ...MealOrigin[]]).nullable(),
  })
  .strict();

const ProductSchema = z
  .object({
    barcode: z.string().refine((s) => cleanBarcode(s) === s, 'not a barcode'),
    name: text(PRODUCT_NAME_MAX, 1),
    brand: text(PRODUCT_BRAND_MAX, 1).nullable(),
    nutriScore: z.enum(['a', 'b', 'c', 'd', 'e']).nullable(),
    nova: z.union([z.literal(1), z.literal(2), z.literal(3), z.literal(4)]).nullable(),
    ingredients: text(INGREDIENTS_MAX, 1).nullable(),
  })
  .strict();

const Per100Schema = z
  .object({ kcal: z.number().finite().min(0).max(KCAL_100_MAX), protein: z.number().finite().min(0).max(100), carbs: z.number().finite().min(0).max(100), fat: z.number().finite().min(0).max(100) })
  .strict();
const grams = z.number().finite().gt(0).max(GRAMS_MAX);

const PortionSchema = z
  .object({ ref: id.nullable(), name: text(PORTION_NAME_MAX, 1), grams, per100: Per100Schema.nullable(), kind: z.enum(['veg', 'drink']).optional(), processed: z.boolean().optional() })
  .strict();

export const FoodSchema = z
  .object({ id, name: text(PORTION_NAME_MAX, 1), per100: Per100Schema.nullable(), grams, favorite: z.boolean(), kind: z.enum(['veg', 'drink']).optional(), product: ProductSchema.nullable(), imageId: id.nullable() })
  .strict();

const target = (k: keyof DayTarget) => z.number().int().min(TARGET_LIMITS[k][0]).max(TARGET_LIMITS[k][1]);
export const TargetSchema = z.object({ kcal: target('kcal'), protein: target('protein'), carbs: target('carbs'), fat: target('fat') }).strict();

export const IntakeSchema = z
  .object({ id, date: isoDate, creatine: z.boolean(), whey: z.boolean(), shake: PortionSchema.optional() })
  .strict()
  .refine((x) => x.id === `intake-${x.date}`, 'id must match date')
  .refine((x) => x.whey || !x.shake, 'a shake needs whey');

export const MealSchema = z
  .object({
    id,
    date: isoDate,
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
    tags: choices(MEAL_TAGS),
    name: text(MEAL_NAME_MAX, 1).nullable(),
    imageId: id.nullable(),
    /** Absents avant la v7. */
    detail: MealDetailSchema.nullable().default(null),
    product: ProductSchema.nullable().default(null),
    /** Absent avant la v18. */
    portions: z.array(PortionSchema).min(1).max(PORTIONS_MAX).optional(),
  })
  .strict();

export const PlanSchema = z
  .object({
    /** 7 jours (lundi → dimanche), chacun avec les playlists prévues. */
    template: z.array(z.array(id).max(10)).length(7),
    /** Ajustements par date réelle ; clés validées (pas de __proto__). */
    overrides: z
      .record(isoDate, z.array(id).max(10))
      .refine((o) => Object.keys(o).length <= 800, 'too many overrides'),
    /** Jours d'entraînement chaque semaine (0 = lundi … 6 = dimanche), sans doublon, triés. */
    defaultDays: days.nullable(),
    /** Jours choisis pour une semaine précise : la clé est un lundi réel. */
    weekDays: z
      .record(isoDate, days)
      .refine((o) => Object.keys(o).length <= 200, 'too many weeks')
      .refine((o) => Object.keys(o).every(isRealMonday), 'week must start on a Monday'),
    weeklyRuns: z.number().int().min(1).max(7).nullable(),
    /** Absents avant la v10. */
    raceGoal: z.object({ km: z.number().refine((n) => RACE_KM.includes(n), 'unknown distance'), seconds: z.number().int().min(300).max(86400), date: isoDate.nullable() }).strict().optional(),
    lightWeeks: z.array(isoDate.refine(isRealMonday, 'week must start on a Monday')).max(200).optional(),
  })
  .strict();

const BackupSchema = z
  .object({
    app: z.literal('wegogym'),
    version: z.literal(READABLE_VERSIONS),
    exportedAt: text(40),
    exercises: z.array(ExerciseSchema).max(5000),
    playlists: z.array(PlaylistSchema).max(1000),
    sessions: z.array(SessionSchema).max(20000),
    media: z.array(MediaSchema).max(BACKUP_MAX_IMAGES),
    plan: PlanSchema,
    runs: z.array(RunSchema).max(10000),
    /** Absent des fichiers v3 et v4. */
    body: z.array(BodySchema).max(20000).default([]),
    /** Absent avant la v6. */
    meals: z.array(MealSchema).max(50000).default([]),
    /** Absent avant la v7. */
    intakes: z.array(IntakeSchema).max(20000).default([]),
    /** Absent avant la v9. */
    shoes: z.array(ShoeSchema).max(SHOES_MAX).default([]),
    /** Absents avant la v12. */
    friends: z.array(FriendSchema).max(FRIENDS_MAX).default([]),
    profile: ProfileSchema.nullable().default(null),
    /** Absent avant la v15. */
    gyms: z.array(GymSchema).max(GYMS_MAX).default([]),
    /** Absents avant la v18. */
    foods: z.array(FoodSchema).max(FOODS_KEPT_MAX).default([]),
    target: TargetSchema.nullable().default(null),
  })
  .strict();

export interface Backup {
  app: 'wegogym';
  version: (typeof READABLE_VERSIONS)[number];
  exportedAt: string;
  exercises: Exercise[];
  playlists: Playlist[];
  sessions: Session[];
  media: BackupMedia[];
  plan: Plan;
  runs: Run[];
  body: BodyEntry[];
  meals: Meal[];
  intakes: Intake[];
  shoes: Shoe[];
  friends: Friend[];
  profile: Profile | null;
  gyms: Gym[];
  foods: MyFood[];
  target: DayTarget | null;
}

export interface BackupMedia {
  id: string;
  mime: ImageMime;
  data: string;
}

export function createBackup(
  data: { exercises: Exercise[]; playlists: Playlist[]; sessions: Session[]; media?: BackupMedia[]; plan?: Plan; runs?: Run[]; body?: BodyEntry[]; meals?: Meal[]; intakes?: Intake[]; shoes?: Shoe[]; friends?: Friend[]; profile?: Profile | null; gyms?: Gym[]; foods?: MyFood[]; target?: DayTarget | null },
  now: Date = new Date(),
): Backup {
  return {
    app: 'wegogym',
    version: BACKUP_VERSION,
    exportedAt: now.toISOString(),
    exercises: data.exercises,
    playlists: data.playlists,
    sessions: data.sessions,
    media: data.media ?? [],
    plan: data.plan ?? emptyPlan(),
    runs: data.runs ?? [],
    body: data.body ?? [],
    meals: data.meals ?? [],
    intakes: data.intakes ?? [],
    shoes: data.shoes ?? [],
    friends: data.friends ?? [],
    profile: data.profile ?? null,
    gyms: data.gyms ?? [],
    foods: data.foods ?? [],
    target: data.target ?? null,
  };
}

export type ParseResult = { ok: true; data: Backup } | { ok: false; error: string };

const byteLength = (s: string): number =>
  s.length > BACKUP_MAX_BYTES ? s.length : new TextEncoder().encode(s).length;

function dupes(ids: string[]): string | null {
  const seen = new Set<string>();
  for (const i of ids) {
    if (seen.has(i)) return i;
    seen.add(i);
  }
  return null;
}

export function parseBackup(raw: string): ParseResult {
  if (typeof raw !== 'string' || raw.length === 0) return { ok: false, error: 'Empty file.' };
  if (byteLength(raw) > BACKUP_MAX_BYTES) {
    return { ok: false, error: 'File too large (60 MB maximum).' };
  }
  let json: unknown;
  try {
    json = JSON.parse(raw);
  } catch {
    return { ok: false, error: "This file is not valid JSON." };
  }
  const parsed = BackupSchema.safeParse(json);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const where = issue ? issue.path.join('.') : '';
    return { ok: false, error: `Invalid backup${where ? ` (${where})` : ''}: ${issue?.message ?? 'unknown format'}.` };
  }
  const data = parsed.data as unknown as Backup;

  for (const [label, list] of [
    ['exercises', data.exercises],
    ['playlists', data.playlists],
    ['workouts', data.sessions],
    ['runs', data.runs],
    ['measurements', data.body],
    ['meals', data.meals],
    ['supplements', data.intakes],
    ['shoes', data.shoes],
    ['friends', data.friends],
    ['images', data.media],
    ['gyms', data.gyms],
    ['foods', data.foods],
  ] as const) {
    const d = dupes(list.map((x) => x.id));
    if (d) return { ok: false, error: `Duplicate id in ${label}: ${d}.` };
  }

  for (const m of data.media) {
    const bytes = fromBase64(m.data);
    const real = bytes ? sniffImage(bytes) : null;
    if (!bytes || bytes.length > IMAGE_MAX_BYTES || real !== m.mime) {
      return { ok: false, error: `Image “${m.id}” is invalid (wrong content or image type).` };
    }
  }
  const playlistIds = new Set(data.playlists.map((p) => p.id));
  for (const ref of [...data.plan.template.flat(), ...Object.values(data.plan.overrides).flat()]) {
    if (!playlistIds.has(ref)) return { ok: false, error: `The plan references an unknown playlist: ${ref}.` };
  }
  const mediaIds = new Set(data.media.map((m) => m.id));
  for (const e of data.exercises) {
    if (e.imageId !== null && !mediaIds.has(e.imageId)) {
      return { ok: false, error: `Exercise “${e.id}” references an unknown image: ${e.imageId}.` };
    }
  }

  for (const m of data.meals) {
    if (m.imageId !== null && !mediaIds.has(m.imageId)) return { ok: false, error: `Meal “${m.id}” references an unknown image: ${m.imageId}.` };
  }

  for (const f of data.foods) {
    if (f.imageId !== null && !mediaIds.has(f.imageId)) return { ok: false, error: `Food “${f.id}” references an unknown image: ${f.imageId}.` };
  }

  const photo = data.profile?.photoId;
  if (photo !== undefined && !mediaIds.has(photo)) return { ok: false, error: `Your profile references an unknown image: ${photo}.` };

  const shoeIds = new Set(data.shoes.map((s) => s.id));
  for (const r of data.runs) {
    if (r.shoeId !== undefined && !shoeIds.has(r.shoeId)) return { ok: false, error: `Run “${r.id}” references an unknown pair of shoes: ${r.shoeId}.` };
  }

  const known = new Set(data.exercises.map((e) => e.id));
  for (const s of data.sessions) {
    for (const e of s.exercises) {
      if (!known.has(e.exerciseId)) {
        return { ok: false, error: `Workout “${s.id}” references an unknown exercise: ${e.exerciseId}.` };
      }
    }
  }
  for (const p of data.playlists) {
    for (const sl of p.slots) {
      for (const x of sl.exerciseIds) {
        if (!known.has(x)) return { ok: false, error: `Playlist “${p.id}” references an unknown exercise: ${x}.` };
      }
    }
  }
  return { ok: true, data };
}
