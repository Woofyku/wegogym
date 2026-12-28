import { describe, expect, it } from 'vitest';
import { dialOf } from '../../src/domain/gyms';
import { LIBRARY } from '../../src/domain/library';

const of = (name: string, steps: number[] | null = [10, 20]) => dialOf({ ...LIBRARY.find((e) => e.name === name)!, weightSteps: steps });

describe('ce qu’on règle à l’écran', () => {
  it('chaque matériel a son objet', () => {
    expect(of('Lat pulldown')).toBe('stack');
    expect(of('Leg extension')).toBe('dial');
    expect(of('Incline dumbbell press')).toBe('rack');
    expect(of('Bench press', null)).toBe('discs');
    expect(of('Leg press', null)).toBe('discs');
  });
  it('sans échelle de poids, on tape', () => {
    for (const name of ['Lat pulldown', 'Leg extension', 'Incline dumbbell press']) expect(of(name, null)).toBe('typed');
  });
  it('la pile de plaques n’existe que pour les poulies', () => {
    for (const e of LIBRARY) if (e.equipment !== 'cable') expect(dialOf({ ...e, weightSteps: [10, 20] }), e.name).not.toBe('stack');
  });
});
