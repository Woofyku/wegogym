/**
 * Garde-robe du mannequin (modèles maison). Un habit est une seconde peau taillée dans celle du corps :
 * lissée, écartée de quelques millimètres, elle suit donc tous les mouvements. Le bord est coupé au pixel près
 * par une distance à l'ourlet, mesurée une fois pour toutes sur le corps au repos.
 */
import {
  BoxGeometry, BufferAttribute, BufferGeometry, CanvasTexture, Color, ConeGeometry, CylinderGeometry, DoubleSide, ExtrudeGeometry, Group, InstancedMesh, Matrix4, Mesh,
  MeshStandardMaterial, Path, Shape, SphereGeometry, Vector2, Vector3, type IUniform, type Material, type Texture,
} from 'three';
import { FABRIC_COLOR as FABRIC, SKIN_COLOR, type Outfit } from '../domain/outfit';
import { beheaded, wear } from './horse';
import type { Skin } from './skin';

const FINISH: Partial<Record<Outfit['skin'], { roughness: number; metalness: number }>> = { gold: { roughness: 0.3, metalness: 0.35 }, dark: { roughness: 0.5, metalness: 0 } };
export const tone = (skin: Outfit['skin']): { color: number; roughness: number; metalness: number } => ({ roughness: 0.6, metalness: 0, ...FINISH[skin], color: SKIN_COLOR[skin] });

const HEIGHT = 1.82;
const SHOULDER = [0.106 * HEIGHT, 0.782 * HEIGHT, -0.029 * HEIGHT] as const;
const ELBOW = [0.162 * HEIGHT, 0.641 * HEIGHT, -0.032 * HEIGHT] as const;
const HAND = [0.212 * HEIGHT, 0.52 * HEIGHT, -0.004 * HEIGHT] as const;

/** Un point du corps au repos. `along` : distance le long du bras depuis l'épaule ; `arm` : fait partie du bras. */
interface Spot { x: number; y: number; z: number; arm: boolean; along: number }
interface Piece {
  /** Le modèle d'habit, sans sa couleur : deux pièces du même nom ont la même coupe. */
  name: string;
  /** Distance à l'ourlet en mètres : positive dans l'habit. */
  hem: (p: Spot) => number;
  /** Écart à la peau, en mètres. */
  gap: (p: Spot) => number;
  smooth: number;
  color: number;
  /** Le W imprimé sur la poitrine. */
  mark?: boolean;
  /** Part de la couleur des muscles qui se voit à travers. */
  through: number;
}

const FAR = 1;
/** Encolure : plus basse devant que derrière. */
const collar = (p: Spot, front: number, back: number, slope = 0.9): number => back + (front - back) * Math.min(1, Math.max(0, (p.z + 0.07) / 0.08)) - p.y + slope * Math.max(0, Math.abs(p.x) - 0.06);

function pieces(o: Outfit): Piece[] {
  const out: Piece[] = [];
  const has = (e: Outfit['extras'][number]): boolean => o.extras.includes(e);
  if (o.shoes !== 'none') {
    if (o.shoes === 'high') out.push({ name: 'socks', hem: (p) => (p.arm ? -FAR : Math.min(0.24 - p.y, p.y - 0.09)), gap: () => 0.004, smooth: 6, color: FABRIC.white, through: 0.6 });
  }
  if (has('knees')) out.push({ name: 'knees', hem: (p) => (p.arm ? -FAR : Math.min(p.y - 0.4, 0.57 - p.y)), gap: () => 0.011, smooth: 10, color: FABRIC.black, through: 0.5 });
  if (o.bottom !== 'none') {
    const down = o.bottom === 'shorts' ? 0.62 : 0.13;
    out.push({
      name: o.bottom,
      hem: (p) => (p.arm ? -FAR : Math.min(p.y - down, 1.018 - p.y)),
      gap: (p) => (o.bottom === 'shorts' ? 0.008 + 0.02 * Math.min(1, Math.max(0, (0.95 - p.y) / 0.3)) : 0.009 + 0.004 * Math.min(1, Math.max(0, (0.95 - p.y) / 0.5))),
      smooth: 26, color: FABRIC[o.bottomColor], through: 0.85,
    });
  }
  if (o.top !== 'none') {
    const sleeve = o.top === 'tee' ? 0.17 : o.top === 'long' ? 0.475 : 0;
    const tank = o.top === 'tank';
    const down = tank ? 0.985 : 0.955;
    out.push({
      name: o.top,
      hem: (p) => {
        if (p.arm && (!tank || p.along > 0.1 || Math.abs(p.x) > 0.225)) return tank ? -FAR : sleeve - p.along;
        const body = Math.min(p.y - down, tank ? collar(p, 1.43, 1.5, 1.7) : collar(p, 1.5, 1.555));
        // débardeur : l'emmanchure est une ellipse autour de l'épaule
        return tank ? Math.min(body, (Math.hypot((Math.abs(p.x) - 0.225) / 0.09, (p.y - 1.4) / 0.175) - 1) * 0.09) : body;
      },
      gap: (p) => (p.arm ? 0.007 + (o.top === 'tee' ? 0.05 * Math.max(0, p.along - 0.05) : 0) : 0.009 + 0.012 * Math.min(1, Math.max(0, (1.25 - p.y) / 0.25))),
      smooth: 26, color: FABRIC[o.topColor], mark: true, through: 0.85,
    });
  }
  if (has('gloves')) out.push({ name: 'gloves', hem: (p) => (p.arm ? p.along - 0.475 : -FAR), gap: () => 0.0025, smooth: 1, color: FABRIC.black, through: 0 });
  if (has('wrists')) out.push({ name: 'wrists', hem: (p) => (p.arm ? Math.min(p.along - 0.415, 0.485 - p.along) : -FAR), gap: () => 0.012, smooth: 5, color: FABRIC.red, through: 0 });
  return out;
}

