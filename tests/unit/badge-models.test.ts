import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { partGeometry, readBadges, tierOf } from '../../src/badge';
import { Spin, Swipe } from '../../src/badge/spin';
import { LAST_STEP, RANK_MUSCLES } from '../../src/domain/rank';
import { placeCanvas } from '../../src/ui/SpinBadge';

const steps = Array.from({ length: LAST_STEP + 1 }, (_, i) => i);

describe.each(RANK_MUSCLES)('badges 3D : %s', (muscle) => {
  const raw = readFileSync(join(__dirname, `../../public/badges/${muscle}.bin`));
  const badges = readBadges(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength) as ArrayBuffer);
  const partsOf = (step: number) => tierOf(badges, step).parts.filter((p) => p.on.includes(step));
  const triangles = (step: number) => partsOf(step).reduce((n, p) => n + p.index / 3, 0);

  it('les 16 marches y sont, dans un fichier léger', () => {
    expect(badges.tiers.flatMap((t) => Object.keys(t.steps)).map(Number)).toEqual(steps);
    expect(raw.length).toBeLessThan(1.4 * 1024 * 1024);
  });
  it('un fichier qui n’en est pas un est refusé', () => {
    expect(() => readBadges(new ArrayBuffer(4))).toThrow();
    expect(() => readBadges(new TextEncoder().encode('<!doctype html><html>').buffer as ArrayBuffer)).toThrow();
  });
  it('chaque pièce est lisible et tient dans la place prévue quand le badge tourne', () => {
    for (const step of steps) {
      const f = tierOf(badges, step).steps[String(step)]!;
      let far = 0;
      for (const p of partsOf(step)) {
        expect(tierOf(badges, step).materials[p.mat], p.mat).toBeDefined();
        const g = partGeometry(badges, p);
        const at = g.getAttribute('position');
        const shade = g.getAttribute('shade');
        const index = g.getIndex()!;
        let highest = 0;
        for (let i = 0; i < index.count; i++) highest = Math.max(highest, index.getX(i));
        expect(highest).toBe(p.verts - 1);
        for (let i = 0; i < at.count; i++) {
          far = Math.max(far, Math.hypot(at.getX(i), at.getZ(i)) * badges.span);
          expect(shade.getX(i)).toBeGreaterThanOrEqual(0);
        }
        g.dispose();
      }
      expect(far / Math.sqrt(badges.eye ** 2 - far ** 2)).toBeLessThanOrEqual(f.reach + 0.001);
    }
  });
  it('d’une division à la suivante, rien de décoratif ne part et quelque chose s’ajoute', () => {
    for (let tier = 0; tier < 5; tier++) {
      const [third, second, first] = [0, 1, 2].map((k) => partsOf(tier * 3 + k));
      // ce qui ne vaut que pour une marche : la corne, le chiffre du dos, le serre-disque
      const lasting = (parts: typeof third) => new Set(parts!.filter((p) => p.on.length > 1 || p.on[0]! % 3 === 2).map((p) => `${p.at}-${p.mat}`));
      const [a, b, c] = [lasting(third), lasting(second), lasting(first)];
      for (const p of a) expect(b.has(p)).toBe(true);
      for (const p of b) expect(c.has(p)).toBe(true);
      expect(b.size).toBeGreaterThan(a.size + 1); // un disque de plus sur la barre, et l'ornement
      expect(c.size).toBeGreaterThan(b.size + 1);
      expect(triangles(tier * 3 + 2)).toBeGreaterThan(triangles(tier * 3 + 1));
    }
  });
  it('la 3D se pose exactement sur l’image fixe', () => {
    const f = { u: 0.01, w: -0.005, half: 0.16, reach: 0.2, top: 0.15, bottom: 0.17 };
    const at = placeCanvas(f, 320); // 1000 px par unité
    expect(at.width).toBeCloseTo(400);
    expect(at.height).toBeCloseTo(320);
    // l'axe du badge (u = 0, w = 0) tombe au même point dans les deux cadres
    expect(at.left + at.width / 2).toBeCloseTo((f.half - f.u) * 1000);
    expect(at.top + f.top * 1000).toBeCloseTo((f.half + f.w) * 1000);
  });
});

describe('mouvement du badge', () => {
  const run = (s: Spin, seconds: number) => { for (let t = 0; t < seconds; t += 1 / 60) s.advance(1 / 60); };
  it('tourne sans fin, dans les deux sens', () => {
    const s = new Spin();
    for (let i = 0; i < 100; i++) { s.grab(); s.turn(1); s.release(0); }
    expect(s.angle).toBeCloseTo(100);
    for (let i = 0; i < 300; i++) s.turn(-1);
    expect(s.angle).toBeCloseTo(-200);
  });
  it('lancé, il continue, ralentit, puis reste où il s’arrête', () => {
    const s = new Spin();
    s.grab(); s.release(10);
    run(s, 1);
    const after = s.angle;
    expect(after).toBeGreaterThan(4);
    expect(s.moving).toBe(true);
    run(s, 10);
    expect(s.moving).toBe(false);
    expect(s.angle).toBeGreaterThan(after);
    const rest = s.angle;
    run(s, 1);
    expect(s.angle).toBe(rest);
  });
  it('un doigt posé l’arrête net', () => {
    const s = new Spin();
    s.grab(); s.release(10); run(s, 0.2); s.grab();
    const at = s.angle;
    run(s, 1);
    expect(s.angle).toBe(at);
  });
  it.each([[16, 'téléphone rapide'], [150, 'téléphone lent']])('le doigt lance le badge, sauf s’il s’arrête avant de se lever (un passage toutes les %i ms, %s)', (every) => {
    const swipe = () => { const s = new Swipe(0, 1000); for (let i = 1; i <= 10; i++) expect(s.move(-20 * i, 1000 + every * i)).toBe(-20); return s; };
    const end = 1000 + every * 10;
    expect(swipe().lift(end + every)).toBeCloseTo(-20_000 / every);
    expect(swipe().lift(end + 400)).toBe(0);
    expect(new Swipe(0, 1000).lift(1010)).toBe(0); // un simple toucher
  });
  it('le tour d’arrivée finit de face', () => {
    const s = new Spin();
    s.twirl();
    run(s, 0.5);
    expect(s.angle).toBeLessThan(0);
    run(s, 2);
    expect(s.angle).toBe(0);
    expect(s.moving).toBe(false);
  });
});
