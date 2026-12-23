/** Fabrique une petite vidéo (Y4M) qui montre un code-barres EAN-13 : elle remplace la caméra dans les tests e2e. */
const L = ['0001101', '0011001', '0010011', '0111101', '0100011', '0110001', '0101111', '0111011', '0110111', '0001011'];
const PARITY = ['LLLLLL', 'LLGLGG', 'LLGGLG', 'LLGGGL', 'LGLLGG', 'LGGLLG', 'LGGGLL', 'LGLGLG', 'LGLGGL', 'LGGLGL'];
const flip = (s: string): string => [...s].map((b) => (b === '0' ? '1' : '0')).join('');
const back = (s: string): string => [...s].reverse().join('');

export function eanBars(code: string): string {
  const d = [...code].map(Number);
  const left = d.slice(1, 7).map((n, i) => (PARITY[d[0]!]![i] === 'L' ? L[n]! : back(flip(L[n]!)))).join('');
  const right = d.slice(7).map((n) => flip(L[n]!)).join('');
  return `101${left}01010${right}101`;
}

export function barcodeVideo(code: string, frames = 10): Buffer {
  const [w, h, unit] = [640, 480, 4];
  const bars = eanBars(code);
  const start = Math.floor((w - bars.length * unit) / 2);
  const row = Buffer.alloc(w, 235);
  [...bars].forEach((b, i) => b === '1' && row.fill(16, start + i * unit, start + (i + 1) * unit));
  const white = Buffer.alloc(w, 235);
  const luma = Buffer.concat(Array.from({ length: h }, (_, y) => (y > 120 && y < 360 ? row : white)));
  const frame = Buffer.concat([Buffer.from('FRAME\n'), luma, Buffer.alloc((w * h) / 2, 128)]);
  return Buffer.concat([Buffer.from(`YUV4MPEG2 W${w} H${h} F10:1 Ip A1:1 C420jpeg\n`), ...Array.from({ length: frames }, () => frame)]);
}