const UPPER = [ELBOW[0] - SHOULDER[0], ELBOW[1] - SHOULDER[1], ELBOW[2] - SHOULDER[2]] as const;
const FORE = [HAND[0] - ELBOW[0], HAND[1] - ELBOW[1], HAND[2] - ELBOW[2]] as const;
const [UL, FL] = [Math.hypot(...UPPER), Math.hypot(...FORE)];

function spot(x: number, y: number, z: number, arm: boolean): Spot {
  const ax = Math.abs(x);
  const upper = ((ax - SHOULDER[0]) * UPPER[0] + (y - SHOULDER[1]) * UPPER[1] + (z - SHOULDER[2]) * UPPER[2]) / UL;
  const fore = ((ax - ELBOW[0]) * FORE[0] + (y - ELBOW[1]) * FORE[1] + (z - ELBOW[2]) * FORE[2]) / FL;
  return { x, y, z, arm, along: upper < UL ? upper : UL + Math.max(0, fore) };
}

/** Le corps au repos, où commencent les articulations de chaque sommet, et les habits déjà coupés dessus. */
interface Rest { at: Spot[]; first: Uint32Array; cuts: Map<string, Cut> }
/** Un par squelette : la coupe d'un habit prend un moment, on ne la refait ni à chaque exo ni à chaque vignette. */
const RESTS = new Map<string, Rest>();
function atRest(skin: Skin): Rest {
  const known = RESTS.get(skin.clip.header.rig);
  if (known) return known;
  const { rest, limb, spans } = skin;
  const at = Array.from({ length: limb.length }, (_, i) => spot(rest[3 * i]!, rest[3 * i + 1]!, rest[3 * i + 2]!, limb[i]! > 0.5));
  const first = new Uint32Array(spans.length);
  for (let i = 1; i < spans.length; i++) first[i] = first[i - 1]! + spans[i - 1]!;
  const made: Rest = { at, first, cuts: new Map() };
  RESTS.set(skin.clip.header.rig, made);
  return made;
}

/** Normales (non réduites) d'une surface de triangles. */
function facing(p: ArrayLike<number>, index: ArrayLike<number>, out: Float32Array): void {
  out.fill(0);
  for (let i = 0; i < index.length; i += 3) {
    const [i0, i1, i2] = [3 * index[i]!, 3 * index[i + 1]!, 3 * index[i + 2]!];
    const ux = p[i1]! - p[i0]!, uy = p[i1 + 1]! - p[i0 + 1]!, uz = p[i1 + 2]! - p[i0 + 2]!;
    const vx = p[i2]! - p[i0]!, vy = p[i2 + 1]! - p[i0 + 1]!, vz = p[i2 + 2]! - p[i0 + 2]!;
    const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx;
    out[i0]! += x; out[i0 + 1]! += y; out[i0 + 2]! += z;
    out[i1]! += x; out[i1 + 1]! += y; out[i1 + 2]! += z;
    out[i2]! += x; out[i2 + 1]! += y; out[i2 + 2]! += z;
  }
}

/** Le W de l'appli, imprimé sur la poitrine. */
function print(): Texture {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d');
  if (g) {
    g.lineWidth = 24;
    g.lineJoin = g.lineCap = 'round';
    g.strokeStyle = '#fff';
    g.fillStyle = '#fff';
    g.beginPath();
    for (const [x, y] of [[26, 92], [70, 92], [99, 186], [128, 116], [157, 186], [186, 92], [230, 92]] as const) g.lineTo(x, y);
    g.stroke();
    for (const x of [36, 197]) g.fillRect(x, 46, 23, 92);
  }
  const t = new CanvasTexture(c);
  t.flipY = false;
  t.anisotropy = 4;
  return t;
}

/** Le corps a quelques petits trous, invisibles sur la peau mais pas sur un tissu écarté : on les recoud. */
function darn(index: number[]): void {
  const next = new Map<string, readonly [number, number]>();
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
    const [a, b] = [index[i + k]!, index[i + ((k + 1) % 3)]!];
    if (!next.delete(`${b} ${a}`)) next.set(`${a} ${b}`, [a, b]);
  }
  const after = new Map([...next.values()]);
  for (const start of [...after.keys()]) {
    const loop = [start];
    for (let v = after.get(start); v !== undefined && v !== start && loop.length < 13; v = after.get(v)) loop.push(v);
    if (loop.length < 3 || loop.length > 12 || after.get(loop.at(-1)!) !== start) continue;
    for (const v of loop) after.delete(v);
    for (let i = 1; i < loop.length - 1; i++) index.push(loop[0]!, loop[i + 1]!, loop[i]!);
  }
}

