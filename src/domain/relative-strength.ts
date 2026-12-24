/** Force selon le poids du corps : 1RM estimé ÷ poids, aujourd'hui et trois mois plus tôt. Fonctions pures. */
import { bests } from './live';
import { addDays } from './planning';
import type { BodyEntry, Exercise, Session } from './types';

/** Fenêtre où l'on cherche la meilleure série : une séance moyenne ne doit pas faire baisser la force. */
const WINDOW = 42;
const AGO = 84;
/** Une pesée plus lointaine ne dit plus rien. */
const WEIGHED_WITHIN = 60;

export interface RelativeStrength {
  exerciseId: string;
  /** 1RM estimé ÷ poids du corps, au centième. */
  ratio: number;
  oneRepMax: number;
  bodyKg: number;
  /** Il y a trois mois, ou au plus tôt si l'historique est plus court ; null sans rien à comparer. */
  before: { ratio: number; date: string } | null;
}

const days = (a: string, b: string): number => Math.abs(Date.parse(a) - Date.parse(b)) / 86_400_000;
const r2 = (n: number): number => Math.round(n * 100) / 100;

/** Poids du corps mesuré au plus près de ce jour. */
function weightAt(body: readonly BodyEntry[], date: string): number | null {
  let best: BodyEntry | null = null;
  for (const b of body) if (b.weightKg !== null && days(b.date, date) <= WEIGHED_WITHIN && (!best || days(b.date, date) < days(best.date, date))) best = b;
  return best?.weightKg ?? null;
}

interface Point {
  date: string;
  max: number;
}

function strength(ex: Exercise, points: readonly Point[], body: readonly BodyEntry[], today: string): RelativeStrength | null {
  const at = (list: readonly Point[], date: string): { ratio: number; max: number; kg: number } | null => {
    const kg = weightAt(body, date);
    if (kg === null || list.length === 0) return null;
    // tractions ou dips lestés : on soulève aussi son corps
    const max = Math.max(...list.map((p) => p.max)) + (ex.bodyweight ? kg : 0);
    return { ratio: r2(max / kg), max, kg };
  };
  const now = at(points.filter((p) => p.date > addDays(today, -WINDOW)), today);
  if (!now) return null;
  const older = points.filter((p) => p.date <= addDays(today, -WINDOW));
  const ref = older.filter((p) => p.date <= addDays(today, -AGO)).at(-1) ?? older[0];
  const was = ref ? at(older.filter((p) => p.date <= ref.date && p.date > addDays(ref.date, -WINDOW)), ref.date) : null;
  return { exerciseId: ex.id, ratio: now.ratio, oneRepMax: now.max, bodyKg: now.kg, before: was && ref ? { ratio: was.ratio, date: ref.date } : null };
}

/** Tous les exos faits avec du poids ces six dernières semaines, du plus fort au moins fort. Séances datées seulement. */
export function relativeStrengths(i: { sessions: readonly Session[]; exercises: readonly Exercise[]; body: readonly BodyEntry[]; today: string }): RelativeStrength[] {
  if (!i.body.some((b) => b.weightKg !== null)) return [];
  const points = new Map<string, Point[]>();
  for (const s of i.sessions.filter((x) => x.date !== null && x.date <= i.today).sort((a, b) => a.date!.localeCompare(b.date!))) {
    for (const e of s.exercises) {
      const { oneRepMax } = bests(e.sets.filter((x) => !x.tags.includes('eccentric')));
      if (oneRepMax > 0) points.set(e.exerciseId, [...(points.get(e.exerciseId) ?? []), { date: s.date!, max: oneRepMax }]);
    }
  }
  return i.exercises
    .flatMap((ex) => strength(ex, points.get(ex.id) ?? [], i.body, i.today) ?? [])
    .sort((a, b) => b.ratio - a.ratio || a.exerciseId.localeCompare(b.exerciseId));
}
