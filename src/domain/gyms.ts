/**
 * Les salles : les plaques d'une poulie ou d'une machine ne pèsent pas pareil partout.
 * Chaque séance retient la sienne ; la dernière fois, l'objectif et la courbe se lisent salle par salle.
 * Une barre, des disques ou des haltères pèsent la même chose partout : leur historique reste commun.
 * Fonctions pures.
 */
import { slug } from './names';
import { DUMBBELL_STEPS, DUMBBELL_STEPS_AWAY, STACK_STEPS, nearestStep, onLadder, splitStack, validateSteps } from './weights';
import type { Exercise, Session } from './types';

/** `stack` : l'échelle de chaque machine, comme à Basic-Fit ; `free` : on tape le poids ; une liste : les mêmes plaques sur toutes les machines. */
export type GymWeights = 'stack' | 'free' | number[];
export interface Gym { id: string; name: string; weights: GymWeights }
/** Les salles connues, et celle où l'on est. */
export interface Gyms { list: Gym[]; here: string }

/** Les séances d'avant les salles ont toutes été faites là. */
export const HOME_GYM = 'basic-fit';
export const GYMS_MAX = 12;
export const GYM_NAME_MAX = 30;
export const DEFAULT_GYMS: readonly Gym[] = [
  { id: HOME_GYM, name: 'Basic-Fit', weights: 'stack' },
  { id: 'on-air', name: 'On Air', weights: 'free' },
];

/** Plaques de 15 lb des machines guidées, relevées dans les carnets (39, 45, 52, 59, 66, 73…). */
export const MACHINE_STEPS: readonly number[] = [4.5, 11, 18, 25, 32, 39, 45, 52, 59, 66, 73, 79, 86, 93, 100, 107, 113];

export type GymResult = { ok: true; gyms: Gyms; id: string } | { ok: false; error: string };
const fail = (error: string): GymResult => ({ ok: false, error });

export const cleanGymName = (s: string): string => [...s.replace(/\p{C}/gu, ' ').replace(/\s+/g, ' ').trim()].slice(0, GYM_NAME_MAX).join('').trim();

const readWeights = (x: unknown): GymWeights | null => {
  if (x === 'stack' || x === 'free') return x;
  const v = Array.isArray(x) ? validateSteps(x as number[]) : null;
  return v?.ok ? v.steps : null;
};

/** Relit ce qui est enregistré ; tout ce qui est abîmé est ignoré, et il reste toujours une salle. */
export function readGyms(x: unknown): Gyms {
  const raw = (typeof x === 'object' && x !== null ? x : {}) as { list?: unknown; here?: unknown };
  const list: Gym[] = [];
  for (const g of Array.isArray(raw.list) ? (raw.list as Partial<Gym>[]) : DEFAULT_GYMS) {
    const weights = readWeights(g?.weights);
    const name = typeof g?.name === 'string' ? cleanGymName(g.name) : '';
    if (weights === null || !name || typeof g.id !== 'string' || !/^[A-Za-z0-9_-]{1,60}$/.test(g.id) || list.some((y) => y.id === g.id) || list.length >= GYMS_MAX) continue;
    list.push({ id: g.id, name, weights });
  }
  if (list.length === 0) list.push(...DEFAULT_GYMS.map((g) => ({ ...g })));
  return { list, here: list.some((g) => g.id === raw.here) ? (raw.here as string) : list[0]!.id };
}

export const gymById = (gyms: Gyms, id: string): Gym | null => gyms.list.find((g) => g.id === id) ?? null;
export const gymHere = (gyms: Gyms): Gym => gymById(gyms, gyms.here) ?? gyms.list[0]!;
export const gymOf = (s: Pick<Session, 'gym'>): string => s.gym ?? HOME_GYM;

function check(gyms: Gyms, name: string, weights: GymWeights, self?: string): string | null {
  if (!name) return 'Give the gym a name.';
  if (gyms.list.some((g) => g.id !== self && slug(g.name) === slug(name))) return 'This gym is already in the list.';
  if (Array.isArray(weights)) {
    const v = validateSteps(weights);
    if (!v.ok) return v.error;
  }
  return null;
}

/** Ajoute une salle, et on y est. */
export function addGym(gyms: Gyms, input: { name: string; weights: GymWeights }): GymResult {
  const name = cleanGymName(input.name);
  if (gyms.list.length >= GYMS_MAX) return fail('Too many gyms.');
  const bad = check(gyms, name, input.weights);
  if (bad) return fail(bad);
  const base = slug(name) || 'gym';
  let id = base;
  for (let n = 2; id === HOME_GYM || gyms.list.some((g) => g.id === id); n++) id = `${base}-${n}`;
  return { ok: true, id, gyms: { list: [...gyms.list, { id, name, weights: input.weights }], here: id } };
}