/** Un habit coupé et lissé sur le corps au repos. */
interface Cut {
  /** Sommets du corps repris par l'habit. */
  from: Uint32Array;
  index: Uint32Array;
  rest: Float32Array<ArrayBuffer>;
  /** Du corps au tissu. */
  away: Float32Array;
  /** Distance à l'ourlet, sur le tissu puis sur la peau dessous. */
  hem: Float32Array<ArrayBuffer>;
  cover: Float32Array;
  /** Voisins de chaque sommet, bout à bout. */
  start: Uint32Array;
  near: Uint32Array;
}

function tailor(skin: Skin, at: readonly Spot[], piece: Piece): Cut {
  const { triangles, rest } = skin;
  const hem = Float32Array.from(at, piece.hem);
  const id = new Int32Array(at.length).fill(-1);
  const from: number[] = [];
  const index: number[] = [];
  for (let i = 0; i < triangles.length; i += 3) {
    const [a, b, c] = [triangles[i]!, triangles[i + 1]!, triangles[i + 2]!];
    // un peu plus large que l'habit : la coupe se fait au pixel près, dans une zone bien lissée
    if (Math.max(hem[a]!, hem[b]!, hem[c]!) <= -0.05 || Math.min(hem[a]!, hem[b]!, hem[c]!) <= -FAR) continue;
    for (const v of [a, b, c]) {
      if (id[v]! < 0) id[v] = from.push(v) - 1;
      index.push(id[v]!);
    }
  }
  darn(index);
  const count = from.length;
  const next: Set<number>[] = Array.from({ length: count }, () => new Set());
  for (let i = 0; i < index.length; i += 3) for (let k = 0; k < 3; k++) {
    const [a, b] = [index[i + k]!, index[i + ((k + 1) % 3)]!];
    next[a]!.add(b);
    next[b]!.add(a);
  }
  const near = next.map((s) => [...s]);
  const start = new Uint32Array(count + 1);
  near.forEach((all, i) => (start[i + 1] = start[i]! + all.length));
  let p = Float32Array.from(from.flatMap((v) => [rest[3 * v]!, rest[3 * v + 1]!, rest[3 * v + 2]!]));
  const relax = (times: number): void => {
    for (let n = 0; n < times; n++) {
      const q = new Float32Array(p.length);
      near.forEach((all, i) => {
        for (const j of all) for (let c = 0; c < 3; c++) q[3 * i + c]! += p[3 * j + c]! / all.length;
      });
      p = q;
    }
  };
  relax(piece.smooth);
  // le tissu lissé rentre dans les bosses : on le ressort, d'un élan partagé avec ses voisins pour rester souple
  const blur = (field: Float32Array<ArrayBuffer>, size: number, times: number): Float32Array<ArrayBuffer> => {
    let f = field;
    for (let n = 0; n < times; n++) {
      const q = f.slice();
      near.forEach((all, i) => {
        for (let c = 0; c < size; c++) {
          for (const j of all) q[size * i + c]! += f[size * j + c]!;
          q[size * i + c]! /= all.length + 1;
        }
      });
      f = q;
    }
    return f;
  };
  for (let round = 0; round < 4; round++) {
    let out = new Float32Array(p.length);
    facing(p, index, out);
    out = blur(out, 3, 4);
    const lack = Float32Array.from(from, (v, i) => {
      const l = Math.hypot(out[3 * i]!, out[3 * i + 1]!, out[3 * i + 2]!) || 1;
      let gap = piece.gap(at[v]!);
      for (let c = 0; c < 3; c++) {
        out[3 * i + c]! /= l;
        gap -= (p[3 * i + c]! - rest[3 * v + c]!) * out[3 * i + c]!;
      }
      // les plis profonds (nombril, aine) sont cachés : inutile de les suivre
      return Math.min(0.016, Math.max(0, gap));
    });
    blur(lack, 1, 3).forEach((x, i) => { for (let c = 0; c < 3; c++) p[3 * i + c]! += out[3 * i + c]! * x; });
    relax(round < 3 ? 3 : 1);
  }
  // dernier contrôle : aucun point de peau devant le tissu
  const face = new Float32Array(p.length);
  facing(p, index, face);
  from.forEach((v, i) => {
    const l = Math.hypot(face[3 * i]!, face[3 * i + 1]!, face[3 * i + 2]!) || 1;
    let lack = 0.003;
    for (let c = 0; c < 3; c++) lack -= ((p[3 * i + c]! - rest[3 * v + c]!) * face[3 * i + c]!) / l;
    if (lack > 0 && lack < 0.04) for (let c = 0; c < 3; c++) p[3 * i + c]! += (face[3 * i + c]! / l) * lack;
  });
  const away = Float32Array.from(p, (x, i) => x - rest[3 * from[Math.floor(i / 3)]! + (i % 3)]!);
  const edge = Float32Array.from(from, (v, i) => piece.hem(spot(p[3 * i]!, p[3 * i + 1]!, p[3 * i + 2]!, at[v]!.arm)));
  return { from: Uint32Array.from(from), index: Uint32Array.from(index), rest: p, away, hem: edge, cover: edge.map((x, i) => Math.min(x, hem[from[i]!]!)), start, near: Uint32Array.from(near.flat()) };
}

