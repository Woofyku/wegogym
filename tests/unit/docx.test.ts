import { describe, it, expect } from 'vitest';
import { docxToText, documentXmlToText, DOCX_MAX_BYTES } from '../../src/data/docx';
import { importDocuments } from '../../src/domain/import/importer';
import { makeZip, wordXml } from '../helpers/zip';

describe('lecture d’un carnet .docx', () => {
  it('extrait un paragraphe par ligne (zip compressé)', async () => {
    const r = await docxToText(makeZip({ '[Content_Types].xml': '<x/>', 'word/document.xml': wordXml(['WE GO GYM', 'Leg extension : 12 x45', 'Superset']) }));
    expect(r).toEqual({ ok: true, text: 'WE GO GYM\nLeg extension : 12 x45\nSuperset' });
  });
  it('lit aussi un zip non compressé (stored)', async () => {
    const r = await docxToText(makeZip({ 'word/document.xml': wordXml(['a', 'b']) }, 0));
    expect(r).toEqual({ ok: true, text: 'a\nb' });
  });
  it('tabulations, retours à la ligne, entités XML et runs coupés', () => {
    const xml = '<w:p><w:r><w:t>Curl </w:t></w:r><w:r><w:t xml:space="preserve">&amp; row</w:t></w:r><w:tab/><w:r><w:t>x</w:t></w:r><w:br/><w:r><w:t>&#233;&lt;</w:t></w:r></w:p>';
    expect(documentXmlToText(xml)).toBe('Curl & row\tx\né<');
  });
  it('texte accentué (UTF-8) et symboles du carnet conservés', async () => {
    const r = await docxToText(makeZip({ 'word/document.xml': wordXml(['Développé couché (h = 6) : 10 x18+ | 8 >']) }));
    expect(r.ok && r.text).toBe('Développé couché (h = 6) : 10 x18+ | 8 >');
  });
  it('le texte lu passe dans l’importeur comme un carnet normal', async () => {
    const r = await docxToText(makeZip({ 'word/document.xml': wordXml(['WE GO GYM', 'LEGS', 'Leg extension : 12 x45 | 10 x50']) }));
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const imp = importDocuments([{ name: 'x.docx', text: r.text }]);
    expect(imp.stats.exercises).toBeGreaterThanOrEqual(1);
    expect(imp.stats.sets).toBeGreaterThanOrEqual(2);
  });
  it('refuse sans exception : pas un zip, zip sans document.xml, zip tronqué, vide', async () => {
    const bad = 'This file doesn\'t look like a Word document (.docx).';
    expect(await docxToText(new TextEncoder().encode('just text, not a zip file at all really').buffer as ArrayBuffer)).toEqual({ ok: false, error: bad });
    expect(await docxToText(makeZip({ 'other.xml': '<x/>' }))).toEqual({ ok: false, error: bad });
    const zip = new Uint8Array(makeZip({ 'word/document.xml': wordXml(['a']) }));
    expect((await docxToText(zip.slice(0, zip.length - 30).buffer as ArrayBuffer)).ok).toBe(false);
    expect(await docxToText(new ArrayBuffer(0))).toEqual({ ok: false, error: bad });
  });
  it('refuse un fichier trop gros et une « zip bombe » (document.xml qui gonfle)', async () => {
    expect((await docxToText(new ArrayBuffer(DOCX_MAX_BYTES + 1))).ok).toBe(false);
    const bomb = makeZip({ 'word/document.xml': '<w:p><w:t>' + 'a'.repeat(25 * 1024 * 1024) + '</w:t></w:p>' });
    expect(bomb.byteLength).toBeLessThan(200_000);
    const r = await docxToText(bomb);
    expect(r.ok).toBe(false);
  });
  it('offsets corrompus : pas d’exception', async () => {
    const zip = new Uint8Array(makeZip({ 'word/document.xml': wordXml(['a']) }));
    const dv = new DataView(zip.buffer);
    dv.setUint32(zip.length - 22 + 16, 0xfffffff0, true); // décalage du répertoire central absurde
    expect((await docxToText(zip.buffer as ArrayBuffer)).ok).toBe(false);
  });
});
