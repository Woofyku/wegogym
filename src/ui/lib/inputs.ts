/** « 12 », « 8-10 », « ~10 » → reps, fourchette et approximation. */
export function parseRepsInput(text: string): { reps: number | null; repsMax: number | null; approx: boolean } | null {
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
