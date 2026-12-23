import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { Vector3 } from 'three';
import { readClip, Skin } from '../../src/player';
import { Asset } from '../../src/player/asset';
import { fitMask, HORSE, horseMask, maskTips, wear } from '../../src/player/horse';

const M = join(__dirname, '..', '..', 'public', 'models');
const buffer = (f: string): ArrayBuffer => new Uint8Array(readFileSync(f)).buffer as ArrayBuffer;
const asset = (path: string) => new Asset(JSON.parse(readFileSync(join(M, `${path}.json`), 'utf8')), buffer(join(M, `${path}.bin`)));
const mask = horseMask(asset(`equipment/${HORSE}`));

describe('masque de cheval', () => {
  it('modèle léger et bien formé', () => {
    expect(statSync(join(M, `equipment/${HORSE}.bin`)).size).toBeLessThan(500 * 1024);
    const n = mask.geometry.getAttribute('position').count;
    expect(n).toBeGreaterThan(5000);
    expect(Math.max(...mask.geometry.index!.array)).toBeLessThan(n);
    for (const k of ['normal', 'color']) expect(mask.geometry.getAttribute(k).count).toBe(n);
  });

  it.each(readdirSync(join(M, 'clips')))('%s : le masque couvre la tête pendant tout le mouvement, et tient dans le cadre', (file) => {
    const clip = readClip(buffer(join(M, 'clips', file)));
    const rig = asset(`rigs/${clip.header.rig}`);
    const skin = new Skin(clip, rig);
    // les doigts passent derrière la tête dans certains exos : ils n'en font pas partie
    const [spans, bones] = [rig.array('spans', Uint8Array), rig.array('bones', Uint8Array)];
    const joints = (rig.header as unknown as { joints: string[] }).joints;
    const hand = new Set<number>();
    for (let k = 0, c = 0; k < spans.length; c += spans[k]!, k++) if (/^(grip|fore)/.test(joints[bones[c]!]!)) hand.add(k);
    const inverse = mask.matrix.clone();
    const p = new Vector3();
    // sommets du crâne : repérés une fois, dans la première pose, autour du centre de la tête
    const skull: number[] = [];
    const tips: Vector3[] = [];
    for (let i = 0; i < 4; i++) {
      skin.pose(Math.floor((i * skin.frames) / 4));
      const bone = skin.headBone();
      wear(mask, bone.matrix, bone.spine);
      expect(mask.matrix.determinant()).toBeCloseTo(1, 1); // une rotation, jamais une déformation
      inverse.copy(mask.matrix).invert();
      const local = (k: number) => p.fromArray(skin.points, 3 * k).applyMatrix4(inverse);
      if (i === 0) for (let k = 0; k < skin.points.length / 3; k++) if (!hand.has(k) && local(k).y > 1.72 && p.y < 1.83 && Math.hypot(p.x, p.z) < 0.14) skull.push(k);
      expect(skull.length).toBeGreaterThan(200);
      for (const k of skull) {
        local(k);
        expect((p.x / 0.122) ** 2 + ((p.y - 1.705) / 0.148) ** 2 + (p.z / 0.148) ** 2, `sommet ${k}`).toBeLessThan(1.02);
      }
      tips.push(...maskTips(mask));
    }
    const view = fitMask(clip.header.camera, tips);
    const c = clip.header.camera;
    expect(view.height).toBeGreaterThanOrEqual(c.height);
    expect(view.height).toBeLessThan(c.height * 1.35);
    expect(fitMask(view, tips).height).toBeCloseTo(view.height, 6); // déjà bon : ne bouge plus
  });
});
