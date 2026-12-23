/** Lecture d'un code-barres dans l'image de la caméra : lecteur du téléphone s'il existe (Android), sinon ZXing, embarqué dans l'appli. */
import { cleanBarcode } from '../../domain/product';

type Read = (video: HTMLVideoElement) => Promise<string | null>;

interface NativeDetector {
  detect(source: CanvasImageSource): Promise<{ rawValue: string }[]>;
}
interface NativeDetectorClass {
  new (o: { formats: string[] }): NativeDetector;
  getSupportedFormats(): Promise<string[]>;
}

const FORMATS = ['ean_13', 'ean_8', 'upc_a'];

async function nativeReader(): Promise<Read | null> {
  const Detector = (globalThis as { BarcodeDetector?: NativeDetectorClass }).BarcodeDetector;
  if (!Detector) return null;
  try {
    const has = await Detector.getSupportedFormats();
    if (!has.includes('ean_13')) return null;
    const d = new Detector({ formats: FORMATS.filter((f) => has.includes(f)) });
    return async (video) => (await d.detect(video)).map((x) => cleanBarcode(x.rawValue)).find((x) => x !== null) ?? null;
  } catch {
    return null;
  }
}

async function zxingReader(): Promise<Read> {
  const { BarcodeFormat, BinaryBitmap, DecodeHintType, HybridBinarizer, MultiFormatReader, RGBLuminanceSource } = await import('@zxing/library');
  const reader = new MultiFormatReader();
  reader.setHints(new Map<number, unknown>([[DecodeHintType.POSSIBLE_FORMATS, [BarcodeFormat.EAN_13, BarcodeFormat.EAN_8, BarcodeFormat.UPC_A]], [DecodeHintType.TRY_HARDER, true]]) as never);
  const canvas = document.createElement('canvas');
  const c = canvas.getContext('2d', { willReadFrequently: true });
  return async (video) => {
    if (!c || !video.videoWidth) return null;
    // la bande du milieu, là où l'on vise
    const w = Math.min(1000, video.videoWidth);
    const h = Math.round(((video.videoHeight / video.videoWidth) * w) / 2);
    [canvas.width, canvas.height] = [w, h];
    c.drawImage(video, 0, video.videoHeight / 4, video.videoWidth, video.videoHeight / 2, 0, 0, w, h);
    const px = c.getImageData(0, 0, w, h).data;
    const gray = new Uint8ClampedArray(w * h);
    for (let i = 0; i < gray.length; i++) gray[i] = (px[i * 4]! + px[i * 4 + 1]! * 2 + px[i * 4 + 2]!) / 4;
    try {
      return cleanBarcode(reader.decodeWithState(new BinaryBitmap(new HybridBinarizer(new RGBLuminanceSource(gray, w, h)))).getText());
    } catch {
      return null; // aucun code dans cette image
    }
  };
}

export const barcodeReader = async (): Promise<Read> => (await nativeReader()) ?? zxingReader();
