/** QR code dessiné sur le téléphone avec ZXing, déjà embarqué pour les codes-barres. Rien n'est envoyé nulle part. */

/** Un tracé SVG de carrés d'une unité, et le côté du code ; null si le texte est trop long pour un QR code. */
export async function qrPath(text: string): Promise<{ d: string; size: number } | null> {
  const { QRCodeDecoderErrorCorrectionLevel, QRCodeEncoder } = await import('@zxing/library');
  try {
    const m = QRCodeEncoder.encode(text, QRCodeDecoderErrorCorrectionLevel.L).getMatrix();
    const size = m.getWidth();
    let d = '';
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < size; x++) {
        if (m.get(x, y) !== 1) continue;
        let w = 1;
        while (x + w < size && m.get(x + w, y) === 1) w++;
        d += `M${x} ${y}h${w}v1h-${w}z`;
        x += w - 1;
      }
    }
    return { d, size };
  } catch {
    return null;
  }
}
