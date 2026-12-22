import type { SetEntry, SetTag } from './types';

export const TAG_LABEL: Record<SetTag, string> = {
  slow: 'slow',
  very_slow: 'very slow',
  tempo: 'tempo',
  max: 'max',
  squeeze: 'squeeze',
  unilateral: 'unilatéral',
  myo: 'myo-reps',
  explosive: 'explosif',
  assisted: 'aidé',
  eccentric: 'excentrique',
  iso: 'iso',
  to_increase: 'à monter',
};

export function formatWeight(weight: number | null, plus: number): string {
  if (weight === null) return '–';
  return `${weight}${'+'.repeat(Math.max(0, plus))}`;
}

export function formatReps(reps: number | null, repsMax: number | null, approx: boolean): string {
  if (reps === null) return '';
  const body = repsMax !== null ? `${reps}-${repsMax}` : `${reps}`;
  return approx ? `~${body}` : body;
}

/** Affichage d'une série dans le style du carnet : "10 × 100", "8-10 × 25+", "↳ × 27.5 · max". */
export function formatSet(s: SetEntry): string {
  const reps = formatReps(s.reps, s.repsMax, s.approx);
  let body: string;
  if (s.weight === null) body = reps ? `${reps} reps` : '–';
  else body = reps ? `${reps} × ${formatWeight(s.weight, s.plus)}` : `× ${formatWeight(s.weight, s.plus)}`;
  let out = body;
  if (s.kind === 'warmup') out = `warm-up ${body}`.replace(/ –$/, '');
  else if (s.drop) out = `↳ ${body}`;
  if (s.tags.length) out += ` · ${s.tags.map((t) => TAG_LABEL[t]).join(' · ')}`;
  return out;
}
