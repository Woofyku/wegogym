#!/usr/bin/env node
/**
 * Sculpte les têtes du mannequin 3D → public/models/equipment/<tête>-mask.{json,bin} : le cheval, l'otarie, le pied-de-biche, le poulet.
 * Modèle fait maison : des volumes simples fondus entre eux (distances signées), puis une peau de triangles.
 * Repère : celui de la tête des squelettes « v2 » (mètres, y vers le haut, visage vers +z, crâne vers y = 1,70).
 *
 * Usage : node scripts/build-heads.mjs
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const out = join(dirname(fileURLToPath(import.meta.url)), '../public/models/equipment');

// ---- volumes ----
const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const mix = (a, b, t) => a + (b - a) * t;
const step = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Union, creux et intersection à bords fondus. */
const join2 = (a, b, k) => { const h = clamp(0.5 + (0.5 * (b - a)) / k, 0, 1); return mix(b, a, h) - k * h * (1 - h); };
const cut = (a, b, k) => -join2(-a, b, k);
const ball = (x, y, z, c, r) => {
  const [px, py, pz] = [(x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]];
  const k0 = Math.hypot(px, py, pz);
  const k1 = Math.hypot(px / r[0], py / r[1], pz / r[2]);
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
/** Cône à bouts ronds de a (rayon ra) à b (rayon rb), aplati en largeur par `flat`. */
const limb = (x, y, z, a, b, ra, rb, flat = 1) => {
  const [dx, dy, dz] = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const [px, py, pz] = [(x - a[0]) / flat, y - a[1], z - a[2]];
  const t = clamp((px * dx + py * dy + pz * dz) / (dx * dx + dy * dy + dz * dz), 0, 1);
  return (Math.hypot(px - dx * t, py - dy * t, pz - dz * t) - mix(ra, rb, t)) * Math.min(1, flat);
};

// ==== le cheval ====
const NOSE = [0, 1.585, 0.345];
const EYE = [0.092, 1.735, 0.115];

function coat(px, y, z) {
  const x = Math.abs(px);
  let d = ball(x, y, z, [0, 1.705, 0.0], [0.122, 0.148, 0.148]);
  // chanfrein, joues, bout du nez
  d = join2(d, limb(x, y, z, [0, 1.715, 0.07], [0, 1.632, 0.3], 0.098, 0.056, 0.86), 0.05);
  d = join2(d, ball(x, y, z, [0.045, 1.635, 0.075], [0.062, 0.085, 0.09]), 0.04);
  d = join2(d, ball(x, y, z, NOSE, [0.066, 0.058, 0.058]), 0.035);
  // mâchoire du bas, bouche ouverte
  d = join2(d, limb(x, y, z, [0, 1.6, 0.09], [0, 1.515, 0.262], 0.058, 0.034, 1), 0.03);
  d = cut(d, limb(x, y, z, [0, 1.572, 0.2], [0, 1.526, 0.36], 0.012, 0.027, 2.6), 0.012);
  // arcades au-dessus des yeux, naseaux
  d = join2(d, ball(x, y, z, [0.078, 1.768, 0.105], [0.036, 0.022, 0.045]), 0.025);
  d = join2(d, ball(x, y, z, [0.036, 1.6, 0.383], [0.026, 0.028, 0.024]), 0.015);
  d = cut(d, ball(x, y, z, [0.042, 1.602, 0.408], [0.013, 0.018, 0.016]), 0.008);
  // cou, avec l'ourlet du masque
  d = join2(d, limb(x, y, z, [0, 1.67, -0.03], [0, 1.545, -0.035], 0.112, 0.105), 0.04);
  d = join2(d, limb(x, y, z, [0, 1.535, -0.035], [0, 1.53, -0.035], 0.112, 0.114), 0.02);
  d = Math.max(d, 1.505 - y + 0.12 * Math.max(0, -z - 0.05));
  // oreilles dressées, creusées devant
  const tip = [0.092, 1.955, 0.0];
  const base = [0.062, 1.825, -0.005];
  let ear = limb(x, y, z, base, tip, 0.035, 0.006);
  ear = join2(ear, ball(x, y, z, [0.074, 1.868, 0], [0.033, 0.055, 0.026]), 0.015);
  ear = cut(ear, limb(x, y, z, [0.07, 1.85, 0.032], [0.088, 1.925, 0.02], 0.02, 0.006), 0.006);
  return join2(d, ear, 0.02);
}

/** Crinière : des mèches qui se chevauchent, du toupet à la nuque. */
const LOCKS = [];
for (let i = 0; i < 13; i++) {
  const a = mix(0.62, -1.75, i / 12);
  const [cy, cz] = [1.705, -0.01];
  const r = 0.15;
  const root = [i % 2 ? 0.012 : -0.012, cy + Math.cos(a) * r, cz + Math.sin(a) * r];
  if (a < -1.2) root[1] += (a + 1.2) * 0.1;
  const lean = i % 2 ? 0.03 : -0.026;
  const back = a > 0.2 ? 0.045 : -0.04;
  LOCKS.push([root, [root[0] + lean, root[1] + (a > 0.2 ? -0.012 : 0.022) - (a < -0.9 ? 0.05 : 0), root[2] + back], i]);
}
function mane(x, y, z) {
  let d = 1;
  for (const [a, b] of LOCKS) d = join2(d, limb(x, y, z, a, b, 0.034, 0.011, 0.95), 0.014);
  return d;
}

const eyes = (px, y, z) => ball(Math.abs(px), y, z, EYE, [0.034, 0.036, 0.034]);
function teeth(px, y, z) {
  const x = Math.abs(px);
  let d = 1;
  // une rangée en haut, une en bas, avec un sillon entre les dents
  for (const [cy, cz] of [[1.545, 0.357], [1.529, 0.283]]) {
    const q = [x - 0.0, y - cy, z - cz];
    const slot = Math.abs(((x + 0.009) % 0.018) - 0.009);
    const box = Math.hypot(Math.max(Math.abs(q[0]) - 0.034, 0), Math.max(Math.abs(q[1]) - 0.011, 0), Math.max(Math.abs(q[2] + q[0] * q[0] * 9) - 0.006, 0)) - 0.005;
    d = Math.min(d, box + 0.0035 * (1 - step(0, 0.0035, slot)));
  }
  return d;
}

// ---- couleurs ----
const rgb = (h) => [h >> 16, (h >> 8) & 255, h & 255];
const [BROWN, DARK, CREAM, PINK, HOLE, WHITE, BLACK, EAR, IVORY] = [0x9a6440, 0x3b2723, 0xf3e6d6, 0xc99a8c, 0x3a1f20, 0xffffff, 0x14101c, 0xd6a08f, 0xfff6e2].map(rgb);
const blend = (a, b, t) => a.map((v, i) => mix(v, b[i], t));
function coatColor(px, y, z) {
  const x = Math.abs(px);
  let c = BROWN;
  // liste blanche sur le chanfrein, bout du nez rosé
  c = blend(c, CREAM, step(0.032, 0.024, x + 0.12 * Math.max(0, 0.2 - z)) * step(0.1, 0.14, z) * step(1.6, 1.63, y));
  c = blend(c, PINK, step(0.3, 0.345, z + 0.35 * (1.6 - y)));
  c = blend(c, HOLE, step(0.02, 0.012, Math.hypot((x - 0.042) * 1.2, y - 1.602, z - 0.402)));
  c = blend(c, HOLE, step(0.006, -0.004, limb(x, y, z, [0, 1.572, 0.2], [0, 1.526, 0.36], 0.012, 0.027, 2.6) - 0.004) * step(0.37, 0.34, z));
  c = blend(c, EAR, step(0.008, 0, limb(x, y, z, [0.07, 1.85, 0.032], [0.088, 1.925, 0.02], 0.02, 0.006)) * step(1.82, 1.84, y));
  return blend(c, DARK, step(1.522, 1.512, y) * 0.5);
}
/** Regard un peu perdu : chaque pupille part de son côté. */
function eyeColor(x, y, z) {
  const s = Math.sign(x);
  const n = [(x * s - EYE[0]) / 0.034, (y - EYE[1]) / 0.036, (z - EYE[2]) / 0.034];
  const to = s > 0 ? [0.72, 0.3, 0.63] : [0.66, -0.28, 0.7];
  const l = Math.hypot(...n) * Math.hypot(...to);
  const cos = (n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) / l;
  return blend(WHITE, BLACK, step(0.8, 0.86, cos));
}

// ==== l'otarie ====
const SEAL_EYE = [0.082, 1.742, 0.108];
function fur(px, y, z) {
  const x = Math.abs(px);
  // crâne lisse, front qui descend droit vers le museau
  let d = ball(x, y, z, [0, 1.712, -0.005], [0.118, 0.128, 0.15]);
  d = join2(d, limb(x, y, z, [0, 1.708, 0.07], [0, 1.668, 0.255], 0.092, 0.05, 0.95), 0.05);
  // babines rondes, truffe, menton
  d = join2(d, ball(x, y, z, [0.031, 1.652, 0.268], [0.038, 0.032, 0.038]), 0.016);
  d = join2(d, ball(x, y, z, [0, 1.683, 0.301], [0.024, 0.017, 0.017]), 0.008);
  d = join2(d, limb(x, y, z, [0, 1.632, 0.1], [0, 1.616, 0.238], 0.058, 0.03), 0.022);
  // la bouche, fendue en un léger sourire
  d = cut(d, limb(x, y, z, [0, 1.63, 0.29], [0.062, 1.648, 0.17], 0.005, 0.004), 0.008);
  d = cut(d, ball(x, y, z, [0.011, 1.685, 0.318], [0.006, 0.004, 0.008]), 0.004);
  // orbites
  d = join2(d, ball(x, y, z, [0.078, 1.768, 0.1], [0.034, 0.016, 0.04]), 0.022);
  // le cou, épais, avec l'ourlet du masque
  d = join2(d, limb(x, y, z, [0, 1.67, -0.03], [0, 1.545, -0.035], 0.122, 0.12), 0.05);
  d = join2(d, limb(x, y, z, [0, 1.535, -0.035], [0, 1.53, -0.035], 0.122, 0.124), 0.02);
  d = Math.max(d, 1.505 - y + 0.12 * Math.max(0, -z - 0.05));
  // les petites oreilles pointues et tombantes : c'est à elles qu'on reconnaît une otarie
  return join2(d, limb(x, y, z, [0.112, 1.742, -0.03], [0.146, 1.696, -0.078], 0.015, 0.005), 0.01);
}
const [SEAL, BELLY, SEAL_DARK, TRUFFLE, WHISKER] = [0x6e5647, 0xb0937a, 0x33251f, 0x1b1517, 0xf6efe4].map(rgb);
function furColor(px, y, z) {
  const x = Math.abs(px);
  let c = blend(SEAL, BELLY, step(1.69, 1.6, y - 0.12 * z) * 0.85);
  c = blend(c, BELLY, step(0.05, 0.02, Math.hypot(x - 0.031, y - 1.652, z - 0.275)) * 0.9);
  // les points d'où partent les moustaches
  for (const [a] of WHISKERS) c = blend(c, SEAL_DARK, step(0.0065, 0.004, Math.hypot(x - a[0], y - a[1], z - a[2])));
  c = blend(c, SEAL_DARK, step(0.05, 0.036, Math.hypot(x - SEAL_EYE[0], y - SEAL_EYE[1], z - SEAL_EYE[2])) * 0.8);
  c = blend(c, SEAL_DARK, step(0.006, 0.001, limb(x, y, z, [0, 1.63, 0.29], [0.062, 1.648, 0.17], 0.005, 0.004)));
  c = blend(c, SEAL_DARK, step(0.012, 0.004, limb(x, y, z, [0.112, 1.742, -0.03], [0.146, 1.696, -0.078], 0.015, 0.005)) * step(0.116, 0.13, x) * 0.7);
  c = blend(c, TRUFFLE, step(0.007, 0.001, ball(x, y, z, [0, 1.683, 0.301], [0.024, 0.017, 0.017])));
  return blend(c, SEAL_DARK, step(1.522, 1.512, y) * 0.6);
}
const WHISKERS = [[0.05, 1.664, 0.288, 0.012], [0.058, 1.652, 0.282, -0.012], [0.052, 1.641, 0.287, -0.036], [0.063, 1.659, 0.268, 0.004]].map(([x, y, z, up]) => [[x, y, z], [x + 0.095, y + up, z - 0.012]]);
const whiskers = (px, y, z) => Math.min(...WHISKERS.map(([a, b]) => limb(Math.abs(px), y, z, a, b, 0.0032, 0.0022)));
const sealEyes = (px, y, z) => ball(Math.abs(px), y, z, SEAL_EYE, [0.03, 0.03, 0.028]);
/** Grand œil noir et mouillé, avec son éclat. */
const sealEye = (px, y, z) => blend(BLACK, WHITE, step(0.011, 0.007, Math.hypot(Math.abs(px) - SEAL_EYE[0] - 0.014, y - SEAL_EYE[1] - 0.013, z - SEAL_EYE[2] - 0.021)));

// ==== le pied-de-biche ====
/** La barre : droite depuis le cou, recourbée en col-de-cygne, puis la patte aplatie et fendue. */
const BEND = { y: 1.88, z: 0.071, r: 0.094, end: Math.PI * 0.9 };
const R = 0.036;
const onBend = (a) => [BEND.y + BEND.r * Math.sin(a), BEND.z - BEND.r * Math.cos(a)];
const CLAW = [onBend(BEND.end), onBend(BEND.end).map((v, i) => v + 0.13 * [Math.cos(BEND.end), Math.sin(BEND.end)][i])]; // dans le prolongement du crochet
/** Barre à six pans : la distance se mesure sur ses faces. */
const hexagon = (a, b, r) => { const [p, q] = [Math.abs(a), Math.abs(b)]; return Math.max(q, p * 0.866 + q * 0.5) - r; };
function bar(px, y, z) {
  const x = Math.abs(px);
  // le fût, dans son collier au ras du cou
  let d = Math.max(hexagon(x, z + BEND.r - BEND.z, R), 1.5 - y, y - BEND.y);
  // le crochet : l'angle va de 0, en haut du fût, à `end`
  const a = (Math.atan2(y - BEND.y, BEND.z - z) + Math.PI * 2.4) % (Math.PI * 2) - Math.PI * 0.4;
  d = Math.min(d, Math.max(hexagon(x, Math.hypot(y - BEND.y, z - BEND.z) - BEND.r, R), -a * BEND.r, (a - BEND.end) * BEND.r));
  // la patte s'élargit, s'amincit, et se fend en deux griffes
  const [[y0, z0], [y1, z1]] = CLAW;
  const l = Math.hypot(y1 - y0, z1 - z0);
  const [uy, uz] = [(y1 - y0) / l, (z1 - z0) / l];
  const t = (y - y0) * uy + (z - z0) * uz;
  const k = clamp(t / l, 0, 1);
  const h = (z - z0) * uy - (y - y0) * uz;
  // les arêtes de la barre s'effacent vers les griffes
  const claw = Math.max(hexagon(x, h, R + 0.2 * k), x - mix(R, 0.072, k), Math.abs(h) - mix(R * 0.9, 0.009, k), -t, t - l);
  const slit = mix(0.002, 0.03, clamp((t / l - 0.22) / 0.78, 0, 1)) - x;
  d = join2(d, Math.max(claw, t / l > 0.22 ? slit : -1), 0.006);
  // le collier d'acier qui ferme le cou
  return join2(d, Math.max(ball(x, y, z, [0, 1.505, -0.035], [0.1, 0.062, 0.088]), 1.47 - y), 0.012) - 0.003;
}
const [PAINT, STEEL, STEEL_DARK] = [0xc8242f, 0xc3c9d3, 0x596072].map(rgb);
function barColor(x, y, z) {
  const [[y0, z0], [y1, z1]] = CLAW;
  const l = Math.hypot(y1 - y0, z1 - z0);
  const t = ((y - y0) * (y1 - y0) + (z - z0) * (z1 - z0)) / l / l;
  // la peinture est partie au bout ; le collier est en acier
  let c = z > 0.1 ? blend(PAINT, STEEL, step(0.3, 0.36, t + 0.05 * Math.sin(x * 150))) : PAINT;
  c = blend(c, STEEL_DARK, step(1.576, 1.568, y));
  return c;
}

// ==== le poulet ====
const HEN_EYE = [0.079, 1.758, 0.083];
/** Le bec : deux moitiés entrouvertes, le haut crochu. */
const beakTop = (x, y, z) => join2(limb(x, y, z, [0, 1.722, 0.1], [0, 1.708, 0.205], 0.044, 0.021, 1), limb(x, y, z, [0, 1.71, 0.2], [0, 1.683, 0.235], 0.021, 0.006), 0.012);
const beakLow = (x, y, z) => limb(x, y, z, [0, 1.683, 0.09], [0, 1.668, 0.185], 0.032, 0.01, 1.05);
const beak = (px, y, z) => { const x = Math.abs(px); return cut(Math.min(beakTop(x, y, z), beakLow(x, y, z)), limb(x, y, z, [0, 1.697, 0.13], [0, 1.683, 0.24], 0.002, 0.008, 3), 0.004); };
/** Les plumes du cou : des rangées de pointes qui se recouvrent, plus longues vers le bas. */
const RUFF = [];
for (let row = 0; row < 4; row++) {
  const n = 15 + row * 2;
  for (let i = 0; i < n; i++) {
    const a = ((i + (row % 2) / 2) / n) * Math.PI * 2;
    const [y, r] = [1.655 - row * 0.034, 0.099 + row * 0.0075];
    RUFF.push([[Math.sin(a) * r, y, -0.028 + Math.cos(a) * r], [Math.sin(a) * (r + 0.021), y - 0.056, -0.028 + Math.cos(a) * (r + 0.021)]]);
  }
}
function plumage(px, y, z) {
  const x = Math.abs(px);
  // petite tête ronde, joues pleines
  let d = ball(x, y, z, [0, 1.735, -0.005], [0.106, 0.116, 0.126]);
  d = join2(d, ball(x, y, z, [0.045, 1.7, 0.045], [0.05, 0.05, 0.058]), 0.03);
  // le cou s'évase jusqu'à l'ourlet du masque
  d = join2(d, limb(x, y, z, [0, 1.68, -0.02], [0, 1.545, -0.032], 0.1, 0.116), 0.05);
  d = join2(d, limb(x, y, z, [0, 1.535, -0.035], [0, 1.53, -0.035], 0.116, 0.12), 0.02);
  for (const [a, b] of RUFF) if (Math.abs(y - a[1] + 0.028) < 0.075) d = join2(d, limb(px, y, z, a, b, 0.0165, 0.0035), 0.009);
  // trois plumes en épi sur la nuque
  for (const [dy, dz] of [[0.03, -0.062], [0, -0.07], [-0.035, -0.066]]) d = join2(d, limb(x, y, z, [0, 1.75 + dy, -0.115], [0, 1.745 + dy * 1.6, -0.115 + dz], 0.024, 0.004), 0.014);
  d = Math.max(d, 1.505 - y + 0.12 * Math.max(0, -z - 0.05));
  return cut(d, ball(x, y, z, HEN_EYE, [0.024, 0.027, 0.027]), 0.006);
}
/** La crête : cinq doigts charnus dans l'axe du crâne ; les barbillons pendent sous le bec. */
const COMB = [[0.098, 1.868, 0.02], [0.058, 1.912, 0.024], [0.008, 1.938, 0.027], [-0.046, 1.925, 0.025], [-0.098, 1.882, 0.021]];
function flesh(px, y, z) {
  const x = Math.abs(px);
  let d = 1;
  for (const [cz, cy, r] of COMB) d = join2(d, limb(x * 1.25, y, z, [0, 1.815, cz * 0.72], [0, cy, cz], 0.026, r * 0.72), 0.016);
  d = join2(d, limb(x, y, z, [0.017, 1.678, 0.108], [0.026, 1.602, 0.122], 0.014, 0.023), 0.01);
  // le tour de l'œil est nu
  return join2(d, Math.max(ball(x, y, z, [0.069, 1.752, 0.07], [0.037, 0.043, 0.041]), -ball(x, y, z, HEN_EYE, [0.022, 0.024, 0.024])), 0.004);
}
const [FEATHER, FEATHER_SHADE, FEATHER_TIP, BEAK, BEAK_DARK, FLESH, FLESH_DARK, IRIS] = [0xf7f1e4, 0xd8c9ae, 0xfffdf6, 0xf0a42c, 0xb06a16, 0xd5303a, 0x9c1d2a, 0xf28a1e].map(rgb);
function plumeColor(x, y, z) {
  // chaque plume est claire au bout, ombrée à sa racine
  let near = 1;
  let along = 0;
  for (const [a, b] of RUFF) {
    if (Math.abs(y - a[1] + 0.028) > 0.075) continue;
    const d = limb(x, y, z, a, b, 0.0165, 0.0035);
    if (d < near) [near, along] = [d, clamp((a[1] - y) / 0.056, 0, 1)];
  }
  const c = near < 0.006 ? blend(FEATHER_SHADE, FEATHER_TIP, step(0.05, 0.5, along)) : blend(FEATHER, FEATHER_SHADE, near < 1 ? step(0.03, 0.006, near) * 0.55 : 0);
  return blend(c, FEATHER_SHADE, step(1.522, 1.512, y));
}
const fleshColor = (x, y, z) => blend(FLESH, FLESH_DARK, y > 1.79 ? step(1.86, 1.81, y) * 0.55 : step(1.67, 1.69, y) * step(0.09, 0.1, z) * 0.3);
const beakColor = (px, y, z) => {
  const x = Math.abs(px);
  let c = blend(BEAK, BEAK_DARK, step(0.215, 0.236, z) * 0.55);
  c = blend(c, BEAK_DARK, step(0.008, 0.004, Math.hypot(x - 0.02, (y - 1.735) * 1.6, z - 0.142)));
  return blend(c, BEAK_DARK, step(0.004, 0, Math.abs(y - (1.697 - (z - 0.13) * 0.127)) - 0.003) * 0.8);
};
const henEyes = (px, y, z) => ball(Math.abs(px), y, z, HEN_EYE, [0.024, 0.026, 0.026]);
/** Œil rond, grand ouvert, iris orange : l'air constamment surpris. */
function henEye(px, y, z) {
  const n = [(Math.abs(px) - HEN_EYE[0]) / 0.024, (y - HEN_EYE[1]) / 0.026, (z - HEN_EYE[2]) / 0.026];
  const to = [0.66, 0.06, 0.75];
  const cos = (n[0] * to[0] + n[1] * to[1] + n[2] * to[2]) / Math.hypot(...n) / Math.hypot(...to);
  const glint = step(0.009, 0.005, Math.hypot(Math.abs(px) - HEN_EYE[0] - 0.012, y - HEN_EYE[1] - 0.012, z - HEN_EYE[2] - 0.019));
  return blend(blend(IRIS, BLACK, step(0.78, 0.86, cos)), WHITE, glint);
}

// ---- peau de triangles (surface nets) ----
let position = [];
let normal = [];
let colour = [];
let index = [];
function skin(f, color, [x0, y0, z0], [x1, y1, z1], h) {
  const [nx, ny, nz] = [x1 - x0, y1 - y0, z1 - z0].map((v) => Math.ceil(v / h) + 1);
  const at = (i, j, k) => i + nx * (j + ny * k);
  const v = new Float32Array(nx * ny * nz);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[at(i, j, k)] = f(x0 + i * h, y0 + j * h, z0 + k * h);
  const id = new Int32Array(v.length).fill(-1);
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0;
    const p = [0, 0, 0];
    for (const [a, b] of EDGES) {
      const [va, vb] = [v[at(i + a[0], j + a[1], k + a[2])], v[at(i + b[0], j + b[1], k + b[2])]];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      for (let c = 0; c < 3; c++) p[c] += mix(a[c], b[c], t);
      n++;
    }
    if (!n) continue;
    const q = [x0 + (i + p[0] / n) * h, y0 + (j + p[1] / n) * h, z0 + (k + p[2] / n) * h];
    const e = 0.002;
    const g = [f(q[0] + e, q[1], q[2]) - f(q[0] - e, q[1], q[2]), f(q[0], q[1] + e, q[2]) - f(q[0], q[1] - e, q[2]), f(q[0], q[1], q[2] + e) - f(q[0], q[1], q[2] - e)];
    const l = Math.hypot(...g) || 1;
    id[at(i, j, k)] = position.length / 3;
    position.push(...q);
    normal.push(...g.map((c) => c / l));
    colour.push(...color(...q));
  }
  const quad = (a, b, c, d, flip) => index.push(...(flip ? [a, c, b, a, d, c] : [a, b, c, a, c, d]));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const s = v[at(i, j, k)] < 0;
    if (s !== v[at(i + 1, j, k)] < 0) quad(id[at(i, j - 1, k - 1)], id[at(i, j, k - 1)], id[at(i, j, k)], id[at(i, j - 1, k)], !s);
    if (s !== v[at(i, j + 1, k)] < 0) quad(id[at(i - 1, j, k - 1)], id[at(i - 1, j, k)], id[at(i, j, k)], id[at(i, j, k - 1)], !s);
    if (s !== v[at(i, j, k + 1)] < 0) quad(id[at(i - 1, j - 1, k)], id[at(i, j - 1, k)], id[at(i, j, k)], id[at(i - 1, j, k)], !s);
  }
}
const EDGES = [];
for (let a = 0; a < 8; a++) for (const bit of [1, 2, 4]) if (!(a & bit)) EDGES.push([a, a | bit].map((c) => [c & 1, (c >> 1) & 1, c >> 2]));