export function editGym(gyms: Gyms, id: string, input: { name: string; weights: GymWeights }): GymResult {
  if (!gymById(gyms, id)) return fail('Gym not found.');
  const name = cleanGymName(input.name);
  const bad = check(gyms, name, input.weights, id);
  if (bad) return fail(bad);
  return { ok: true, id, gyms: { ...gyms, list: gyms.list.map((g) => (g.id === id ? { id, name, weights: input.weights } : g)) } };
}

/** Retire une salle de la liste. Ses séances restent dans l'historique. */
export function removeGym(gyms: Gyms, id: string): GymResult {
  if (!gymById(gyms, id)) return fail('Gym not found.');
  if (gyms.list.length === 1) return fail('Keep at least one gym.');
  const list = gyms.list.filter((g) => g.id !== id);
  return { ok: true, id, gyms: { list, here: gyms.here === id ? list[0]!.id : gyms.here } };
}

/** « 4,5 9 14 » ou « 4.5; 9; 14 » : les poids d'une salle, remis dans l'ordre. */
export function parseSteps(text: string): number[] {
  const found = text.replace(/(\d),(\d)/g, '$1.$2').match(/\d+(?:\.\d+)?/g) ?? [];
  return [...new Set(found.map(Number))].sort((a, b) => a - b);
}

/* ------------------------------------------------------------ comment un exo se charge */

/** Une pile de plaques, des disques de chaque côté, des haltères, ou un poids à taper. */
export type Load = 'stack' | 'discs' | 'dumbbell' | 'free';
export const LOADS: readonly Load[] = ['stack', 'discs', 'dumbbell', 'free'];

/** Machines qui se chargent avec des disques. */
const WITH_DISCS = new Set(['lib-hack-squat', 'lib-sissy-squat', 'lib-leg-press', 'lib-leg-press-calf-raise', 'lib-iso-lateral-low-row', 'lib-chest-supported-row', 'lib-high-row-machine', 'lib-pendulum-squat', 'lib-belt-squat', 'lib-single-leg-press', 'lib-lying-chest-press-machine', 'lib-lat-pulldown-machine', 'lib-single-arm-high-row-machine', 'lib-single-arm-row-machine', 'lib-plate-loaded-shoulder-press', 'lib-reverse-hack-squat', 'lib-reverse-hyperextension']);

export function loadOf(ex: Pick<Exercise, 'id' | 'libraryId' | 'equipment' | 'bodyweight' | 'load'>): Load {
  if (ex.load) return ex.load;
  if (ex.bodyweight || ex.equipment === 'bodyweight') return 'free';
  if (ex.equipment === 'barbell' || ex.equipment === 'ez_bar' || ex.equipment === 'smith') return 'discs';
  if (ex.equipment === 'dumbbell') return 'dumbbell';
  if (ex.equipment === 'machine' || ex.equipment === 'cable') return WITH_DISCS.has(ex.libraryId ?? ex.id) ? 'discs' : 'stack';
  return 'free';
}

/** Ce qu'on règle à l'écran : la pile de plaques d'une poulie, le cadran d'une machine, le râtelier d'haltères, les disques, ou un poids tapé. */
export type Dial = 'stack' | 'dial' | 'rack' | 'discs' | 'typed';
export function dialOf(ex: Pick<Exercise, 'id' | 'libraryId' | 'equipment' | 'bodyweight' | 'load' | 'weightSteps'>): Dial {
  const load = loadOf(ex);
  if (load === 'discs') return 'discs';
  if (ex.weightSteps === null) return 'typed';
  if (load === 'dumbbell') return 'rack';
  return ex.equipment === 'cable' ? 'stack' : 'dial';
}

/** Un kilo y vaut-il un kilo dans toutes les salles ? */
export const sameEverywhere = (ex: Pick<Exercise, 'id' | 'libraryId' | 'equipment' | 'bodyweight' | 'load'>): boolean => {
  const load = loadOf(ex);
  return load === 'discs' || load === 'dumbbell' || (ex.equipment !== 'machine' && ex.equipment !== 'cable');
};

/* ------------------------------------------------------------ vu depuis une salle */

/** L'échelle qui colle le mieux aux poids déjà notés : poulies de 4,5 en 4,5 ou machines de 7 en 7. */
function ladderFor(ex: Pick<Exercise, 'equipment'>, used: readonly number[]): readonly number[] {
  const [usual, other] = ex.equipment === 'machine' ? [MACHINE_STEPS, STACK_STEPS] : [STACK_STEPS, MACHINE_STEPS];
  const off = (steps: readonly number[]): number => used.reduce((n, w) => n + Math.min(3, Math.abs(w - nearestStep(steps, w)!)), 0);
  return off(other) < off(usual) - 0.5 * Math.max(1, used.length * 0.1) ? other : usual;
}

/** Les cylindres de 2,3 kg se posent sur les piles de poulie à Basic-Fit, et dans une salle réglée pareil. */
export const hasAddOns = (ex: Pick<Exercise, 'id' | 'libraryId' | 'equipment' | 'bodyweight' | 'load' | 'weightSteps'>, gym: Pick<Gym, 'weights'>): boolean => gym.weights === 'stack' && dialOf(ex) === 'stack';