/** Une pièce de tissu : elle garde sa coupe et suit les articulations. */
class Shell {
  readonly mesh: Mesh;
  private readonly cut: Cut;
  private readonly paint: BufferAttribute;
  private readonly spare: Float32Array;

  constructor(skin: Skin, private readonly body: Rest, piece: Piece, uniforms: Record<string, IUniform>, cover: Float32Array) {
    this.cut = body.cuts.get(piece.name) ?? tailor(skin, body.at, piece);
    body.cuts.set(piece.name, this.cut);
    const { from, index, rest, hem } = this.cut;
    const count = from.length;
    from.forEach((v, i) => (cover[v] = Math.max(cover[v]!, this.cut.cover[i]!)));
    this.spare = new Float32Array(count * 3);
    const g = new BufferGeometry();
    g.setIndex(new BufferAttribute(index, 1));
    g.setAttribute('position', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Float32Array(count * 3), 3));
    g.setAttribute('hem', new BufferAttribute(hem, 1));
    g.setAttribute('rest', new BufferAttribute(rest, 3));
    this.paint = new BufferAttribute(new Float32Array(count), 1);
    g.setAttribute('paint', this.paint);
    this.mesh = new Mesh(g, cloth(piece, uniforms));
    this.mesh.frustumCulled = false;
  }

  private ease(p: Float32Array, q: Float32Array): void {
    const { start, near } = this.cut;
    for (let i = 0, k = 0; i < start.length - 1; i++) {
      const end = start[i + 1]!;
      const n = end - k + 1;
      let x = p[3 * i]!, y = p[3 * i + 1]!, z = p[3 * i + 2]!;
      for (; k < end; k++) {
        const j = 3 * near[k]!;
        x += p[j]!;
        y += p[j + 1]!;
        z += p[j + 2]!;
      }
      q[3 * i] = x / n;
      q[3 * i + 1] = y / n;
      q[3 * i + 2] = z / n;
    }
  }

  tint(weights: ArrayLike<number>): void {
    this.cut.from.forEach((v, i) => this.paint.setX(i, weights[v] ?? 0));
    this.paint.needsUpdate = true;
  }

  /** Chaque sommet garde son écart au corps, tourné comme ses articulations. */
  sew({ points, spans, bones, bind, real }: Skin): void {
    const { from, away, index } = this.cut;
    const { first } = this.body;
    const position = this.mesh.geometry.getAttribute('position');
    const normal = this.mesh.geometry.getAttribute('normal');
    const out = position.array as Float32Array;
    for (let i = 0; i < from.length; i++) {
      const v = from[i]!;
      let qx = 0, qy = 0, qz = 0, qw = 0;
      for (let c = first[v]!, end = c + spans[v]!; c < end; c++) {
        const b = 4 * bones[c]!;
        let w = bind[4 * c + 3]!;
        if (qx * real[b]! + qy * real[b + 1]! + qz * real[b + 2]! + qw * real[b + 3]! < 0) w = -w;
        qx += w * real[b]!;
        qy += w * real[b + 1]!;
        qz += w * real[b + 2]!;
        qw += w * real[b + 3]!;
      }
      const l = Math.hypot(qx, qy, qz, qw) || 1;
      qx /= l; qy /= l; qz /= l; qw /= l;
      const x = away[3 * i]!, y = away[3 * i + 1]!, z = away[3 * i + 2]!;
      const tx = 2 * (qy * z - qz * y), ty = 2 * (qz * x - qx * z), tz = 2 * (qx * y - qy * x);
      out[3 * i] = points[3 * v]! + x + qw * tx + qy * tz - qz * ty;
      out[3 * i + 1] = points[3 * v + 1]! + y + qw * ty + qz * tx - qx * tz;
      out[3 * i + 2] = points[3 * v + 2]! + z + qw * tz + qx * ty - qy * tx;
    }
    // le tissu se détend dans la pose : pas de faux plis
    this.ease(out, this.spare);
    this.ease(this.spare, out);
    facing(out, index, normal.array as Float32Array);
    position.needsUpdate = true;
    normal.needsUpdate = true;
  }
}

