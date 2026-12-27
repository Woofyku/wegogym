import { cropBox, type Crop } from '../../domain/profile';

/** Réduit une photo du téléphone avant de l'enregistrer : ~900 px, quelques dizaines de Ko, sans lieu ni autre donnée cachée (l'image est redessinée). */
const MAX_SIDE = 900;
const QUALITY = 0.8;
const MAX_INPUT = 60 * 1024 * 1024;

/** Dimensions qui tiennent dans `max`, sans agrandir. */
export function fitSize(w: number, h: number, max: number = MAX_SIDE): [number, number] {
  const k = Math.min(1, max / Math.max(w, h));
  return [Math.max(1, Math.round(w * k)), Math.max(1, Math.round(h * k))];
}

const toBlob = (c: HTMLCanvasElement, type: string): Promise<Blob | null> => new Promise((done) => c.toBlob(done, type, QUALITY));

/** Safari ne sait pas écrire du WebP : il rend alors un PNG, bien trop lourd. */
async function encode(canvas: HTMLCanvasElement): Promise<Uint8Array> {
  let blob = await toBlob(canvas, 'image/webp');
  if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg');
  if (!blob) throw new Error('Could not encode');
  return new Uint8Array(await blob.arrayBuffer());
}

function draw(img: ImageBitmap, [w, h]: [number, number], from: { x: number; y: number; w: number; h: number }): HTMLCanvasElement {
  const canvas = document.createElement('canvas');
  [canvas.width, canvas.height] = [w, h];
  const c = canvas.getContext('2d');
  if (!c) throw new Error('No canvas');
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, from.x, from.y, from.w, from.h, 0, 0, w, h);
  return canvas;
}

/** Lève une erreur si le fichier n'est pas une image lisible par le téléphone. */
export async function shrinkPhoto(file: Blob): Promise<Uint8Array> {
  if (file.size > MAX_INPUT) throw new Error('Photo too large');
  const img = await createImageBitmap(file); // la rotation de l'appareil photo est appliquée
  try {
    return await encode(draw(img, fitSize(img.width, img.height), { x: 0, y: 0, w: img.width, h: img.height }));
  } finally {
    img.close();
  }
}

/** Côté de la photo de profil enregistrée. */
export const AVATAR_SIDE = 480;

/** Découpe le carré choisi dans une photo déjà réduite. */
export async function cropPhoto(bytes: Uint8Array, crop: Crop): Promise<Uint8Array> {
  const img = await createImageBitmap(new Blob([bytes.slice()]));
  try {
    const { x, y, side } = cropBox(img.width, img.height, crop);
    return await encode(draw(img, [AVATAR_SIDE, AVATAR_SIDE], { x, y, w: side, h: side }));
  } finally {
    img.close();
  }
}
