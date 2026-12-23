#!/usr/bin/env node
/**
 * Copie dans public/models/ les seuls modèles 3D dont l'appli a besoin, à partir d'une copie de
 * https://github.com/cihataykas/talktofit-3d-exercises (licence MIT).
 *
 * Usage : node scripts/build-models.mjs <dossier du dépôt>
 *
 * Les clips sont allégés : on ne garde que le bon mouvement (les « erreurs » pèsent les deux tiers du fichier).
 * Écrit aussi src/ui/models.json : exo → clip et part de travail de chaque muscle.
 */
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = process.argv[2];
if (!src) {
  console.error('usage : node scripts/build-models.mjs <dossier talktofit-3d-exercises>');
  process.exit(1);
}
const SEX = 'male';
const out = join(root, 'public/models');
const map = JSON.parse(readFileSync(join(root, 'scripts/models-map.json'), 'utf8'));
const catalog = new Map(JSON.parse(readFileSync(join(src, 'data/catalog.json'), 'utf8')).map((e) => [e.id, e]));

rmSync(out, { recursive: true, force: true });
for (const d of ['clips', 'rigs', 'equipment', 'skins']) mkdirSync(join(out, d), { recursive: true });

function slim(file) {
  const bytes = readFileSync(file);
  if (bytes.toString('latin1', 0, 4) !== 'TTF1') throw new Error(`pas un clip TTF1 : ${file}`);
  const start = bytes.readUInt32LE(4);
  const h = JSON.parse(bytes.toString('utf8', 8, start));
  const good = h.paths.good;
  const layout = {};
  const parts = [];
  let at = 0;
  for (const key of ['depth', 'faces', good, `${good}Bar`, `${good}Parts`]) {
    const span = h.layout[key];
    if (!span) continue;
    const data = bytes.subarray(start + span[0], start + span[0] + span[1]);
    layout[key] = [at, span[1]];
    const padded = Buffer.alloc(Math.ceil(data.length / 16) * 16);
    data.copy(padded);
    parts.push(padded);
    at += padded.length;
  }
  const { guides: _g, timings: _t, offsets: _o, overheadSwitch: _s, ...keep } = h;
  const header = Buffer.from(JSON.stringify({ ...keep, paths: { good }, layout }), 'utf8');
  const payload = Math.ceil((8 + header.length) / 16) * 16;
  const head = Buffer.alloc(payload, 0x20);
  head.write('TTF1', 0, 'latin1');
  head.writeUInt32LE(payload, 4);
  header.copy(head, 8);
  return { header: h, bytes: Buffer.concat([head, ...parts]) };
}

const models = {};
const shared = new Set();
let total = 0;
for (const clip of [...new Set(Object.values(map))].sort()) {
  const { header, bytes } = slim(join(src, `data/clips/${clip}-${SEX}.bin`));
  writeFileSync(join(out, `clips/${clip}-${SEX}.bin`), bytes);
  total += bytes.length;
  shared.add(`rigs/${header.rig}`);
  for (const k of ['prop', 'stationary']) if (header[k]) shared.add(`equipment/${header[k]}`);
}
for (const f of shared) for (const ext of ['json', 'bin']) copyFileSync(join(src, 'data', `${f}.${ext}`), join(out, `${f}.${ext}`));
copyFileSync(join(src, `data/skins/${SEX}.jpg`), join(out, `skins/${SEX}.jpg`));
copyFileSync(join(src, 'LICENSE'), join(out, 'LICENSE.txt'));
for (const [slug, clip] of Object.entries(map)) models[slug] = { clip, shares: catalog.get(clip).muscles.map((m) => m.share) };
writeFileSync(join(root, 'src/ui/models.json'), `${JSON.stringify(models, null, 1)}\n`);
console.log(`${Object.keys(models).length} exos, ${new Set(Object.values(map)).size} clips (${(total / 1e6).toFixed(1)} Mo), ${shared.size} fichiers partagés`);