function cloth(piece: Piece, uniforms: Record<string, IUniform>): Material {
  const material = new MeshStandardMaterial({ color: piece.color, roughness: 0.88, side: DoubleSide });
  const light = new Color(piece.color).getHSL({ h: 0, s: 0, l: 0 }).l > 0.6;
  const map = piece.mark ? print() : null;
  const own: Record<string, IUniform> = {
    ...uniforms,
    through: { value: piece.through },
    ink: { value: new Color(light ? 0x17191e : 0xffffff) },
    place: { value: new Vector3(0.065, 1.45, 0.13) }, // bord gauche, haut et taille du W, en mètres
    stamp: { value: map },
    stamped: { value: map ? 1 : 0 },
  };
  if (map) material.addEventListener('dispose', () => map.dispose());
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, own);
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float paint, hem;\nattribute vec3 rest;\nvarying float vPaint, vHem;\nvarying vec3 vRest;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvPaint = paint; vHem = hem; vRest = rest;');
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vPaint, vHem;\nvarying vec3 vRest;\nuniform vec3 paint_tint, ink, place;\nuniform float paint_bias, paint_gain, paint_most, through, stamped;\nuniform sampler2D stamp;')
      .replace('#include <map_fragment>', `
        if (vHem < 0.0) discard;
        diffuseColor.rgb *= vHem > 0.012 && vHem < 0.015 ? 0.72 : 1.0; // couture
        float mark = smoothstep(0.0, 1.0, clamp(paint_bias + vPaint * paint_gain, 0.0, 1.0));
        diffuseColor.rgb = mix(diffuseColor.rgb, paint_tint, through * mark);
        vec2 st = vec2(vRest.x + place.x, place.y - vRest.y) / place.z;
        if (stamped > 0.5 && vRest.z > 0.0 && st.x > 0.0 && st.x < 1.0 && st.y > 0.0 && st.y < 1.0) diffuseColor.rgb = mix(diffuseColor.rgb, ink, texture2D(stamp, st).a);`);
  };
  // chaque habit a ses propres réglages : un programme commun, des valeurs à part
  material.customProgramCacheKey = () => 'cloth';
  return material;
}

/** Chaîne en or : des maillons posés sur la peau autour du cou. */
class Chain {
  readonly mesh: InstancedMesh;
  private readonly ring: number[];
  private readonly to = new Matrix4();
  constructor(at: readonly Spot[], private readonly lift: number) {
    const N = 46;
    this.ring = Array.from({ length: N }, (_, i) => {
      const a = (i / N) * Math.PI * 2;
      // une boucle inclinée : haute sur la nuque, basse sur la poitrine
      const [tx, tz] = [Math.sin(a) * 0.105, Math.cos(a) * 0.12 - 0.02];
      const ty = 1.5 - 0.1 * Math.max(0, Math.cos(a)) ** 1.6 + 0.045 * Math.max(0, -Math.cos(a));
      let [best, d] = [0, Infinity];
      at.forEach((p, v) => {
        if (p.arm) return;
        // le plus proche, du bon côté du corps
        const e = (p.x - tx) ** 2 + 2 * (p.y - ty) ** 2 + (Math.sign(p.z + 0.02) === Math.sign(tz + 0.02) || Math.abs(tz + 0.02) < 0.03 ? 0.15 : 4) * (p.z - tz) ** 2;
        if (e < d) [best, d] = [v, e];
      });
      return best;
    });
    this.mesh = new InstancedMesh(new SphereGeometry(0.0085, 10, 8), new MeshStandardMaterial({ color: 0xf2b92e, roughness: 0.25, metalness: 0.4 }), N);
    this.mesh.frustumCulled = false;
  }
  sew(points: Float32Array, normals: Float32Array): void {
    let p = this.ring.map((v) => new Vector3(points[3 * v]! + normals[3 * v]! * this.lift, points[3 * v + 1]! + normals[3 * v + 1]! * this.lift, points[3 * v + 2]! + normals[3 * v + 2]! * this.lift));
    for (let k = 0; k < 3; k++) p = p.map((q, i) => q.clone().multiplyScalar(2).add(p[(i + 1) % p.length]!).add(p.at(i - 1)!).multiplyScalar(0.25));
    p.forEach((q, i) => this.mesh.setMatrixAt(i, this.to.makeTranslation(q)));
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}

/** Basket gauche ou droite, moulée autour du pied au repos (talon → pointe). */
function sneaker(side: 1 | -1, o: Outfit): Group {
  const g = new Group();
  g.matrixAutoUpdate = false;
  const [ax, az] = [0.0982, 0.9952];
  const steps = 28;
  const lerp = (table: readonly (readonly [number, number])[], u: number): number => {
    const i = Math.max(1, table.findIndex(([at]) => at >= u));
    const [[a, va], [b, vb]] = [table[i - 1]!, table[i]!];
    const k = (u - a) / (b - a);
    return va + (vb - va) * k * k * (3 - 2 * k);
  };
  const high = o.shoes === 'high';
  const top = [[0, high ? 0.13 : 0.098], [0.3, high ? 0.135 : 0.1], [0.5, 0.088], [0.75, 0.062], [1, 0.045]] as const;
  const wide = [[0, 0.049], [0.3, 0.052], [0.62, 0.067], [0.85, 0.06], [1, 0.045]] as const;
  const shift = [[0, -0.011], [0.4, -0.006], [0.7, -0.005], [1, -0.022]] as const;
  /** Tranches en demi-ellipse ; les deux bouts se referment en rond. */
  const loft = (from: number, height: (u: number) => number, grow: number, power: number): BufferGeometry => {
    const around = 20;
    const at: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= steps; i++) {
      const u = 0.5 - Math.cos((i / steps) * Math.PI) / 2;
      const round = Math.min(1, Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - u / 0.14) ** 2)), Math.sqrt(Math.max(0, 1 - Math.max(0, 1 - (1 - u) / 0.2) ** 2)));
      const t = -0.222 - grow + u * (0.362 + 2 * grow);
      for (let k = 0; k <= around; k++) {
        const a = (k / around) * Math.PI;
        const [c, s] = [Math.cos(a), Math.sin(a)];
        const w = lerp(shift, u) + Math.sign(c) * Math.abs(c) ** power * (lerp(wide, u) + grow) * round;
        const y = from + s ** power * (height(u) - from) * Math.min(1, 0.35 + 0.65 * round);
        at.push(side * (0.1687 + ax * t + az * w), y, 0.066 + az * t - ax * w);
      }
      if (i) for (let k = 0; k < around; k++) {
        const [p, q] = [(i - 1) * (around + 1) + k, i * (around + 1) + k];
        index.push(...(side > 0 ? [p, q, p + 1, q, q + 1, p + 1] : [p, p + 1, q, q, p + 1, q + 1]));
      }
    }
    const geometry = new BufferGeometry();
    geometry.setAttribute('position', new BufferAttribute(Float32Array.from(at), 3));
    geometry.setIndex(index);
    geometry.computeVertexNormals();
    return geometry;
  };
  const pale = solid(o.shoesColor === 'white' ? 0xb9bfca : 0xf4f4f6);
  g.add(new Mesh(loft(0.012, (u) => lerp(top, u), 0, 0.8), solid(FABRIC[o.shoesColor], 0.6)));
  g.add(new Mesh(loft(-0.003, () => 0.027, 0.004, 0.35), pale));
  for (let i = 0; i < 4; i++) {
    const u = 0.5 + i * 0.065;
    const t = -0.222 + u * 0.362;
    const lace = new Mesh(new BoxGeometry(0.052, 0.007, 0.009), pale);
    lace.position.set(side * (0.1687 + ax * t + az * -0.005), lerp(top, u) + 0.001, 0.066 + az * t);
    lace.rotation.set(0.25, side * Math.atan2(ax, az), 0, 'YXZ');
    g.add(lace);
  }
  return g;
}

