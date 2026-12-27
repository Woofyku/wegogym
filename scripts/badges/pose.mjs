/**
 * La pose d'un badge : le mannequin de l'appli à une image d'un mouvement, avec ses muscles, écrit en JSON pour badge.py.
 *   node --experimental-transform-types pose.mjs <sortie> <mouvement> <image | min | max>
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { registerHooks } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

// les fichiers de l'appli s'importent sans leur extension
registerHooks({ resolve(name, context, next) { try { return next(name, context); } catch (e) { if (name.startsWith('.')) return next(`${name}.ts`, context); throw e; } } });
const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const { readClip, Asset } = await import(join(root, 'src/player/asset.ts'));
const { Skin } = await import(join(root, 'src/player/skin.ts'));

const [out, move, at] = process.argv.slice(2);
const read = (name) => { const b = readFileSync(join(root, 'public/models', name)); return b.buffer.slice(b.byteOffset, b.byteOffset + b.length); };
const clip = readClip(read(`clips/${move}-male.bin`));
const rig = clip.header.rig;
const skin = new Skin(clip, new Asset(JSON.parse(new TextDecoder().decode(read(`rigs/${rig}.json`))), read(`rigs/${rig}.bin`)));
const depth = [...skin.depth];
skin.pose(at === 'max' ? depth.indexOf(Math.max(...depth)) : at === 'min' ? depth.indexOf(Math.min(...depth)) : Number(at));
const short = (list, digits) => [...list].map((v) => +v.toFixed(digits));
writeFileSync(out, JSON.stringify({
  points: short(skin.points, 5),
  rest: short(skin.rest, 4), // au repos, pour savoir quelle partie du corps est chaque point
  limb: short(skin.limb, 3), // part du bras
  tri: [...skin.triangles],
  group: clip.header.counts.flatMap((n, g) => Array(n / 3).fill(g)), // le muscle de chaque triangle, 0 = aucun
  grips: ['gripL', 'gripR'].map((n) => { const m = skin.bone(n); return [m[3], m[7], m[11]]; }),
}));