/** Écrit une tête : ses volumes, chacun avec sa couleur, son cadre et son pas. */
function write(name, parts) {
  [position, normal, colour, index] = [[], [], [], []];
  for (const part of parts) skin(...part);
  const count = position.length / 3;
  if (count > 65535) throw new Error(`trop de sommets : ${count}`);
  const layout = {};
  const chunks = [];
  let size = 0;
  for (const [key, data] of [
    // positions en dixièmes de millimètre
    ['positions', Int16Array.from(position, (v, i) => Math.round((v - (i % 3 === 1 ? 1.7 : 0)) * 10000))],
    ['indices', Uint16Array.from(index)],
    ['normals', Int8Array.from(normal, (v) => Math.round(v * 127))],
    ['shades', Uint8Array.from(colour, Math.round)],
  ]) {
    layout[key] = [size, data.byteLength];
    const padded = Buffer.alloc(Math.ceil(data.byteLength / 4) * 4);
    Buffer.from(data.buffer).copy(padded);
    chunks.push(padded);
    size += padded.length;
  }
  writeFileSync(join(out, `${name}.bin`), Buffer.concat(chunks));
  writeFileSync(join(out, `${name}.json`), JSON.stringify({ layout, colors: [], counts: [index.length] }));
  console.log(`${name} : ${count} sommets, ${index.length / 3} triangles, ${(size / 1024).toFixed(0)} Ko`);
}

