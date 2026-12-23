/** Masque de cheval du mannequin (modèle maison, sculpté par scripts/build-horse.mjs). */
import { BufferAttribute, BufferGeometry, Color, DoubleSide, Matrix4, Mesh, MeshStandardMaterial, SRGBColorSpace, Vector3 } from 'three';
import type { Asset, Framing } from './asset';

export const HORSE = 'horse-mask';

/** Squelettes sans articulation de tête : elle suit la colonne, dont le repère est décalé. */
const SPINE = new Matrix4().makeTranslation(0, -1.092, -0.061);

export function horseMask(asset: Asset): Mesh {
  const geometry = new BufferGeometry();
  const at = Float32Array.from(asset.array('positions', Int16Array), (v, i) => v / 10000 + (i % 3 === 1 ? 1.7 : 0));
  geometry.setAttribute('position', new BufferAttribute(at, 3));
  geometry.setAttribute('normal', new BufferAttribute(asset.array('normals', Int8Array), 3, true));
  const shades = asset.array('shades', Uint8Array);
  const colors = new Float32Array(shades.length);
  const c = new Color();
  for (let i = 0; i < shades.length; i += 3) c.setRGB(shades[i]! / 255, shades[i + 1]! / 255, shades[i + 2]! / 255, SRGBColorSpace).toArray(colors, i);
  geometry.setAttribute('color', new BufferAttribute(colors, 3));
  geometry.setIndex(new BufferAttribute(asset.array('indices', Uint16Array), 1));
  const mesh = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: 0.62, side: DoubleSide }));
  mesh.matrixAutoUpdate = false;
  mesh.frustumCulled = false;
  return mesh;
}

/** Pose le masque sur la tête : `bone` est la matrice 3 × 4 de l'articulation. */
export function wear(mask: Mesh, bone: ArrayLike<number>, spine: boolean): void {
  const m = bone as ArrayLike<number> & Record<number, number>;
  mask.matrix.set(m[0]!, m[1]!, m[2]!, m[3]!, m[4]!, m[5]!, m[6]!, m[7]!, m[8]!, m[9]!, m[10]!, m[11]!, 0, 0, 0, 1);
  if (spine) mask.matrix.multiply(SPINE);
  mask.matrixWorldNeedsUpdate = true;
}

/** Bouts du masque : oreilles, naseaux, crinière. */
const TIPS = [[0.1, 1.965, 0], [-0.1, 1.965, 0], [0, 1.56, 0.41], [0, 1.64, 0.41], [0, 1.74, -0.22]] as const;

export const maskTips = (mask: Mesh): Vector3[] => TIPS.map((p) => new Vector3(...p).applyMatrix4(mask.matrix));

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