/** Ceinture de force : un anneau rigide autour de la taille, entre le bassin et le dos. */
const WAIST = new Vector3(0, 1.1, 0.022);
function belt(): Group {
  const g = new Group();
  g.matrixAutoUpdate = false;
  const oval = <T extends Path>(path: T, x: number, front: number, back: number): T => path.setFromPoints(Array.from({ length: 48 }, (_, i) => {
    const a = (i / 48) * 2 * Math.PI;
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return new Vector2(Math.sign(c) * Math.abs(c) ** 0.85 * x, Math.sign(s) * Math.abs(s) ** 0.85 * (s > 0 ? back : front));
  })) as T;
  const ring = (shape: Shape, depth: number, color: number): Mesh => new Mesh(new ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 1 }), solid(color, 0.55));
  const strap = oval(new Shape(), 0.178, 0.142, 0.13);
  strap.holes.push(oval(new Path(), 0.168, 0.132, 0.12));
  const leather = ring(strap, 0.09, 0x5a3a24);
  leather.rotation.x = -Math.PI / 2;
  leather.position.set(0, -0.045, 0);
  const frame = new Shape([[-0.034, -0.034], [0.034, -0.034], [0.034, 0.034], [-0.034, 0.034]].map(([x, y]) => new Vector2(x, y)));
  frame.holes.push(new Path([[-0.023, -0.023], [0.023, -0.023], [0.023, 0.023], [-0.023, 0.023]].map(([x, y]) => new Vector2(x, y))));
  const buckle = ring(frame, 0.01, 0xf2b92e);
  buckle.position.z = 0.14;
  g.add(leather, buckle);
  return g;
}

/** La ceinture suit la taille d'un bloc : milieu et axes sont relevés sur la peau. */
class Belt {
  readonly mesh = belt();
  private readonly ring: readonly (readonly number[])[];
  /** Du corps au repos au repère de la taille. */
  private readonly back: Matrix4;

  constructor(at: readonly Spot[], skin: Skin) {
    const pick = (keep: (p: Spot) => boolean): number[] => at.flatMap((p, v) => (!p.arm && keep(p) ? [v] : []));
    this.ring = [
      pick((p) => Math.abs(p.y - WAIST.y) < 0.03),
      pick((p) => Math.abs(p.y - WAIST.y - 0.05) < 0.02), pick((p) => Math.abs(p.y - WAIST.y + 0.05) < 0.02),
      pick((p) => Math.abs(p.y - WAIST.y) < 0.05 && p.x > 0.1), pick((p) => Math.abs(p.y - WAIST.y) < 0.05 && p.x < -0.1),
    ];
    this.back = this.frame(skin.rest).invert().multiply(new Matrix4().setPosition(WAIST));
  }

