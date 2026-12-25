#!/usr/bin/env node
/**
 * Le corps debout, avec les 18 muscles de l'appli séparés → public/models/clips/body-male.bin (format TTF1).
 * Les triangles de chaque muscle viennent des clips de talktofit-3d-exercises : ils partagent tous la même peau.
 *
 * Usage : node scripts/build-body.mjs <dossier talktofit-3d-exercises>   (après scripts/build-models.mjs)
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) {
  console.error('usage : node scripts/build-body.mjs <dossier talktofit-3d-exercises>');
  process.exit(1);
}
const RIG = 'exercise-human-v2-grip-male';
const HEIGHT = 1.82;
/** Même ordre que ALL_MUSCLES (src/domain/stats.ts) : vérifié par tests/unit/models.test.ts. */
const MUSCLES = ['chest', 'lats', 'upper_back', 'traps', 'front_delts', 'side_delts', 'rear_delts', 'biceps', 'triceps', 'forearms', 'quads', 'hamstrings', 'glutes', 'adductors', 'abductors', 'calves', 'abs', 'lower_back'];

// ---- groupes de triangles des clips d'origine : « nom + nombre de triangles » → triangles ----
const catalog = new Map(JSON.parse(readFileSync(join(src, 'data/catalog.json'), 'utf8')).map((e) => [e.id, e]));
const groups = new Map();
for (const file of readdirSync(join(src, 'data/clips')).filter((f) => f.endsWith('-male.bin'))) {
  const entry = catalog.get(file.slice(0, -9));
  const b = readFileSync(join(src, 'data/clips', file));
  const start = b.readUInt32LE(4);
  const h = JSON.parse(b.toString('utf8', 8, start));
  if (!entry || entry.muscles.length !== h.counts.length - 1) continue;
  let at = start + h.layout.faces[0];
  entry.muscles.forEach((m, i) => {
    const n = h.counts[i + 1] / 3;
    const key = `${m.name} ${n}`;
    if (!groups.has(key)) groups.set(key, Array.from({ length: n }, (_, k) => b.readUInt16LE(at + 2 * k)));
    at += 2 * n;
  });
}
const group = (key) => {
  const g = groups.get(key);
  if (!g) throw new Error(`groupe introuvable : ${key}`);
  return g;
};

// ---- le squelette au repos, pour couper les deltoïdes en trois ----
const rig = JSON.parse(readFileSync(join(root, `public/models/rigs/${RIG}.json`), 'utf8'));
const bin = readFileSync(join(root, `public/models/rigs/${RIG}.bin`));
const view = (key, Type) => { const [o, n] = rig.layout[key]; return new Type(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + n)); };
const [weld, indices, spans, bind] = [view('weld', Uint16Array), view('indices', Uint16Array), view('spans', Uint8Array), view('bind', Float32Array)];
const rest = new Float32Array(spans.length * 3);
for (let i = 0, c = 0; i < spans.length; i++) for (let j = 0; j < spans[i]; j++, c++) for (let k = 0; k < 3; k++) rest[3 * i + k] += bind[4 * c + k];
const middle = (f) => [0, 1, 2].map((k) => (rest[3 * weld[indices[3 * f]] + k] + rest[3 * weld[indices[3 * f + 1]] + k] + rest[3 * weld[indices[3 * f + 2]] + k]) / 3);

// ---- qui possède chaque triangle : le dernier servi l'emporte ----
const owner = new Map();
const give = (muscle, faces) => faces.forEach((f) => owner.set(f, muscle));
give('quads', group('Quads 2513'));
give('hamstrings', group('Hamstrings 1728'));
give('adductors', group('Adductors 1507'));
give('abductors', group('Glutes 1397')); // le côté de la hanche : le grand groupe moins les fessiers
give('glutes', group('Glutes 485'));
give('calves', group('Calves 1659'));
give('abs', group('Core 2134'));
give('forearms', group('Forearms 2069'));
give('triceps', group('Triceps 1742'));
give('biceps', group('Biceps 642'));
give('upper_back', group('Traps 1146'));
give('upper_back', group('Back 857'));
give('lower_back', group('Lower back 775'));
give('lats', group('Back 1175'));
give('traps', group('Traps 628'));
for (const f of group('Shoulders 1769')) {
  // angle autour du bras, vu de dessus : 0 = devant, 90° = sur le côté, 180° = derrière
  const [x, , z] = middle(f);
  const a = (Math.atan2(Math.abs(x) - 0.175, z + 0.035) * 180) / Math.PI;
  give(a < 38 && a > -120 ? 'front_delts' : a > 118 || a <= -120 ? 'rear_delts' : 'side_delts', [f]);
}
give('chest', group('Chest 1335'));

// ---- un clip immobile : chaque articulation à sa place de repos ----
const unit = (v) => { const l = Math.hypot(...v); return v.map((x) => x / l); };
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
function place(name) {
  if (!name.startsWith('grip')) return [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  // mêmes axes que makeJoint (src/player/skin.ts)
  const s = name.endsWith('L') ? -1 : 1;
  const along = unit([s * 0.35, -1, 0.1]);
  const side = unit(cross(along, [0, 0, 1]));
  const third = cross(side, along);
  const at = [s * 0.212, 0.52, -0.004].map((v, k) => v * HEIGHT + 0.09 * along[k] + 0.015 * third[k]);
  return [0, 1, 2].flatMap((k) => [side[k], along[k], third[k], at[k]]);
}
const pose = rig.joints.flatMap(place);
const byMuscle = MUSCLES.map((m) => [...owner].filter(([, o]) => o === m).map(([f]) => f).sort((a, b) => a - b));
const sections = { depth: new Float32Array([0, 0]), faces: new Uint16Array(byMuscle.flat()), main: new Float32Array([...pose, ...pose]) };
const layout = {};
const parts = [];
let size = 0;
for (const [key, data] of Object.entries(sections)) {
  layout[key] = [size, data.byteLength];
  const padded = Buffer.alloc(Math.ceil(data.byteLength / 16) * 16);
  Buffer.from(data.buffer).copy(padded);
  parts.push(padded);
  size += padded.length;
}
const taken = byMuscle.flat().length;
const header = Buffer.from(JSON.stringify({
  rig: RIG, fps: 30, steps: [], paths: { good: 'main' }, muscles: MUSCLES,
  counts: [indices.length - 3 * taken, ...byMuscle.map((f) => 3 * f.length)],
  colors: [], shadows: [[0, 0, 0.45, 0.16]],
  camera: { center: [0, 0.97, 0], from: [0, 0.03, 1], width: 1.02, height: 2 },
  layout,
}));
const start = Math.ceil((8 + header.length) / 16) * 16;
const head = Buffer.alloc(start, 0x20);
head.write('TTF1', 0, 'latin1');
head.writeUInt32LE(start, 4);
header.copy(head, 8);
writeFileSync(join(root, 'public/models/clips/body-male.bin'), Buffer.concat([head, ...parts]));
console.log(`${MUSCLES.map((m, i) => `${m} ${byMuscle[i].length}`).join(' · ')} — ${((start + size) / 1024).toFixed(0)} Ko`);
