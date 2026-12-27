import { t } from '../i18n';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import type { BadgeSpinner, Frame } from '../badge';
import { badgeFile } from '../badge/file';
import { can3D } from './lib/player';
import { gradeName, RankBadge } from './Rank';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/** Place de la toile autour de l'image fixe, pour que le badge ne bouge pas quand la 3D prend le relais. */
export function placeCanvas(f: Frame, size: number): { left: number; top: number; width: number; height: number } {
  const k = size / (2 * f.half);
  return { left: (f.half - f.u - f.reach) * k, top: (f.w + f.half - f.top) * k, width: 2 * f.reach * k, height: (f.top + f.bottom) * k };
}

/** Le grade en 3D : glisser de côté le fait tourner, sans fin et avec de l'élan. L'image fixe reste en place tant que la 3D n'est pas là. */
export function SpinBadge({ step, size }: { step: number; size: number }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const spinner = useRef<BadgeSpinner | null>(null);
  const [ready, setReady] = useState(false);
  const drag = useRef<{ x: number; time: number; speed: number } | null>(null);

  useEffect(() => {
    const el = canvas.current;
    if (!el || !can3D()) return;
    let live = true;
    const lost = (): void => setReady(false);
    el.addEventListener('webglcontextlost', lost);
    void Promise.all([import('../badge'), badgeFile()]).then(([{ BadgeSpinner, readBadges }, data]) => {
      if (!live) return;
      spinner.current = new BadgeSpinner(el, readBadges(data), (a) => box.current?.setAttribute('aria-valuenow', String(((Math.round((a * 180) / Math.PI) % 360) + 360) % 360)));
      setReady(true);
    }).catch(() => undefined); // l'image reste
    return () => {
      live = false;
      el.removeEventListener('webglcontextlost', lost);
      spinner.current?.dispose();
      spinner.current = null;
    };
  }, []);

  useEffect(() => {
    const s = spinner.current;
    const el = canvas.current;
    if (!ready || !s || !el) return;
    const at = placeCanvas(s.frame(step), size);
    Object.assign(el.style, { left: `${at.left}px`, top: `${at.top}px`, width: `${at.width}px`, height: `${at.height}px` });
    s.show(step, at.width, at.height);
    if (!still()) s.twirl();
  }, [ready, step, size]);

  const perPixel = Math.PI / size; // la largeur du badge = un demi-tour
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (!spinner.current) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, time: e.timeStamp, speed: 0 };
    spinner.current.grab();
  };
  const move = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    if (!d) return;
    const by = (e.clientX - d.x) * perPixel;
    const dt = Math.max(1, e.timeStamp - d.time) / 1000;
    drag.current = { x: e.clientX, time: e.timeStamp, speed: d.speed * 0.6 + (by / dt) * 0.4 };
    spinner.current?.turn(by);
  };
  const up = (e: PointerEvent<HTMLDivElement>): void => {
    const d = drag.current;
    drag.current = null;
    if (d) spinner.current?.release(still() || e.timeStamp - d.time > 90 ? 0 : d.speed);
  };
  const key = (e: KeyboardEvent): void => {
    const by = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key];
    if (!by) return;
    e.preventDefault();
    spinner.current?.grab();
    spinner.current?.turn((by * Math.PI) / 12);
    spinner.current?.release(0);
  };
  const turning = ready ? { role: 'slider', tabIndex: 0, 'aria-label': t('Turn the badge'), 'aria-valuemin': 0, 'aria-valuemax': 359, 'aria-valuenow': 0, 'aria-valuetext': gradeName(step), onPointerDown: down, onPointerMove: move, onPointerUp: up, onPointerCancel: up, onKeyDown: key } : {};
  return (
    <div ref={box} className={`spin-badge${ready ? ' ready' : ''}`} style={{ width: size, height: size }} {...turning}>
      <RankBadge step={step} size={size} />
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}
