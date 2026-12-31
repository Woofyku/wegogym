/** Les têtes du mannequin : cheval, otarie, pied-de-biche, poulet (modèles maison, sculptés par scripts/build-heads.mjs). */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, type Object3D, SRGBColorSpace, Vector3 } from 'three';
import type { Head } from '../domain/outfit';
import type { Asset, Framing } from './asset';

export const HORSE = 'horse-mask';
/** Le modèle de chaque tête ; les robes de cheval ont toutes le même. */
export const maskFile = (head: Head): string => (head === 'sealion' || head === 'crowbar' || head === 'chicken' ? `${head}-mask` : HORSE);

/** Hauteur au-dessus de laquelle la tête humaine n'est pas dessinée : ces têtes-là ne la cachent pas toute. */
export const beheaded = (head: Head): number | null => (head === 'crowbar' ? 1.53 : head === 'sealion' || head === 'chicken' ? 1.58 : null);

/** Poil mouillé de l'otarie, métal peint du pied-de-biche. */
const FINISH: Partial<Record<Head, readonly [roughness: number, metalness: number]>> = { sealion: [0.34, 0], crowbar: [0.3, 0.25] };

/** Squelettes sans articulation de tête : elle suit la colonne, dont le repère est décalé. */
const SPINE = new Matrix4().makeTranslation(0, -1.092, -0.061);

/** Robes : couleur du poil et de la crinière. Le museau, les yeux et les dents ne changent pas. */
const COATS: Partial<Record<Head, readonly [coat: number, mane: number]>> = {
  black: [0x34313a, 0x15141b],
  white: [0xe9e6e3, 0xb9b4b6],
  golden: [0xd9a34e, 0xf6ead0],
  zebra: [0xf1efec, 0x1c1a20],
  unicorn: [0xf5eef4, 0xf08cc4],
};
const BROWN = [0x9a, 0x64, 0x40] as const;
const DARK = [0x3b, 0x27, 0x23] as const;
const CREAM = [0xf3, 0xe6, 0xd6] as const;

function dye(colors: Float32Array, shades: Uint8Array, at: Float32Array, head: Head): void {
  const set = COATS[head];
  if (!set) return;
  const [coat, mane] = set.map((h) => new Color(h)) as [Color, Color];
  const plain = head === 'zebra' || head === 'unicorn' || head === 'white';
  const [c, own] = [new Color(), new Color()];
  const blaze = new Color((CREAM[0] << 16) | (CREAM[1] << 8) | CREAM[2]);
  for (let i = 0; i < shades.length; i += 3) {
    const [r, g, b] = [shades[i]!, shades[i + 1]!, shades[i + 2]!];
    const [x, y, z] = [at[i]!, at[i + 1]!, at[i + 2]!];
    own.fromArray(colors, i);
    c.copy(coat);
    if (head === 'zebra') {
      // rayures : couchées sur le chanfrein, debout sur le cou
      const wave = Math.sin((y * 0.8 - z * 0.75 + 0.02 * Math.sin(Math.abs(x) * 60)) * 150);
      c.lerp(mane, Math.min(1, Math.max(0, wave * 3 + 0.5)));
    }
    // la crinière est d'une seule teinte ; la liste blanche du chanfrein reste, sauf sur les robes rayées ou unies
    if (r === DARK[0] && g === DARK[1] && b === DARK[2]) own.copy(mane);
    else {
      // du poil brun au blanc du chanfrein, en passant par le dégradé qui les sépare
      const t = Math.min(1, Math.max(0, ((r - BROWN[0]) * 89 + (g - BROWN[1]) * 130 + (b - BROWN[2]) * 150) / (89 * 89 + 130 * 130 + 150 * 150)));
      const off = Math.hypot(r - BROWN[0] - 89 * t, g - BROWN[1] - 130 * t, b - BROWN[2] - 150 * t);
      if (!plain) c.lerp(blaze, t);
      // le bout du nez rose est dans les mêmes tons : on l'écarte par sa place
      const nose = Math.min(1, Math.max(0, (z + 0.35 * (1.6 - y) - 0.295) / 0.04));
      own.lerp(c, Math.min(1, Math.max(0, 1 - off / 45) * 2) * (1 - nose));
    }
    own.toArray(colors, i);
  }
}

