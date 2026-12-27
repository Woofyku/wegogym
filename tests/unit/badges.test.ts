import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sniffImage } from '../../src/domain/media';
import { LAST_STEP, RANK_MUSCLES } from '../../src/domain/rank';

const dir = join(__dirname, '../../public/badges');
const steps = Array.from({ length: LAST_STEP + 1 }, (_, i) => i);
const SIDES = [176, 512];

describe('badges des grades', () => {
  it('par muscle, une image par marche et par taille, et la géométrie ; rien d’autre', () => {
    expect(readdirSync(dir).sort()).toEqual(RANK_MUSCLES.flatMap((m) => [...steps.flatMap((s) => SIDES.map((n) => `${m}-${s}-${n}.webp`)), `${m}.bin`]).sort());
  });
  it('des WebP carrés à fond transparent, tous différents ; les petits, gardés hors ligne, sont légers', () => {
    const seen = new Set<string>();
    const total = { 176: 0, 512: 0 } as Record<number, number>;
    for (const m of RANK_MUSCLES) for (const s of steps) for (const n of SIDES) {
      const f = readFileSync(join(dir, `${m}-${s}-${n}.webp`));
      expect(sniffImage(f)).toBe('image/webp');
      expect(f.toString('latin1', 12, 16)).toBe('VP8X');
      expect(f[20]! & 0x10).toBe(0x10); // transparence
      expect([f.readUIntLE(24, 3) + 1, f.readUIntLE(27, 3) + 1]).toEqual([n, n]);
      seen.add(f.toString('base64'));
      total[n]! += f.length;
    }
    expect(seen.size).toBe(RANK_MUSCLES.length * steps.length * SIDES.length);
    expect(total[176]).toBeLessThan(1.1 * 1024 * 1024);
    expect(total[512]).toBeLessThan(4 * 1024 * 1024);
  });
});
