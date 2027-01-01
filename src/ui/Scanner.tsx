import { lang, t } from '../i18n';
import { useCallback, useEffect, useRef, useState } from 'react';
import { findProduct, productPhoto } from '../data/openfoodfacts';
import { myPick, productRef, type FoodPick } from '../domain/foods';
import { cleanBarcode } from '../domain/product';
import { Sheet } from './components';
import { Icon } from './icons';
import { useStore } from './store';
import { barcodeReader } from './lib/barcode';
import { shrinkPhoto } from './lib/photo';

export type Scanned = FoodPick & { photo?: Uint8Array | null };

/** Vise un code-barres, ou tape le numéro ; `onLabel` : produit inconnu, on photographie l'étiquette ; `onCreate` : on la recopie. */
export function ScanSheet({ onClose, onFound, onLabel, onCreate }: { onClose: () => void; onFound: (s: Scanned) => void; onLabel?: () => void; onCreate: () => void }) {
  const { data } = useStore();
  const video = useRef<HTMLVideoElement>(null);
  const [camera, setCamera] = useState<'wait' | 'on' | 'off'>('wait');
  const [number, setNumber] = useState('');
  const [state, setState] = useState<'aim' | 'search' | 'unknown' | 'offline' | 'wrong'>('aim');
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => void (live.current = false);
  }, []);

  const search = async (code: string) => {
    setState('search');
    // déjà scanné : pas besoin de réseau
    const known = data.foods.find((f) => f.id === productRef(code));
    if (known) return onFound(myPick(known, lang()));
    const r = await findProduct(code, lang());
    if (!live.current) return;
    if (!r.ok) return setState(r.why);
    const blob = r.found.imageUrl ? await productPhoto(r.found.imageUrl) : null;
    const photo = blob ? await shrinkPhoto(blob).catch(() => null) : null;
    const { product, tags, per100, serving } = r.found;
    const kind = tags.includes('drink') ? ('drink' as const) : tags.includes('veg') ? ('veg' as const) : undefined;
    if (live.current) onFound({ ref: productRef(code), name: product.name, brand: product.brand, grams: serving ?? 100, per100, ...(kind && { kind }), ...(product.nova === 4 && { processed: true }), favorite: false, imageId: null, product, photo });
  };
  const latest = useRef(search);
  latest.current = search;

  const aiming = state === 'aim' || state === 'wrong';
  useEffect(() => {
    if (!aiming) return;
    let stop = false;
    let stream: MediaStream | null = null;
    void (async () => {
      try {
        stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: 'environment', width: { ideal: 1280 } } });
        const read = await barcodeReader();
        const el = video.current;
        if (stop || !el) return stream.getTracks().forEach((x) => x.stop());
        el.srcObject = stream;
        await el.play();
        setCamera('on');
        let last: string | null = null;
        while (!stop) {
          const code = await read(el).catch(() => null);
          // le même code deux fois de suite : évite une lecture de travers
          if (code && code === last && !stop) {
            navigator.vibrate?.(60);
            return void latest.current(code);
          }
          last = code;
          await new Promise((next) => setTimeout(next, 120));
        }
      } catch {
        stream?.getTracks().forEach((x) => x.stop());
        if (!stop) setCamera('off');
      }
    })();
    return () => {
      stop = true;
      stream?.getTracks().forEach((x) => x.stop());
    };
  }, [aiming]);

  const typed = useCallback(() => {
    const code = cleanBarcode(number);
    if (code) void latest.current(code);
    else setState('wrong');
  }, [number]);

  return (
    <Sheet title={t('Scan a product')} onClose={onClose} focusField={false}>
      {aiming && camera !== 'off' && (
        <div className="scan">
          <video ref={video} muted playsInline aria-label={t('Camera')} />
          <span className="aim" />
        </div>
      )}
      {aiming && camera === 'off' && <p className="muted" style={{ margin: 0 }} role="status">{t('No access to the camera. Type the number under the barcode.')}</p>}
      {state === 'search' && <p className="muted" role="status">{t('Looking for the product…')}</p>}
      {state === 'offline' && <p role="alert">{t('Open Food Facts cannot be reached right now.')}</p>}
      {state === 'unknown' && (
        <>
          <p style={{ margin: 0 }} role="alert">{t('This product is not in Open Food Facts.')}</p>
          <button type="button" className="btn primary big" onClick={onCreate}><Icon name="pencil" size={18} /> {t('Create a food')}</button>
          {onLabel && <button type="button" className="btn big" onClick={onLabel}><Icon name="camera" size={20} /> {t('Photograph the label')}</button>}
        </>
      )}
      {(state === 'offline' || state === 'unknown') && <button type="button" className="btn big" onClick={() => { setCamera('wait'); setState('aim'); }}>{t('Scan again')}</button>}
      {aiming && (
        <form className="row" style={{ alignItems: 'flex-end' }} onSubmit={(e) => { e.preventDefault(); typed(); }}>
          <label className="field" style={{ flex: 1, minWidth: 0 }}><span>{t('Barcode number')}</span><input className="input" inputMode="numeric" autoComplete="off" value={number} maxLength={20} aria-invalid={state === 'wrong'} onChange={(e) => { setNumber(e.target.value); setState('aim'); }} /></label>
          <button type="submit" className="btn" style={{ minHeight: 46 }} disabled={!number.trim()}>{t('Search')}</button>
        </form>
      )}
      {state === 'wrong' && <p className="error" role="alert">{t('This number is not a valid barcode.')}</p>}
    </Sheet>
  );
}
