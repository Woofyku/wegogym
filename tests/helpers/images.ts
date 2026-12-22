/** Octets minimaux avec une signature d'image valide (le contenu n'a pas besoin d'être décodable). */
const pad = (head: number[], n = 64): Uint8Array => Uint8Array.from([...head, ...new Array(n).fill(7)]);

export const PNG = pad([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
export const JPEG = pad([0xff, 0xd8, 0xff, 0xe0]);
export const GIF = pad([...'GIF89a'].map((c) => c.charCodeAt(0)));
export const WEBP = pad([...'RIFF'].map((c) => c.charCodeAt(0)).concat([1, 2, 3, 4], [...'WEBP'].map((c) => c.charCodeAt(0))));
export const SVG = new TextEncoder().encode('<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"></svg>');
export const HTML = new TextEncoder().encode('<!doctype html><script>alert(1)</script>');
export const b64 = (u: Uint8Array): string => btoa(String.fromCharCode(...u));