  private frame(points: ArrayLike<number>): Matrix4 {
    const [middle, top, bottom, right, left] = this.ring.map((all) => {
      const v = new Vector3();
      for (const i of all) v.add(new Vector3(points[3 * i]!, points[3 * i + 1]!, points[3 * i + 2]!));
      return v.divideScalar(all.length || 1);
    }) as [Vector3, Vector3, Vector3, Vector3, Vector3];
    const y = top.sub(bottom).normalize();
    const z = right.sub(left).cross(y).normalize();
    return new Matrix4().makeBasis(new Vector3().crossVectors(y, z), y, z).setPosition(middle);
  }

  sew(points: ArrayLike<number>): void {
    this.mesh.matrix.copy(this.frame(points)).multiply(this.back);
    this.mesh.matrixWorldNeedsUpdate = true;
  }
}

/* ---------------------------------------------------------------- sur la tête */

const solid = (color: number, roughness = 0.7, metalness = 0): MeshStandardMaterial => new MeshStandardMaterial({ color, roughness, metalness, side: DoubleSide });

/** Chapeau, lunettes, corne : dans le repère du masque de cheval (`human` : celui de la tête nue). */
export function headwear(o: Outfit): Group {
  const g = new Group();
  g.matrixAutoUpdate = false;
  const human = o.head === 'human';
  const sealion = o.head === 'sealion';
  const crowbar = o.head === 'crowbar';
  const chicken = o.head === 'chicken';
  const add = (geometry: BufferGeometry, material: Material, x: number, y: number, z: number, rx = 0, rz = 0, sx = 1, sy = 1, sz = 1): Mesh => {
    const m = new Mesh(geometry, material);
    m.position.set(x, y, z);
    m.rotation.set(rx, 0, rz);
    m.scale.set(sx, sy, sz);
    g.add(m);
    return m;
  };
  // tour de tête : centre, rayons, inclinaison
  const [cy, cz, rx, rz, tilt] = crowbar ? [1.978, 0.072, 0.095, 0.118, 0] : sealion ? [1.782, -0.008, 0.119, 0.143, -0.12] : chicken ? [1.79, -0.006, 0.104, 0.122, -0.1] : human ? [1.745, 0.004, 0.1, 0.121, -0.08] : [1.79, 0, 0.133, 0.166, -0.16];
  const fabric = solid(FABRIC[o.hatColor], 0.85);
  // le bandeau du pied-de-biche est noué sur le fût
  if (o.hat === 'headband' && crowbar) add(new CylinderGeometry(1, 1, 1, 48, 1, true), fabric, 0, 1.84, -0.023, 0, 0, 0.046, 0.034, 0.046);
  else if (o.hat === 'headband') add(new CylinderGeometry(1, 1, 1, 48, 1, true), fabric, 0, cy - 0.002, cz, tilt, 0, rx, 0.034, rz);
  if (o.hat === 'cap') {
    const dome = crowbar ? 0.07 : human ? 0.092 : sealion ? 0.1 : chicken ? 0.082 : 0.118;
    add(new SphereGeometry(1, 32, 16, 0, Math.PI * 2, 0, Math.PI / 2), fabric, 0, cy - 0.004, cz, tilt, 0, rx, dome, rz);
    const visor = new CylinderGeometry(1, 1, 1, 32, 1, false, -Math.PI / 2, Math.PI);
    add(visor, fabric, 0, cy - 0.004 - rz * 0.8 * Math.sin(tilt), cz + rz * 0.72, tilt + 0.12, 0, rx * 0.95, 0.007, human ? 0.105 : 0.12);
    add(new SphereGeometry(0.009, 12, 8), fabric, 0, cy - 0.004 + dome * Math.cos(tilt), cz + dome * Math.sin(tilt));
  }
  if (o.hat === 'crown') {
    const gold = solid(0xf2b92e, 0.28, 0.4);
    const n = 9;
    const r = crowbar ? 0.075 : human ? 0.082 : chicken ? 0.09 : 0.1;
    const band = new CylinderGeometry(1, 0.92, 1, 72, 1, true);
    // le haut de la bande est taillé en pointes
    const p = band.getAttribute('position');
    for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) p.setY(i, 0.1 + 0.9 * Math.abs((((Math.atan2(p.getX(i), p.getZ(i)) / Math.PI / 2 + 1) * n) % 1) * 2 - 1));
    band.computeVertexNormals();
    const y = crowbar ? 2.02 : human ? 1.81 : sealion ? 1.845 : chicken ? 1.85 : 1.86;
    add(band, gold, 0, y, cz, tilt * 0.5, 0, r, 0.075, r);
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      add(new SphereGeometry(0.009, 12, 8), solid(i % 2 ? 0x2f8fe8 : 0xcf2f3c, 0.25), Math.sin(a) * r * 0.99, y - 0.018, cz + Math.cos(a) * r * 0.99);
    }
  }
  if (o.extras.includes('glasses')) {
    const dark = solid(0x14161f, 0.18);
    // les yeux du cheval sont sur les côtés : verres écartés et tournés vers l'extérieur
    const [ex, ey, ez, turn, w, h] = crowbar ? [0.04, 1.715, 0.024, 0.1, 0.035, 0.026] : sealion ? [0.082, 1.742, 0.146, 0.55, 0.04, 0.032] : chicken ? [0.09, 1.752, 0.104, 0.8, 0.038, 0.032] : human ? [0.037, 1.715, 0.122, 0.22, 0.031, 0.023] : [0.112, 1.74, 0.146, 0.85, 0.047, 0.035];
    for (const s of [-1, 1]) {
      const lens = add(new CylinderGeometry(1, 1, 1, 32), dark, s * ex, ey, ez, 0, 0, w, 0.008, h);
      lens.rotation.set(Math.PI / 2, 0, -s * turn, 'YXZ');
      lens.rotation.set(Math.PI / 2, s * turn, 0, 'YXZ');
      const [side, long] = crowbar ? [0.043, 0.08] : human ? [0.099, 0.1] : sealion ? [0.116, 0.12] : chicken ? [0.112, 0.1] : [0.135, 0.12];
      const arm = add(new BoxGeometry(0.006, 0.009, long), dark, s * side, ey + 0.006, ez - (crowbar ? 0.04 : human ? 0.06 : 0.075));
      arm.rotation.y = s * (crowbar ? 0 : human ? -0.05 : 0.05);
    }
    const [bridge, front] = crowbar ? [0.02, 0.026] : human ? [0.03, 0.127] : sealion ? [0.1, 0.168] : chicken ? [0.124, 0.13] : [0.14, 0.178];
    add(new BoxGeometry(bridge, 0.009, 0.008), dark, 0, ey + 0.01, front);
  }
  if (o.head === 'unicorn') {
    const horn = new ConeGeometry(0.021, 0.2, 40, 60);
    const p = horn.getAttribute('position');
    // torsade
    for (let i = 0; i < p.count; i++) {
      const [x, y, z] = [p.getX(i), p.getY(i), p.getZ(i)];
      const k = 1 + 0.16 * Math.sin(Math.atan2(z, x) * 2 + y * 110);
      p.setX(i, x * k);
      p.setZ(i, z * k);
    }
    horn.computeVertexNormals();
    add(horn, solid(0xf2c65a, 0.3, 0.3), 0, 1.925, 0.17, 0.5);
  }
  return g;
}

