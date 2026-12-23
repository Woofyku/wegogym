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

/** Lève une erreur si le fichier n'est pas une image lisible par le téléphone. */
export async function shrinkPhoto(file: Blob): Promise<Uint8Array> {
  if (file.size > MAX_INPUT) throw new Error('Photo too large');
  const img = await createImageBitmap(file); // la rotation de l'appareil photo est appliquée
  try {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = fitSize(img.width, img.height);
    const c = canvas.getContext('2d');
    if (!c) throw new Error('No canvas');
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    // Safari ne sait pas écrire du WebP : il rend alors un PNG, bien trop lourd
    let blob = await toBlob(canvas, 'image/webp');
    if (blob?.type !== 'image/webp') blob = await toBlob(canvas, 'image/jpeg');
    if (!blob) throw new Error('Could not encode');
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    img.close();
  }
}
