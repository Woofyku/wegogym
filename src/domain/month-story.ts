/** Le mois raconté en quelques pages plein écran : seulement ce qui s'est vraiment passé. Fonctions pures. */
import type { MonthReview } from './month';
import { muscleRanks, rank, stepOf, type RankInput, type RankMuscle } from './rank';
import type { Muscle } from './types';

export type StoryPage =
  | { kind: 'workouts'; sessions: number; more: number }
  | { kind: 'muscles'; sets: number; top: Muscle | null }
  | { kind: 'record'; exerciseId: string; from: number; to: number }
  | { kind: 'grade'; muscle: RankMuscle; step: number }
  | { kind: 'runs'; runs: number; km: number }
  | { kind: 'end' };

export interface GradeGain { muscle: RankMuscle; step: number }

/** Les badges plus hauts à la fin du mois qu'au début, du plus haut au plus bas. */
export function gradesGained(month: string, i: RankInput): GradeGain[] {
  const upTo = (end: string) => muscleRanks(rank({ ...i, sessions: i.sessions.filter((s) => s.date === null || s.date <= end) }));
  const before = upTo(`${month}-00`); // les carnets sans date passent avant
  return upTo(`${month}-31`).flatMap(({ muscle, best }, k) => {
    const was = before[k]!.best;
    const step = best ? stepOf(best.score) : -1;
    return best && step > (was ? stepOf(was.score) : -1) ? [{ muscle, step }] : [];
  }).sort((a, b) => b.step - a.step);
}

/** Au plus deux badges : au-delà la story traîne. */
const GRADES_SHOWN = 2;

export function monthStory(r: MonthReview, grades: readonly GradeGain[]): StoryPage[] {
  const pages: StoryPage[] = [];
  if (r.sessions > 0) pages.push({ kind: 'workouts', sessions: r.sessions, more: Math.max(0, r.vsPrevious?.sessions ?? 0) });
  if (r.sets > 0) pages.push({ kind: 'muscles', sets: r.sets, top: r.muscles[0]?.muscle ?? null });
  if (r.progress[0]) pages.push({ kind: 'record', ...r.progress[0] });
  for (const g of grades.slice(0, GRADES_SHOWN)) pages.push({ kind: 'grade', ...g });
  if (r.runs > 0) pages.push({ kind: 'runs', runs: r.runs, km: r.km });
  return pages.length > 0 ? [...pages, { kind: 'end' }] : [];
}
