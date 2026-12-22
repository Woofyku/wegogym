/**
 * Lecture d'un carnet Word (.docx) dans le navigateur, sans aucune bibliothèque ni réseau :
 * un .docx est un zip, le texte est dans word/document.xml (paragraphes <w:p>, texte <w:t>).
 * Le fichier est traité comme une entrée non fiable : tailles plafonnées (zip bombe), jamais d'exception.
 */
export const DOCX_MAX_BYTES = 10 * 1024 * 1024;
export const DOCX_XML_MAX_BYTES = 20 * 1024 * 1024;

export type DocxResult = { ok: true; text: string } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const BAD = "This file doesn't look like a Word document (.docx).";

interface Entry {
  name: string;
  method: number;
  compressed: number;
  size: number;
  offset: number;
}

function findEntry(view: DataView, bytes: Uint8Array, wanted: string): Entry | null {
  // fin du zip : signature 0x06054b50, dans les 64 Ko + 22 derniers octets
  let eocd = -1;
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 22 - 65535); i--) {
    if (view.getUint32(i, true) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) return null;
  const count = view.getUint16(eocd + 10, true);
  let p = view.getUint32(eocd + 16, true);
  for (let n = 0; n < count && p + 46 <= bytes.length; n++) {
    if (view.getUint32(p, true) !== 0x02014b50) return null;
    const nameLen = view.getUint16(p + 28, true);
    const extraLen = view.getUint16(p + 30, true);
    const commentLen = view.getUint16(p + 32, true);
    if (p + 46 + nameLen > bytes.length) return null;
    const name = new TextDecoder().decode(bytes.subarray(p + 46, p + 46 + nameLen));
    if (name === wanted) {
      return {
        name,
        method: view.getUint16(p + 10, true),
        compressed: view.getUint32(p + 20, true),
        size: view.getUint32(p + 24, true),
        offset: view.getUint32(p + 42, true),
      };
    }
    p += 46 + nameLen + extraLen + commentLen;
  }
  return null;
}

async function inflateRaw(data: Uint8Array, limit: number): Promise<Uint8Array | null> {
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  const reader = stream.getReader();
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

const ENTITIES: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
const decodeEntities = (s: string): string =>
  s.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos);/gi, (_, e: string) => {
    if (e[0] === '#') {
      const code = e[1] === 'x' || e[1] === 'X' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : '';
    }
    return ENTITIES[e.toLowerCase()] ?? '';
  });

/** Texte d'un document.xml : un paragraphe = une ligne, <w:tab/> = tabulation, <w:br/> = retour à la ligne. */
export function documentXmlToText(xml: string): string {
  const lines: string[] = [];
  const token = /<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\s*\/>|<w:(?:br|cr)\s*\/>|<\/w:p>/g;
  let line = '';
  for (const m of xml.matchAll(token)) {
    const tag = m[0];
    if (tag === '</w:p>') {
      lines.push(line);
      line = '';
    } else if (tag.startsWith('<w:tab')) line += '\t';
    else if (tag.startsWith('<w:br') || tag.startsWith('<w:cr')) {
      lines.push(line);
      line = '';
    } else line += decodeEntities(m[1] ?? '');
  }
  if (line) lines.push(line);
  return lines.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}

export async function docxToText(buffer: ArrayBuffer): Promise<DocxResult> {
  try {
    if (buffer.byteLength > DOCX_MAX_BYTES) return fail('This file is too large (10 MB maximum).');
    if (buffer.byteLength < 30) return fail(BAD);
    const bytes = new Uint8Array(buffer);
    const view = new DataView(buffer);
    if (view.getUint32(0, true) !== 0x04034b50) return fail(BAD);
    const entry = findEntry(view, bytes, 'word/document.xml');
    if (!entry) return fail(BAD);
    if (entry.size > DOCX_XML_MAX_BYTES) return fail('This document is too large.');
    const h = entry.offset;
    if (h + 30 > bytes.length || view.getUint32(h, true) !== 0x04034b50) return fail(BAD);
    const start = h + 30 + view.getUint16(h + 26, true) + view.getUint16(h + 28, true);
    if (start + entry.compressed > bytes.length) return fail(BAD);
    const raw = bytes.subarray(start, start + entry.compressed);
    let xmlBytes: Uint8Array | null;
    if (entry.method === 0) xmlBytes = raw;
    else if (entry.method === 8) xmlBytes = await inflateRaw(raw, DOCX_XML_MAX_BYTES);
    else return fail(BAD);
    if (!xmlBytes) return fail('This document is too large.');
    return { ok: true, text: documentXmlToText(new TextDecoder().decode(xmlBytes)) };
  } catch {
    return fail(BAD);
  }
}
