export interface Reps { reps: number | null; repsMax: number | null; approx: boolean }

/** « 12 », « 8-10 », « ~10 » → reps, fourchette et approximation. */
export function parseRepsInput(text: string): Reps | null {
  const t = text.trim();
  if (t === '') return { reps: null, repsMax: null, approx: false };
  const m = /^(~?)\s*(\d{1,4})(?:\s*[-–]\s*(\d{1,4}))?$/.exec(t);
  if (!m) return null;
  const reps = Number(m[2]);
  const max = m[3] === undefined ? null : Number(m[3]);
  if (max !== null && max <= reps) return null;
  return { reps, repsMax: max, approx: m[1] === '~' };
}

export function parseWeightInput(text: string): number | null | undefined {
  const t = text.trim().replace(',', '.');
  if (t === '') return null;
  if (!/^\d{1,4}(\.\d{1,2})?$/.test(t)) return undefined;
  return Number(t);
}

export const MAX_REPS = 100;
/** Le nombre exact, « environ », ou une fourchette. */
export type RepsMode = 'exact' | 'about' | 'range';
export const repsMode = (r: Reps): RepsMode => (r.repsMax !== null ? 'range' : r.approx ? 'about' : 'exact');

/** Changer de façon de noter garde le nombre ; une fourchette s'ouvre deux reps plus haut. */
export function toRepsMode(r: Reps, mode: RepsMode): Reps {
  if (mode === repsMode(r) && r.reps !== null) return r;
  const n = r.reps ?? 10;
  if (mode !== 'range') return { reps: n, repsMax: null, approx: mode === 'about' };
  const from = Math.min(n, MAX_REPS - 1);
  return { reps: from, repsMax: Math.min(MAX_REPS, from + 2), approx: false };
}

/** La roue tourne le nombre, ou un bout de la fourchette : elle pousse l'autre bout au lieu de le croiser. */
export function turnReps(r: Reps, end: 'from' | 'to', n: number): Reps {
  const v = Math.min(MAX_REPS, Math.max(0, n));
  if (r.repsMax === null) return { ...r, reps: v };
  if (end === 'from') { const reps = Math.min(MAX_REPS - 1, v); return { ...r, reps, repsMax: Math.max(r.repsMax, reps + 1) }; }
  const repsMax = Math.max(1, v);
  return { ...r, reps: Math.min(r.reps ?? 0, repsMax - 1), repsMax };
}