/* ---------------------------------------------------------------- l'ensemble */

export class Wardrobe {
  readonly group = new Group();
  /** Par sommet du corps : profondeur sous un habit (la peau cachée n'est pas dessinée). */
  readonly cover: Float32Array;
  readonly head: Group;
  /** Une basket par pied, posée sur son articulation. */
  readonly shoes: readonly (readonly [string, Group])[];
  private readonly shells: Shell[];
  private readonly belt: Belt | null;
  private readonly chain: Chain | null;

  constructor(skin: Skin, outfit: Outfit, uniforms: Record<string, IUniform>) {
    this.cover = new Float32Array(skin.limb.length).fill(-FAR);
    const list = pieces(outfit);
    const chained = outfit.extras.includes('chain');
    const belted = outfit.extras.includes('belt');
    const neck = beheaded(outfit.head);
    const rest = neck !== null || list.length || chained || belted || outfit.shoes !== 'none' ? atRest(skin) : null;
    this.shells = rest ? list.map((p) => new Shell(skin, rest, p, uniforms, this.cover)) : [];
    this.shoes = outfit.shoes === 'none' ? [] : [['footL', sneaker(-1, outfit)], ['footR', sneaker(1, outfit)]];
    if (rest && neck !== null) rest.at.forEach((p, v) => { if (!p.arm) this.cover[v] = Math.max(this.cover[v]!, p.y - neck - (p.z > 0.02 ? 0 : 1.6 * Math.max(0, Math.min(0.12, Math.hypot(p.x, p.z + 0.035)) - 0.08))); }); // le cou s'en va, les épaules restent
    if (rest && this.shoes.length) rest.at.forEach((p, v) => { if (!p.arm && p.y < 0.075) this.cover[v] = FAR; });
    this.chain = rest && chained ? new Chain(rest.at, outfit.top === 'none' || outfit.top === 'tank' ? 0.012 : 0.02) : null;
    this.belt = rest && belted ? new Belt(rest.at, skin) : null;
    if (this.belt) this.group.add(this.belt.mesh);
    this.head = headwear(outfit);
    for (const s of this.shells) this.group.add(s.mesh);
    if (this.chain) this.group.add(this.chain.mesh);
    this.group.add(this.head, ...this.shoes.map(([, shoe]) => shoe));
  }

  sew(skin: Skin): void {
    for (const s of this.shells) s.sew(skin);
    for (const [name, shoe] of this.shoes) wear(shoe, skin.bone(name), false);
    this.belt?.sew(skin.points);
    this.chain?.sew(skin.points, skin.normals);
  }

  tint(weights: ArrayLike<number>): void {
    for (const s of this.shells) s.tint(weights);
  }
}