/** `asset` : le modèle de `maskFile(head)` ; `head` : la tête, ou la robe du cheval ; `human` cache le masque. */
export function horseMask(asset: Asset, head: Head = 'horse', cap = false): Mesh {
  const geometry = new BufferGeometry();
  const at = Float32Array.from(asset.array('positions', Int16Array), (v, i) => v / 10000 + (i % 3 === 1 ? 1.7 : 0));
  geometry.setAttribute('normal', new BufferAttribute(asset.array('normals', Int8Array), 3, true));
  const shades = asset.array('shades', Uint8Array);
  // sous une casquette, le haut de la crinière se tasse
  if (cap && maskFile(head) === HORSE) for (let i = 0; i < shades.length; i += 3) if (shades[i] === DARK[0] && shades[i + 1] === DARK[1] && at[i + 1]! > 1.77) {
    const k = 1 - 0.3 * Math.min(1, (at[i + 1]! - 1.77) / 0.03);
    at[i + 1] = 1.705 + (at[i + 1]! - 1.705) * k;
    at[i + 2] = -0.01 + (at[i + 2]! + 0.01) * k;
  }
  geometry.setAttribute('position', new BufferAttribute(at, 3));
  const colors = new Float32Array(shades.length);
  const c = new Color();
  for (let i = 0; i < shades.length; i += 3) c.setRGB(shades[i]! / 255, shades[i + 1]! / 255, shades[i + 2]! / 255, SRGBColorSpace).toArray(colors, i);
  dye(colors, shades, at, head);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(asset.array('indices', Uint16Array), 1));
  const [roughness, metalness] = FINISH[head] ?? [0.62, 0];
  const mesh = new Mesh<BufferGeometry, MeshStandardMaterial>(geometry, new MeshStandardMaterial({ vertexColors: true, roughness, metalness, side: DoubleSide }));
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  mesh.visible = head !== 'human';
  return mesh;
}

/** Pose le masque sur la tête : `bone` est la matrice 3 × 4 de l'articulation. */
export function wear(mask: Object3D, bone: ArrayLike<number>, spine: boolean): void {
  const m = bone as ArrayLike<number> & Record<number, number>;
  mask.matrix.set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!, m[9]!, m[10]!, m[11]!, 0, 0, 0, 1);
  if (spine) mask.matrix.multiply(SPINE);
  mask.matrixWorldNeedsUpdate = true;
}

/** Bouts du masque : oreilles, naseaux, crinière. */
const TIPS = [[0.1, 1.965, 0], [-0.1, 1.965, 0], [0, 1.56, 0.41], [0, 1.64, 0.41], [0, 1.74, -0.22]] as const;

/** Corne de la licorne. */
const HORN = [0, 2.02, 0.225] as const;

/** Museau, moustaches et nuque de l'otarie ; haut du crochet et patte du pied-de-biche ; crête, bec, épi et collerette du poulet. */
const OTHER: Partial<Record<Head, readonly (readonly [number, number, number])[]>> = {
  sealion: [[0, 1.845, 0], [0.16, 1.66, 0.27], [-0.16, 1.66, 0.27], [0, 1.68, 0.32], [0, 1.6, -0.17]],
  chicken: [[0, 1.965, 0.01], [0, 1.69, 0.24], [0, 1.76, -0.19], [0.142, 1.52, -0.03], [-0.142, 1.52, -0.03]],
  crowbar: [[0, 2.015, 0.07], [0.075, 1.785, 0.2], [-0.075, 1.785, 0.2], [0, 1.9, -0.065]],
};

export const maskTips = (mask: Mesh, head: Head = 'horse'): Vector3[] => (OTHER[head] ?? (head === 'unicorn' ? [...TIPS, HORN] : TIPS)).map((p) => new Vector3(...p).applyMatrix4(mask.matrix));

/** Élargit un cadrage prévu pour une tête humaine, juste assez pour que le masque ne soit pas coupé. */
export function fitMask(view: Framing, tips: readonly Vector3[], margin = 0.03): Framing {
  const center = new Vector3(...view.center);
  const back = new Vector3(...view.from).normalize();
  const right = new Vector3(0, 1, 0).cross(back).normalize();
  const up = new Vector3().crossVectors(back, right);
  const span = (axis: Vector3, size: number): [number, number] => {
    const at = tips.map((t) => t.clone().sub(center).dot(axis));
    return [Math.min(-size / 2, ...at.map((a) => a - margin)), Math.max(size / 2, ...at.map((a) => a + margin))];
  };
  const [bottom, top] = span(up, view.height);
  const [left, edge] = span(right, view.width);
  center.addScaledVector(up, (top + bottom) / 2).addScaledVector(right, (left + edge) / 2);
  return { center: [center.x, center.y, center.z], from: view.from, height: top - bottom, width: edge - left };
}
