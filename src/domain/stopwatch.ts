/**
 * Chronomètre de séance : la durée de chaque série, puis le repos jusqu'à la suivante.
 * L'heure de départ fait foi, pas un compteur : il tient quand le téléphone se verrouille ou que l'appli se ferme.
 * Fonctions pures ; les heures sont des dates ISO.
 */
import type { Session, SetEntry, Timer } from './types';

/** Au-delà, on a oublié d'arrêter : la mesure est jetée. */
export const LONGEST = 3600;

const between = (from: string, to: string): number => Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 1000));
const kept = (s: number): number | null => (Number.isFinite(s) && s >= 1 && s <= LONGEST ? s : null);

function patchSet(s: Session, exercise: number, set: number, patch: Partial<SetEntry>): Session {
  return { ...s, exercises: s.exercises.map((e, i) => (i === exercise ? { ...e, sets: e.sets.map((x, k) => (k === set ? { ...x, ...patch } : x)) } : e)) };
}

const drop = ({ timer: _, ...s }: Session): Session => s;

/** Le repos qui court appartient à la série d'avant : il s'arrête là. */
function endRest(s: Session, now: string): Session {
  const t = s.timer;
  if (t?.phase !== 'rest' || t.set === undefined) return s;
  const i = s.exercises.findIndex((e) => e.exerciseId === t.exerciseId);
  const rest = kept(between(t.since, now));
  return i < 0 || !s.exercises[i]!.sets[t.set] || rest === null ? s : patchSet(s, i, t.set, { rest });
}

/** La série commence : le repos d'avant est noté. */
export function startSet(s: Session, exercise: number, now: string): Session {
  const exerciseId = s.exercises[exercise]?.exerciseId;
  return exerciseId ? { ...endRest(s, now), timer: { phase: 'set', exerciseId, since: now } } : s;
}

/** La série est finie, pas encore notée : le repos part. */
export function stopSet(s: Session, now: string): Session {
  const t = s.timer;
  if (t?.phase !== 'set') return s;
  const work = kept(between(t.since, now));
  return { ...s, timer: { phase: 'rest', exerciseId: t.exerciseId, since: now, ...(work !== null && { work }) } };
}

/** Une série vient d'être notée : elle prend sa durée, et le repos court depuis sa fin. */
export function logged(s: Session, exercise: number, set: number, now: string): Session {
  const exerciseId = s.exercises[exercise]?.exerciseId;
  if (!exerciseId) return s;
  const mine = s.timer?.exerciseId === exerciseId ? stopSet(s, now) : s;
  const t = mine.timer;
  // arrêtée avant d'être notée : son repos court déjà
  if (t?.phase === 'rest' && t.set === undefined && t.exerciseId === exerciseId) {
    return { ...patchSet(mine, exercise, set, t.work === undefined ? {} : { seconds: t.work }), timer: { phase: 'rest', exerciseId, since: t.since, set } };
  }
  // notée sans avoir lancé le chrono : on ne sait pas quand elle a commencé, seul son repos se mesure
  return { ...s, timer: { phase: 'rest', exerciseId, since: now, set } };
}

/** Une série de l'exo a été insérée (+1) ou retirée (-1) à ce rang : le repos en cours suit la sienne. */
export function shiftTimer(s: Session, exercise: number, at: number, by: 1 | -1): Session {
  const t = s.timer;
  if (t?.set === undefined || s.exercises[exercise]?.exerciseId !== t.exerciseId) return s;
  if (by === -1 && at === t.set) return drop(s);
  return at <= t.set ? { ...s, timer: { ...t, set: t.set + by } } : s;
}

/** Ce que montre le chrono, en secondes. `work` : la série en cours ou la dernière ; `rest` : null tant qu'on travaille. */
export interface Reading {
  exerciseId: string;
  running: boolean;
  work: number | null;
  rest: number | null;
  /** Tout l'exo, jusqu'à maintenant. */
  exercise: number;
}

export function read(s: Session, now: string): Reading | null {
  const t = s.timer;
  if (!t) return null;
  const live = between(t.since, now);
  if (live > LONGEST) return null;
  const e = s.exercises.find((x) => x.exerciseId === t.exerciseId);
  if (!e) return null;
  const last = t.set === undefined ? undefined : e.sets[t.set];
  const work = t.phase === 'set' ? live : (t.work ?? last?.seconds ?? null);
  const past = e.sets.reduce((n, x) => n + (x.seconds ?? 0) + (x === last ? 0 : (x.rest ?? 0)), 0);
  return { exerciseId: t.exerciseId, running: t.phase === 'set', work, rest: t.phase === 'set' ? null : live, exercise: past + live + (t.work ?? 0) };
}

/** Durée d'un exo : ses séries et les repos entre elles. Le repos d'après la dernière est celui qui mène à l'exo suivant. null sans mesure. */
export function exerciseSeconds(sets: readonly SetEntry[]): number | null {
  if (!sets.some((x) => x.seconds !== undefined)) return null;
  return sets.reduce((n, x, i) => n + (x.seconds ?? 0) + (i < sets.length - 1 ? (x.rest ?? 0) : 0), 0);
}

/** « 0:42 », « 12:05 », « 1:02:30 » */
export const clock = (s: number): string => {
  const [h, m, sec] = [Math.floor(s / 3600), Math.floor(s / 60) % 60, String(s % 60).padStart(2, '0')];
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${sec}` : `${m}:${sec}`;
};