write('horse-mask', [
  [coat, coatColor, [-0.17, 1.49, -0.2], [0.17, 1.98, 0.43], 0.0078],
  [mane, () => DARK, [-0.09, 1.44, -0.28], [0.09, 1.93, 0.18], 0.0085],
  [eyes, eyeColor, [-0.135, 1.69, 0.07], [0.135, 1.78, 0.16], 0.005],
  [teeth, () => IVORY, [-0.05, 1.505, 0.25], [0.05, 1.575, 0.38], 0.004],
]);
write('sealion-mask', [
  [fur, furColor, [-0.17, 1.49, -0.19], [0.17, 1.86, 0.34], 0.0072],
  [sealEyes, sealEye, [-0.125, 1.7, 0.07], [0.125, 1.785, 0.15], 0.0045],
  [whiskers, () => WHISKER, [-0.17, 1.59, 0.24], [0.17, 1.7, 0.3], 0.003],
]);
write('crowbar-mask', [[bar, barColor, [-0.12, 1.45, -0.14], [0.12, 2.03, 0.24], 0.0048]]);
write('chicken-mask', [
  [plumage, plumeColor, [-0.16, 1.49, -0.21], [0.16, 1.87, 0.15], 0.0074],
  [flesh, fleshColor, [-0.13, 1.56, -0.15], [0.13, 1.98, 0.16], 0.0064],
  [beak, beakColor, [-0.06, 1.63, 0.05], [0.06, 1.78, 0.25], 0.0048],
  [henEyes, henEye, [-0.12, 1.72, 0.045], [0.12, 1.796, 0.122], 0.0042],
]);
