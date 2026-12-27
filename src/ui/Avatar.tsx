/** Ma photo de profil, et le cadrage d'une nouvelle photo. */
import { t } from '../i18n';
import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { clampCrop, cropBox, dragCrop, WHOLE, ZOOM_MAX, type Crop } from '../domain/profile';
import { Sheet, useUserImage } from './components';
import { Icon } from './icons';
import { cropPhoto } from './lib/photo';
import { PhotoButtons, useBytesUrl, usePhotoPicker } from './Meal';
import { useStore } from './store';

/** La photo ; sans photo, l'initiale du pseudo ; sans pseudo, une silhouette. */
export function Avatar({ url, name, size }: { url: string | null; name: string; size: number }) {
  const first = [...name][0];
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.42 }} aria-hidden="true">
      {url ? <img src={url} alt="" draggable={false} /> : first ? first.toUpperCase() : <Icon name="user" size={size * 0.52} />}
    </span>
  );
}

export function MyAvatar({ size }: { size: number }) {
  const { profile } = useStore().data;
  const url = useUserImage(profile?.photoId ?? null);
  // le temps de lire la photo, un rond vide plutôt que l'initiale
  if (profile?.photoId && !url) return <span className="avatar" style={{ width: size, height: size }} aria-hidden="true" />;
  return <Avatar url={url} name={profile?.name ?? ''} size={size} />;
}

/** Côté du cadre à l'écran. */
const FRAME = 264;

/** Prendre ou choisir une photo, puis la cadrer : un doigt la déplace, deux doigts ou la glissière l'agrandissent. */
export function PhotoSheet({ has, onPhoto, onRemove, onClose }: { has: boolean; onPhoto: (bytes: Uint8Array) => void; onRemove: () => void; onClose: () => void }) {
  const { toast } = useStore();
  const [shot, setShot] = useState<Uint8Array | null>(null);
  const picker = usePhotoPicker((s) => setShot(s.bytes), 'user');
  if (shot) return <CropSheet shot={shot} onClose={onClose} onBack={() => setShot(null)} onDone={async (crop) => {
    try {
      onPhoto(await cropPhoto(shot, crop));
    } catch {
      toast(t('This photo could not be read.'), true);
    }
  }} />;
  return (
    <Sheet title={t('Profile picture')} onClose={onClose} focusField={false}>
      <PhotoButtons picker={picker} />
      {has && <button type="button" className="btn big ghost danger-text" onClick={onRemove}>{t('Remove the photo')}</button>}
    </Sheet>
  );
}

function CropSheet({ shot, onDone, onBack, onClose }: { shot: Uint8Array; onDone: (c: Crop) => Promise<void>; onBack: () => void; onClose: () => void }) {
  const url = useBytesUrl(shot);
  const [size, setSize] = useState<[number, number] | null>(null);
  const [crop, setCrop] = useState<Crop>(WHOLE);
  const [busy, setBusy] = useState(false);
  const fingers = useRef(new Map<number, [number, number]>());
  const [w, h] = size ?? [1, 1];
  const box = cropBox(w, h, crop);
  const k = FRAME / box.side;
  const move = (dx: number, dy: number, grow = 1) => size && setCrop((c) => dragCrop(w, h, clampCrop(w, h, { ...c, zoom: c.zoom * grow }), dx, dy, FRAME));

  /** Milieu des doigts posés, et leur écart. */
  const grip = (): [number, number, number] => {
    const [a, b = a] = [...fingers.current.values()];
    return [(a![0] + b![0]) / 2, (a![1] + b![1]) / 2, Math.hypot(a![0] - b![0], a![1] - b![1])];
  };
  const down = (e: PointerEvent<HTMLDivElement>) => {
    if (fingers.current.size > 1) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
  };
  const drag = (e: PointerEvent) => {
    if (!fingers.current.has(e.pointerId)) return;
    const [x, y, gap] = grip();
    fingers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const [x2, y2, gap2] = grip();
    move(x2 - x, y2 - y, gap > 0 && gap2 > 0 ? gap2 / gap : 1);
  };
  const up = (e: PointerEvent) => fingers.current.delete(e.pointerId);
  const key = (e: KeyboardEvent) => {
    const step = { ArrowLeft: [12, 0], ArrowRight: [-12, 0], ArrowUp: [0, 12], ArrowDown: [0, -12] }[e.key];
    if (!step) return;
    e.preventDefault();
    move(step[0]!, step[1]!);
  };
  return (
    <Sheet title={t('Profile picture')} onClose={onClose} focusField={false}>
      <div className="crop" role="group" tabIndex={0} aria-label={t('Move the photo')} style={{ width: FRAME, height: FRAME }} onPointerDown={down} onPointerMove={drag} onPointerUp={up} onPointerCancel={up} onKeyDown={key}>
        {url && <img src={url} alt="" draggable={false} onLoad={(e) => setSize([e.currentTarget.naturalWidth, e.currentTarget.naturalHeight])} style={size ? { width: w * k, height: h * k, transform: `translate(${-box.x * k}px, ${-box.y * k}px)` } : { opacity: 0 }} />}
      </div>
      <input className="zoom" type="range" min={1} max={ZOOM_MAX} step={0.01} value={crop.zoom} aria-label={t('Zoom')} onChange={(e) => setCrop((c) => clampCrop(w, h, { ...c, zoom: Number(e.target.value) }))} />
      <button type="button" className="btn primary big" disabled={!size || busy} onClick={() => { setBusy(true); void onDone(crop).finally(() => setBusy(false)); }}>{t('Use this photo')}</button>
      <button type="button" className="btn big ghost" onClick={onBack}>{t('Another photo')}</button>
    </Sheet>
  );
}
