import { describe, expect, it } from 'vitest';
import { formatReps } from '../../src/domain/format';
import { parseRepsInput, repsMode, toRepsMode, turnReps, type RepsMode } from '../../src/ui/lib/inputs';

const R = (s: string) => parseRepsInput(s)!;
const show = (r: ReturnType<typeof R>) => formatReps(r.reps, r.repsMax, r.approx);
const to = (s: string, m: RepsMode) => show(toRepsMode(R(s), m));

describe('reps : exactes, environ, fourchette', () => {
  it('reconnaît la façon de noter', () => {
    expect(['12', '', '~10', '8-10', '~8-10'].map((s) => repsMode(R(s)))).toEqual(['exact', 'exact', 'about', 'range', 'range']);
  });
  it('changer de façon garde le nombre', () => {
    expect([to('10', 'about'), to('10', 'range'), to('~10', 'range'), to('8-12', 'exact'), to('8-12', 'about'), to('~9', 'exact')]).toEqual(['~10', '10-12', '10-12', '8', '~8', '9']);
    expect(to('8-12', 'range')).toBe('8-12'); // retoucher la même touche ne change rien
    expect([to('', 'exact'), to('', 'about'), to('', 'range')]).toEqual(['10', '~10', '10-12']);
  });
  it('un bout de la fourchette pousse l’autre, jamais ne le croise', () => {
    expect(show(turnReps(R('8-10'), 'to', 11))).toBe('8-11');
    expect(show(turnReps(R('8-10'), 'to', 7))).toBe('6-7');
    expect(show(turnReps(R('8-10'), 'from', 12))).toBe('12-13');
    expect(show(turnReps(R('~10'), 'to', 12))).toBe('~12');
  });
  it('tout ce qui sort de la roue se relit à l’identique, jusqu’aux limites', () => {
    for (const s of ['0', '~0', '0-1', '100', '~100', '99-100', '55-60']) for (const m of ['exact', 'about', 'range'] as const) for (const end of ['from', 'to'] as const) for (const n of [-3, 0, 1, 50, 99, 100, 140]) {
      const r = turnReps(toRepsMode(R(s), m), end, n);
      expect(R(show(r)), `${s} ${m} ${end} ${n}`).toEqual(r);
      expect(Math.max(r.reps!, r.repsMax ?? 0)).toBeLessThanOrEqual(100);
    }
  });
});
