import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { sniffImage } from '../../src/domain/media';
import { LAST_STEP } from '../../src/domain/rank';

const dir = join(__dirname, '../../public/badges');
const steps = Array.from({ length: LAST_STEP + 1 }, (_, i) => i);
const SIDES = [176, 512];

describe('badges des grades', () => {
  it('une image par marche et par taille, la géométrie, rien d’autre', () => {
    expect(readdirSync(dir).sort()).toEqual([...steps.flatMap((s) => SIDES.map((n) => `${s}-${n}.webp`)), 'models.bin'].sort());
  });
  it('des WebP carrés à fond transparent, tous différents, légers à garder hors ligne', () => {
    const seen = new Set<string>();
    let total = 0;
    for (const s of steps) for (const n of SIDES) {
      const f = readFileSync(join(dir, `${s}-${n}.webp`));
      expect(sniffImage(f)).toBe('image/webp');
      expect(f.toString('latin1', 12, 16)).toBe('VP8X');
      expect(f[20]! & 0x10).toBe(0x10); // transparence
      expect([f.readUIntLE(24, 3) + 1, f.readUIntLE(27, 3) + 1]).toEqual([n, n]);
      seen.add(f.toString('base64'));
      total += f.length;
    }
    expect(seen.size).toBe(steps.length * SIDES.length);
    expect(total).toBeLessThan(1.2 * 1024 * 1024);
  });
});
