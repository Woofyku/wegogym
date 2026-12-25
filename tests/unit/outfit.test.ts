import { describe, expect, it, vi } from 'vitest';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { EXTRAS, HATS, HEADS, isPlain, outfitKey, PLAIN, randomOutfit, readOutfit, SKINS, toggleExtra, TOPS, type Outfit } from '../../src/domain/outfit';
import { readClip, Skin } from '../../src/player';
import { Asset } from '../../src/player/asset';
import { Wardrobe } from '../../src/player/wardrobe';
import { BufferGeometry, InstancedMesh, Mesh } from 'three';

const M = join(__dirname, '..', '..', 'public', 'models');
const buffer = (f: string): ArrayBuffer => new Uint8Array(readFileSync(f)).buffer as ArrayBuffer;
const FULL: Outfit = { ...PLAIN, top: 'long', bottom: 'joggers', shoes: 'high', hat: 'cap', extras: [...EXTRAS] };

describe('tenue du mannequin', () => {
  it('réglage absent ou abîmé : la tenue d’origine, choix par choix', () => {
    for (const x of [null, undefined, 3, 'x', [], {}]) expect(readOutfit(x)).toEqual(PLAIN);
    expect(readOutfit({ head: 'zebra', skin: 'plaid', top: 'tee', topColor: '<b>', extras: ['belt', 'jetpack', 'belt'] })).toEqual({ ...PLAIN, head: 'zebra', top: 'tee', extras: ['belt'] });
    expect(readOutfit(JSON.parse(JSON.stringify(FULL)))).toEqual(FULL);
  });
  it('accessoires : on ajoute, on enlève, l’ordre du toucher ne change rien', () => {
    const a = toggleExtra(toggleExtra(PLAIN, 'belt'), 'glasses');
    expect(outfitKey(a)).toBe(outfitKey(toggleExtra(toggleExtra(PLAIN, 'glasses'), 'belt')));
    expect(isPlain(toggleExtra(toggleExtra(a, 'belt'), 'glasses'))).toBe(true);
  });
  it('la couleur d’un habit absent ne compte pas ; celle d’un habit porté, si', () => {
    expect(isPlain({ ...PLAIN, topColor: 'pink' })).toBe(true);
    expect(outfitKey({ ...PLAIN, top: 'tee', topColor: 'pink' })).not.toBe(outfitKey({ ...PLAIN, top: 'tee', topColor: 'blue' }));
    expect(outfitKey(FULL)).toMatch(/^[\w.-]+$/); // sert de nom de fichier dans le cache
  });
  it('au hasard : toujours une tenue valable, même aux bornes', () => {
    for (const r of [0, 0.34, 0.5, 0.9999999, 1]) {
      const o = randomOutfit(() => r);
      expect(readOutfit(o)).toEqual(o);
      expect(isPlain(o)).toBe(false);
    }
    expect([HEADS.length, SKINS.length, TOPS.length, HATS.length].every((n) => n > 2)).toBe(true);
  });
});

// le logo se dessine sur un canvas : ici, une feuille qui ne garde rien
const pen: unknown = new Proxy({}, { get: () => () => pen, set: () => true });
vi.stubGlobal('document', { createElement: () => ({ width: 0, height: 0, getContext: () => pen }) });

describe('habits sur le corps', () => {
  const worn = (group: { traverse(f: (o: unknown) => void): void }) => {
    const all: BufferGeometry[] = [];
    group.traverse((o) => { if (o instanceof Mesh) all.push(o.geometry as BufferGeometry); });
    return all;
  };
  it.each(['body', 'barbell-squat', 'barbell-bench-press', 'pull-ups', 'barbell-deadlift', 'crunches'])('%s : tout suit le corps, sans point perdu', (name) => {
    const clip = readClip(buffer(join(M, `clips/${name}-male.bin`)));
    const rig = new Asset(JSON.parse(readFileSync(join(M, `rigs/${clip.header.rig}.json`), 'utf8')), buffer(join(M, `rigs/${clip.header.rig}.bin`)));
    const skin = new Skin(clip, rig as ConstructorParameters<typeof Skin>[1]);
    skin.pose(0);
    const w = new Wardrobe(skin, FULL, {});
    for (let i = 0; i < 4; i++) {
      skin.pose(Math.floor((i * skin.frames) / 4));
      w.sew(skin);
      const [lo, hi] = [[9, 9, 9], [-9, -9, -9]];
      for (let v = 0; v < skin.points.length; v++) {
        lo[v % 3] = Math.min(lo[v % 3]!, skin.points[v]!);
        hi[v % 3] = Math.max(hi[v % 3]!, skin.points[v]!);
      }
      const cloth = w.group.children.filter((c): c is Mesh => c instanceof Mesh);
      expect(cloth.length).toBeGreaterThanOrEqual(5);
      for (const mesh of cloth) {
        // la chaîne : une maille répétée, c'est la place de chacune qui compte
        const p = mesh instanceof InstancedMesh ? Float32Array.from({ length: mesh.count * 3 }, (_, k) => mesh.instanceMatrix.array[16 * Math.floor(k / 3) + 12 + (k % 3)]!) : mesh.geometry.getAttribute('position').array;
        expect(p.length).toBeGreaterThan(50);
        for (let v = 0; v < p.length; v++) {
          if (!(p[v]! > lo[v % 3]! - 0.06 && p[v]! < hi[v % 3]! + 0.06)) throw new Error(`${name} pose ${i} : point ${v} à ${p[v]} hors du corps`);
        }
      }
    }
  });
  it('tenue d’origine : seulement la tête, rien n’est caché', () => {
    const clip = readClip(buffer(join(M, 'clips/body-male.bin')));
    const rig = new Asset(JSON.parse(readFileSync(join(M, `rigs/${clip.header.rig}.json`), 'utf8')), buffer(join(M, `rigs/${clip.header.rig}.bin`)));
    const skin = new Skin(clip, rig as ConstructorParameters<typeof Skin>[1]);
    skin.pose(0);
    const w = new Wardrobe(skin, PLAIN, {});
    expect(worn(w.group)).toHaveLength(0);
    expect(w.cover.every((x) => x < 0)).toBe(true);
  });
});
