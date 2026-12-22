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
  if (bytes.length === 0) return { ok: false, error: 'Image vide.' };
  if (bytes.length > IMAGE_MAX_BYTES) return { ok: false, error: 'Image trop volumineuse (taille maximale : 1,5 Mo).' };
  const mime = sniffImage(bytes);
  if (!mime) return { ok: false, error: "Format d'image non reconnu (JPEG, PNG, WebP ou GIF uniquement)." };
  if (declaredMime !== undefined && declaredMime !== mime) {
    return { ok: false, error: "Le type d'image annoncé ne correspond pas au contenu du fichier." };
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
