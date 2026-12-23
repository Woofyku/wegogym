/**
 * Lecture d'un carnet Word (.docx) dans le navigateur, sans aucune bibliothèque ni réseau :
 * un .docx est un zip, le texte est dans word/document.xml (paragraphes <w:p>, texte <w:t>).
 * Le fichier est traité comme une entrée non fiable : tailles plafonnées (zip bombe), jamais d'exception.
 */
import { openZip } from './zip';

export const DOCX_MAX_BYTES = 10 * 1024 * 1024;
export const DOCX_XML_MAX_BYTES = 20 * 1024 * 1024;

export type DocxResult = { ok: true; text: string } | { ok: false; error: string };

const fail = (error: string): { ok: false; error: string } => ({ ok: false, error });
const BAD = "This file doesn't look like a Word document (.docx).";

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
    if (new DataView(buffer).getUint32(0, true) !== 0x04034b50) return fail(BAD);
    const zip = await openZip(new Blob([buffer]));
    const xmlBytes = await zip?.read('word/document.xml', DOCX_XML_MAX_BYTES);
    if (!xmlBytes) return fail(BAD);
    if (xmlBytes === 'too-large') return fail('This document is too large.');
    return { ok: true, text: documentXmlToText(new TextDecoder().decode(xmlBytes)) };
  } catch {
    return fail(BAD);
  }
}
