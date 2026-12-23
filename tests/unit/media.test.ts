import { describe, it, expect } from 'vitest';
import { IMAGE_MAX_BYTES, fromBase64, sniffImage, toBase64, validateImage, photoTakenAt } from '../../src/domain/media';
import { GIF, HTML, JPEG, PNG, SVG, WEBP } from '../helpers/images';

describe('sniffImage — reconnaissance par signature', () => {
  it.each([
    ['png', PNG, 'image/png'],
    ['jpeg', JPEG, 'image/jpeg'],
    ['gif', GIF, 'image/gif'],
    ['webp', WEBP, 'image/webp'],
  ] as const)('reconnaît %s', (_n, bytes, mime) => {
    expect(sniffImage(bytes)).toBe(mime);
  });

  it('refuse SVG, HTML, vide, trop court et au hasard', () => {
    expect(sniffImage(SVG)).toBeNull();
    expect(sniffImage(HTML)).toBeNull();
    expect(sniffImage(new Uint8Array())).toBeNull();
    expect(sniffImage(Uint8Array.from([0x89, 0x50]))).toBeNull();
    expect(sniffImage(Uint8Array.from([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]))).toBeNull();
  });

  it('RIFF qui n’est pas WEBP (ex. WAV) est refusé', () => {
    const wav = Uint8Array.from([...'RIFF'].map((c) => c.charCodeAt(0)).concat([1, 2, 3, 4], [...'WAVE'].map((c) => c.charCodeAt(0)), [0, 0, 0, 0]));
    expect(sniffImage(wav)).toBeNull();
  });
});

describe('validateImage', () => {
  it('accepte une image valide et donne le type réel', () => {
    expect(validateImage(PNG)).toEqual({ ok: true, mime: 'image/png' });
  });
  it('le type annoncé doit correspondre au contenu', () => {
    expect(validateImage(PNG, 'image/png')).toEqual({ ok: true, mime: 'image/png' });
    expect(validateImage(PNG, 'image/jpeg')).toMatchObject({ ok: false });
    expect(validateImage(SVG, 'image/png')).toMatchObject({ ok: false });
  });
  it('refuse trop gros et vide', () => {
    const big = new Uint8Array(IMAGE_MAX_BYTES + 1);
    big.set(PNG.subarray(0, 8));
    expect(validateImage(big)).toMatchObject({ ok: false, error: expect.stringMatching(/too large|MB/i) });
    expect(validateImage(new Uint8Array())).toMatchObject({ ok: false });
  });
});

describe('base64', () => {
  it('aller-retour exact, y compris sur de gros tableaux', () => {
    const big = new Uint8Array(300_000).map((_, i) => i % 251);
    expect(fromBase64(toBase64(big))).toEqual(big);
  });
  it('refuse un base64 invalide', () => {
    expect(fromBase64('***pas du base64***')).toBeNull();
    expect(fromBase64('abc')).toBeNull(); // longueur non multiple de 4
  });
});

describe('date de prise de vue (EXIF)', () => {
  const jpeg = (date: string, le = false): Uint8Array => {
    const b = new Uint8Array(100);
    const v = new DataView(b.buffer);
    v.setUint16(0, 0xffd8);
    v.setUint16(2, 0xffe1);
    v.setUint16(4, 80);
    b.set([0x45, 0x78, 0x69, 0x66, 0, 0], 6);
    const t = 12;
    v.setUint16(t, le ? 0x4949 : 0x4d4d);
    v.setUint16(t + 2, 42, le);
    v.setUint32(t + 4, 8, le);
    const entry = (at: number, tag: number, type: number, n: number, val: number) => { v.setUint16(at, 1, le); v.setUint16(at + 2, tag, le); v.setUint16(at + 4, type, le); v.setUint32(at + 6, n, le); v.setUint32(at + 10, val, le); };
    entry(t + 8, 0x8769, 4, 1, 26);
    entry(t + 26, 0x9003, 2, 20, 44);
    b.set(new TextEncoder().encode(date), t + 44);
    return b;
  };
  it('lue dans les deux sens d’octets', () => {
    for (const le of [false, true]) expect(photoTakenAt(jpeg('2026:12:20 12:34:56', le))).toEqual(new Date(2026, 11, 20, 12, 34, 56));
  });
  it('absente, impossible ou fichier coupé : null', () => {
    expect(photoTakenAt(jpeg('2026:13:45 12:34:56'))).toBeNull();
    expect(photoTakenAt(PNG)).toBeNull();
    for (let n = 0; n < 75; n += 5) expect(photoTakenAt(jpeg('2026:12:20 12:34:56').slice(0, n))).toBeNull();
  });
});