/** Les poids qu'on peut choisir pour cet exo dans cette salle ; null = poids libre. Un poids déjà noté qui n'est pas dans l'échelle s'y ajoute. */
export function stepsAt(ex: Exercise, gym: Gym, used: readonly number[]): number[] | null {
  const load = loadOf(ex);
  // des haltères restent des haltères, même là où les machines se règlent en poids libre
  if (load === 'free' || load === 'discs' || (gym.weights === 'free' && load !== 'dumbbell')) return null;
  const base = load === 'dumbbell' ? (gym.id === HOME_GYM ? (ex.weightSteps ?? DUMBBELL_STEPS) : DUMBBELL_STEPS_AWAY) : Array.isArray(gym.weights) ? gym.weights : (ex.weightSteps ?? ladderFor(ex, used));
  const cylinders = load === 'stack' && ex.equipment === 'cable' && gym.weights === 'stack';
  const extra = used.filter((w) => w > 0 && !(cylinders && splitStack(base, w)) && Math.abs(w - nearestStep(base, w)!) > 1.2);
  return [...new Set([...base, ...extra])].sort((a, b) => a - b);
}

export const goalAt = (ex: Exercise, gymId: string): number | null => (gymId === HOME_GYM || sameEverywhere(ex) ? ex.goalKg : (ex.gymGoals?.[gymId] ?? null));

/** Pose l'objectif de cette salle (null le retire). */
export function withGoalAt(ex: Exercise, gymId: string, kg: number | null): Exercise {
  if (gymId === HOME_GYM || sameEverywhere(ex)) return { ...ex, goalKg: kg };
  const { [gymId]: _old, ...others } = ex.gymGoals ?? {};
  const goals = kg === null ? others : { ...others, [gymId]: kg };
  const { gymGoals: _goals, ...rest } = ex;
  return Object.keys(goals).length > 0 ? { ...rest, gymGoals: goals } : rest;
}

export interface LocalView {
  gym: Gym;
  /** Les exos avec l'échelle et l'objectif de cette salle. À lire, jamais à enregistrer. */
  exercises: Exercise[];
  /** Les séances, sans les exos de machine faits dans une autre salle. */
  sessions: Session[];
}

/** Les séances sans les exos de machine faits dans une autre salle. */
export function sessionsAt(gymId: string, exercises: readonly Exercise[], sessions: readonly Session[]): Session[] {
  if (sessions.every((s) => gymOf(s) === gymId)) return [...sessions];
  const shared = new Set(exercises.filter(sameEverywhere).map((e) => e.id));
  return sessions.map((s) => (gymOf(s) === gymId || s.exercises.every((e) => shared.has(e.exerciseId)) ? s : { ...s, exercises: s.exercises.filter((e) => shared.has(e.exerciseId)) }));
}

/** Tout ce qui compare des charges part d'ici : la dernière fois, les records, l'objectif, la courbe. */
export function viewFrom(gym: Gym, exercises: readonly Exercise[], sessions: readonly Session[]): LocalView {
  const local = sessionsAt(gym.id, exercises, sessions);
  const used = new Map<string, Set<number>>();
  const setup = new Map<string, string>(); // le dernier réglage noté dans cette salle
  for (const s of local) {
    for (const e of s.exercises) {
      if (e.setup && gymOf(s) === gym.id) setup.set(e.exerciseId, e.setup);
      for (const x of e.sets) {
        if (x.weight === null) continue;
        if (!used.has(e.exerciseId)) used.set(e.exerciseId, new Set());
        used.get(e.exerciseId)!.add(x.weight);
      }
    }
  }
  return {
    gym,
    sessions: local,
    exercises: exercises.map((e) => {
      const goalKg = goalAt(e, gym.id);
      const steps = stepsAt(e, gym, [...(used.get(e.id) ?? [])]);
      const away = gym.id !== HOME_GYM && !sameEverywhere(e); // le réglage du siège n'est pas le même non plus
      return { ...e, goalKg, ...(away && { defaultSetup: setup.get(e.id) ?? null }), weightSteps: steps && goalKg !== null && !onLadder(steps, goalKg) ? [...steps, goalKg].sort((a, b) => a - b) : steps };
    }),
  };
}

/** Les poids déjà notés pour cet exo, du plus récent au plus ancien, sans doublon : des raccourcis quand on tape le poids. `sessions` dans l'ordre du temps. */
export function usedWeights(sessions: readonly Session[], exerciseId: string, n = 3): number[] {
  const out: number[] = [];
  for (let i = sessions.length - 1; i >= 0 && out.length < n; i--) {
    for (const e of sessions[i]!.exercises) {
      if (e.exerciseId !== exerciseId) continue;
      for (const x of e.sets) if (x.kind === 'work' && x.weight !== null && x.weight > 0 && !out.includes(x.weight)) out.push(x.weight);
    }
  }
  return out.slice(0, n).sort((a, b) => a - b);
}
