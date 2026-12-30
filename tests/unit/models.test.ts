import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { LIBRARY } from '../../src/domain/library';
import { ALL_MUSCLES } from '../../src/domain/stats';
import { readClip, Skin } from '../../src/player';
import { Asset } from '../../src/player/asset';
import models from '../../src/ui/models.json';
import STUDIO from '../../src/ui/studio.json';

const PUBLIC = join(__dirname, '..', '..', 'public');
const M = models as Record<string, { clip: string; shares: number[] }>;
const buffer = (f: string): ArrayBuffer => new Uint8Array(readFileSync(f)).buffer as ArrayBuffer;
const clips = [...new Set(Object.values(M).map((m) => m.clip))];

describe('modèles 3D embarqués', () => {
  it('chaque exo de la bibliothèque a son modèle, sauf ceux que la source ne propose pas', () => {
    const missing = LIBRARY.filter((e) => !M[e.id.replace(/^lib-/, '')]).map((e) => e.name);
    expect(missing).toEqual(['Incline dumbbell shrug']);
  });
  it('aucun modèle orphelin, chaque clip a sa vignette légère', () => {
    const lib = new Set(LIBRARY.map((e) => e.id.replace(/^lib-/, '')));
    for (const slug of Object.keys(M)) expect(lib.has(slug), slug).toBe(true);
    expect(readdirSync(join(PUBLIC, 'models/clips')).sort()).toEqual([...clips, 'body'].map((c) => `${c}-male.bin`).sort()); // « body » : le corps debout de l'accueil
    expect(readdirSync(join(PUBLIC, 'exercises')).sort()).toEqual([...clips.map((c) => `${c}.webp`), 'studio'].sort());
    expect(readdirSync(join(PUBLIC, 'exercises/studio')).sort()).toEqual(clips.map((c) => `${c}.webp`).sort());
    for (const c of clips) for (const dir of ['exercises', 'exercises/studio']) expect(statSync(join(PUBLIC, dir, `${c}.webp`)).size, `${dir} ${c}`).toBeLessThan(60 * 1024);
  });

  it('hip abduction : ce sont bien les abducteurs qui se colorent', () => {
    expect((STUDIO as unknown as Record<string, { muscles: [string, number][] }>)['machine-hip-abduction-v2']!.muscles[0]![0]).toBe('Abductors');
  });
  it('les machines de gym3d gardent leur licence', () => {
    expect(readFileSync(join(PUBLIC, 'models/gym3d-LICENSE.txt'), 'utf8')).toMatch(/MIT License[\s\S]*devteamdrew/);
  });
  it('chaque clip a son cadrage de zoom', () => {
    expect(Object.keys(STUDIO).sort()).toEqual(clips.slice().sort());
  });
  it('corps debout : une zone colorée par muscle, dans l’ordre de l’appli', () => {
    const clip = readClip(buffer(join(PUBLIC, 'models/clips/body-male.bin')));
    expect((clip.header as unknown as { muscles: string[] }).muscles).toEqual(ALL_MUSCLES);
    expect(statSync(join(PUBLIC, 'models/clips/body-male.bin')).size).toBeLessThan(60 * 1024);
  });
  it('la licence MIT accompagne les modèles', () => {
    expect(readFileSync(join(PUBLIC, 'models/LICENSE.txt'), 'utf8')).toMatch(/MIT License[\s\S]*Mustafa Cihat Aykaş/);
  });
  it.each(clips)('%s : le clip allégé se lit et prend la pose', (c) => {
    const clip = readClip(buffer(join(PUBLIC, `models/clips/${c}-male.bin`)));
    const h = clip.header;
    const rig = join(PUBLIC, 'models/rigs', h.rig);
    expect(createHash('sha256').update(readFileSync(`${rig}.bin`)).digest('hex')).toContain(h.rigHash);
    for (const k of [h.prop, h.stationary, ...(h.pieces ?? []).map(([name]) => name), ...(h.rigid ?? [])]) if (k) expect(existsSync(join(PUBLIC, 'models/equipment', `${k}.bin`)), k).toBe(true);
    const skin = new Skin(clip, new Asset(JSON.parse(readFileSync(`${rig}.json`, 'utf8')), buffer(`${rig}.bin`)));
    skin.pose(Math.floor(skin.frames / 2));
    expect(skin.points.every(Number.isFinite)).toBe(true);
    // les pièces de machine qui bougent : une position et une rotation d'une unité
    expect(skin.places).toHaveLength(7 * (h.rigid ?? []).length);
    for (let i = 0; i < skin.places.length; i += 7) expect(Math.hypot(...skin.places.slice(i + 3, i + 7))).toBeCloseTo(1, 1);
    // une part de travail par groupe de muscles du clip (le premier groupe est le reste du corps)
    const shares = Object.values(M).find((m) => m.clip === c)!.shares;
    expect(shares).toHaveLength(h.counts.length - 1);
  });
});
