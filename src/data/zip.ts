/**
 * Lecture d'un zip morceau par morceau, sans bibliothèque : une archive Strava peut peser des centaines de Mo,
 * on ne charge que ce qu'on lit. Fichier non fiable : tailles plafonnées (zip bombe), null plutôt qu'une exception.
 */
export interface Zip {
  names: string[];
  /** Contenu d'un fichier, « too-large » au-delà de `limit`, null s'il manque ou s'il est abîmé. */
  read(name: string, limit: number): Promise<Uint8Array | 'too-large' | null>;
}

interface Entry {
  method: number;
  compressed: number;
  size: number;
  offset: number;
}
const MAX_DIRECTORY = 32 * 1024 * 1024;

const part = async (b: Blob, from: number, to: number): Promise<Uint8Array> => new Uint8Array(await b.slice(from, to).arrayBuffer());
const viewOf = (b: Uint8Array): DataView => new DataView(b.buffer, b.byteOffset, b.byteLength);

/** Décompresse au plus `limit` octets ; null au-delà. */
export async function inflate(data: Uint8Array, format: 'deflate-raw' | 'gzip', limit: number): Promise<Uint8Array | null> {
  const reader = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream(format)).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.length;
    if (total > limit) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.length;
  }
  return out;
}

export async function openZip(file: Blob): Promise<Zip | null> {
  try {
    // fin du zip : signature 0x06054b50, dans les 64 Ko + 22 derniers octets
    const tailAt = Math.max(0, file.size - 22 - 65535);
    const tail = await part(file, tailAt, file.size);
    const tv = viewOf(tail);
    let end = tail.length - 22;
    while (end >= 0 && tv.getUint32(end, true) !== 0x06054b50) end--;
    if (end < 0) return null;
    const count = tv.getUint16(end + 10, true);
    const size = tv.getUint32(end + 12, true);
    const start = tv.getUint32(end + 16, true);
    if (size > MAX_DIRECTORY || start + size > file.size) return null;
    const dir = await part(file, start, start + size);
    const dv = viewOf(dir);
    const entries = new Map<string, Entry>();
    for (let n = 0, p = 0; n < count && p + 46 <= dir.length; n++) {
      if (dv.getUint32(p, true) !== 0x02014b50) return null;
      const nameLen = dv.getUint16(p + 28, true);
      const next = p + 46 + nameLen + dv.getUint16(p + 30, true) + dv.getUint16(p + 32, true);
      if (p + 46 + nameLen > dir.length) return null;
      entries.set(new TextDecoder().decode(dir.subarray(p + 46, p + 46 + nameLen)), {
        method: dv.getUint16(p + 10, true),
        compressed: dv.getUint32(p + 20, true),
        size: dv.getUint32(p + 24, true),
        offset: dv.getUint32(p + 42, true),
      });
      p = next;
    }
    return {
      names: [...entries.keys()],
      async read(name, limit) {
        try {
          const e = entries.get(name);
          if (!e) return null;
          if (e.size > limit || e.compressed > limit) return 'too-large';
          const h = viewOf(await part(file, e.offset, e.offset + 30));
          if (h.byteLength < 30 || h.getUint32(0, true) !== 0x04034b50) return null;
          const at = e.offset + 30 + h.getUint16(26, true) + h.getUint16(28, true);
          if (at + e.compressed > file.size) return null;
          const raw = await part(file, at, at + e.compressed);
          if (e.method === 0) return raw;
          return e.method === 8 ? ((await inflate(raw, 'deflate-raw', limit)) ?? 'too-large') : null;
        } catch {
          return null;
        }
      },
    };
  } catch {
    return null;
  }
}
