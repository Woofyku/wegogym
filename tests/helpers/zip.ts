import { deflateRawSync } from 'node:zlib';

/** Zip minimal pour les tests (méthode « deflate » ou « stored »), sans dépendance. */
export function makeZip(files: Record<string, string | Uint8Array>, method: 0 | 8 = 8): ArrayBuffer {
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  const u16 = (n: number) => Uint8Array.of(n & 255, (n >> 8) & 255);
  const u32 = (n: number) => Uint8Array.of(n & 255, (n >> 8) & 255, (n >> 16) & 255, (n >>> 24) & 255);
  const cat = (...a: Uint8Array[]) => {
    const out = new Uint8Array(a.reduce((n, x) => n + x.length, 0));
    let at = 0;
    for (const x of a) { out.set(x, at); at += x.length; }
    return out;
  };
  for (const [name, text] of Object.entries(files)) {
    const data = typeof text === 'string' ? enc.encode(text) : text;
    const body = method === 8 ? new Uint8Array(deflateRawSync(data)) : data;
    const nm = enc.encode(name);
    const local = cat(u32(0x04034b50), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0), u32(body.length), u32(data.length), u16(nm.length), u16(0), nm, body);
    central.push(cat(u32(0x02014b50), u16(20), u16(20), u16(0), u16(method), u16(0), u16(0), u32(0), u32(body.length), u32(data.length), u16(nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(offset), nm));
    parts.push(local);
    offset += local.length;
  }
  const cd = cat(...central);
  const end = cat(u32(0x06054b50), u16(0), u16(0), u16(central.length), u16(central.length), u32(cd.length), u32(offset), u16(0));
  const all = cat(...parts, cd, end);
  return all.buffer.slice(all.byteOffset, all.byteOffset + all.byteLength) as ArrayBuffer;
}

export const wordXml = (paras: string[]): string =>
  `<?xml version="1.0"?><w:document><w:body>${paras.map((p) => `<w:p><w:r><w:t>${p}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`;
