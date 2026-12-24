import { createBackup } from '../../src/data/backup';
import { LIBRARY } from '../../src/domain/library';
import { addDays, emptyPlan, setTemplateDay } from '../../src/domain/planning';
import { weekStartOf } from '../../src/domain/stats';
import type { BodyEntry, Exercise, Run, Session } from '../../src/domain/types';
import { mkPlaylist, mkSession, mkSet } from './factories';

export const STUCK_IDS = ['lib-bench-press', 'lib-barbell-bend-row', 'lib-military-press-dumbbells'];

/**
 * Quelqu'un qui s'entraîne depuis 15 semaines : deux séances par semaine (4 séries par exo), aucun progrès depuis
 * 5 semaines, un poids qui baisse, une course par semaine de plus en plus vite. Rien encore cette semaine.
 */
export function stuckAthlete(today: string): { exercises: Exercise[]; sessions: Session[]; body: BodyEntry[]; runs: Run[]; playlists: ReturnType<typeof mkPlaylist>[] } {
  const monday = weekStartOf(today);
  const sessions: Session[] = [];
  for (let w = 15; w >= 1; w--) for (const d of [0, 3]) {
    const date = addDays(monday, -7 * w + d);
    const s = mkSession(`s-${w}-${d}`, date, STUCK_IDS, { title: 'Upper', playlistId: 'pl-upper', startedAt: `${date}T17:00:00.000Z`, endedAt: `${date}T17:36:00.000Z` });
    const kg = w > 5 ? 0 : 1; // un palier franchi il y a 5 semaines, puis plus rien
    s.exercises.forEach((e, i) => (e.sets = Array.from({ length: 4 }, () => mkSet({ weight: [57.5, 47.5, 18][i]! + kg * [2.5, 2.5, 2][i]!, reps: 8 }))));
    sessions.push(s);
  }
  return {
    exercises: LIBRARY.map((e) => ({ ...e, aliases: [...e.aliases], secondary: [...e.secondary] })),
    sessions,
    playlists: [mkPlaylist('pl-upper', [...STUCK_IDS, 'lib-lateral-raise', 'lib-dumbbell-curl', 'lib-rope-pushdown'].filter((id) => LIBRARY.some((e) => e.id === id)).map((id) => [id]), 'Upper')],
    body: [100, 60, 30, 2].map((ago, i) => ({ id: `body-${addDays(today, -ago)}`, date: addDays(today, -ago), weightKg: 84 - i, parts: {} })),
    runs: Array.from({ length: 9 }, (_, i) => ({ id: `run-${i}`, date: addDays(today, -7 * i - 2), distanceKm: 8, durationMin: 42 + i * 0.4, note: null })),
  };
}

/** La même personne, dans un fichier de sauvegarde, avec ses séances le lundi et le jeudi. */
export const stuckBackup = (today: string): string => JSON.stringify(createBackup({ ...stuckAthlete(today), plan: setTemplateDay(setTemplateDay(emptyPlan(), 0, ['pl-upper']), 3, ['pl-upper']) }));
