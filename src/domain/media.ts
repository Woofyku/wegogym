/**
 * Images ajoutées à la main par l'utilisateur (photo, capture, GIF d'un exo).
 * Le type est déduit de la SIGNATURE des octets, jamais du nom ni du type annoncé :
 * pas de SVG (scripts possibles), pas de HTML déguisé.
 */
export type ImageMime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/gif';

export const IMAGE_MIMES: readonly ImageMime[] = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
/** 1,5 Mo par image (l'interface réduit les photos avant l'enregistrement). */
export const IMAGE_MAX_BYTES = 1_500_000;
/** Taille maximale d'un base64 correspondant à IMAGE_MAX_BYTES (+ marge de remplissage). */
export const IMAGE_MAX_BASE64 = Math.ceil(IMAGE_MAX_BYTES / 3) * 4 + 4;

const ascii = (b: Uint8Array, at: number, s: string): boolean =>
  s.length + at <= b.length && [...s].every((c, i) => b[at + i] === c.charCodeAt(0));

export function sniffImage(b: Uint8Array): ImageMime | null {
  if (b.length < 12) return null;
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && ascii(b, 1, 'PNG') && b[4] === 0x0d && b[5] === 0x0a && b[6] === 0x1a && b[7] === 0x0a) {
    return 'image/png';
  }
  if (ascii(b, 0, 'GIF87a') || ascii(b, 0, 'GIF89a')) return 'image/gif';
  if (ascii(b, 0, 'RIFF') && ascii(b, 8, 'WEBP')) return 'image/webp';
  return null;
}

export type ImageCheck = { ok: true; mime: ImageMime } | { ok: false; error: string };

export function validateImage(bytes: Uint8Array, declaredMime?: string): ImageCheck {
  if (bytes.length === 0) return { ok: false, error: 'Empty image.' };
  if (bytes.length > IMAGE_MAX_BYTES) return { ok: false, error: 'Image too large (1.5 MB maximum).' };
  const mime = sniffImage(bytes);
  if (!mime) return { ok: false, error: "Unsupported image format (JPEG, PNG, WebP or GIF only)." };
  if (declaredMime !== undefined && declaredMime !== mime) {
    return { ok: false, error: "The declared image type does not match the file content." };
  }
  return { ok: true, mime };
}

const B64 = /^[A-Za-z0-9+/]+={0,2}$/;

export function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

/** Décode un base64 strict ; null si invalide. */
export function fromBase64(text: string): Uint8Array | null {
  if (text.length === 0 || text.length % 4 !== 0 || !B64.test(text)) return null;
  try {
    const bin = atob(text);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  } catch {
    return null;
  }
}

/** Quand une photo JPEG a été prise (EXIF, heure du téléphone) ; null si le fichier ne le dit pas. */
export function photoTakenAt(b: Uint8Array): Date | null {
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  try {
    if (v.getUint16(0) !== 0xffd8) return null;
    for (let p = 2; v.getUint8(p) === 0xff && v.getUint8(p + 1) !== 0xda; p += 2 + v.getUint16(p + 2)) {
      if (v.getUint8(p + 1) !== 0xe1 || v.getUint32(p + 4) !== 0x45786966) continue; // « Exif »
      const tiff = p + 10;
      const le = v.getUint16(tiff) === 0x4949;
      const find = (ifd: number, tag: number): number | null => {
        const n = v.getUint16(ifd, le);
        for (let i = 0; i < n; i++) if (v.getUint16(ifd + 2 + i * 12, le) === tag) return v.getUint32(ifd + 2 + i * 12 + 8, le);
        return null;
      };
      const main = tiff + v.getUint32(tiff + 4, le);
      const sub = find(main, 0x8769);
      const at = (sub === null ? null : find(tiff + sub, 0x9003)) ?? find(main, 0x0132);
      if (at === null || tiff + at + 19 > b.length) return null;
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)$/.exec(String.fromCharCode(...b.subarray(tiff + at, tiff + at + 19)));
      if (!m) return null;
      const [y, mo, d, h, mi, s] = m.slice(1).map(Number) as [number, number, number, number, number, number];
      const date = new Date(y, mo - 1, d, h, mi, s);
      return date.getMonth() === mo - 1 && date.getDate() === d ? date : null;
    }
  } catch {
    // fichier coupé : on ne sait pas
  }
  return null;
}
