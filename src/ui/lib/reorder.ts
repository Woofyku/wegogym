import { useCallback, useEffect, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent } from 'react';

const HOLD_MS = 350;
const SLOP_PX = 8;
const EDGE_PX = 90;

interface Drag {
  from: number;
  to: number;
  dy: number;
  height: number;
  order: string;
}

/** Position d'arrivée : on dépasse une ligne quand le centre de la ligne tenue dépasse le sien. */
export function dropIndex(boxes: readonly { top: number; height: number }[], from: number, dy: number): number {
  const me = boxes[from];
  if (!me) return from;
  const center = me.top + me.height / 2 + dy;
  let to = from;
  boxes.forEach((b, i) => {
    const c = b.top + b.height / 2;
    if (i < from && center < c) to = Math.min(to, i);
    if (i > from && center > c) to = Math.max(to, i);
  });
  return to;
}

/**
 * Appui long sur une ligne puis glisser pour changer l'ordre (doigt ou souris).
 * Un geste rapide reste un défilement ou un clic normal.
 * `axis` : 'x' pour des éléments côte à côte.
 */
export function useReorder(ids: readonly string[], onMove: (id: string, to: number) => Promise<unknown>, axis: 'x' | 'y' = 'y') {
  const list = useRef<HTMLDivElement>(null);
  const [drag, setDrag] = useState<Drag | null>(null);
  const order = ids.join('|');
  const latest = useRef({ ids, order, onMove });
  latest.current = { ids, order, onMove };
  /** Geste en cours : null = aucun. */
  const press = useRef<{ stop: () => void; active: boolean } | null>(null);
  const swallowClick = useRef(false);

  useEffect(() => {
    const el = list.current;
    if (!el) return;
    // une fois la ligne tenue, le doigt la déplace au lieu de faire défiler la page
    const touch = (e: TouchEvent) => press.current?.active && e.cancelable && e.preventDefault();
    const native = (e: Event) => press.current && e.preventDefault();
    const click = (e: MouseEvent) => {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    };
    el.addEventListener('touchmove', touch, { passive: false });
    el.addEventListener('contextmenu', native);
    el.addEventListener('dragstart', native);
    el.addEventListener('click', click, true);
    return () => {
      press.current?.stop();
      el.removeEventListener('touchmove', touch);
      el.removeEventListener('contextmenu', native);
      el.removeEventListener('dragstart', native);
      el.removeEventListener('click', click, true);
    };
  }, []);

  const start = useCallback((from: number, e: ReactPointerEvent) => {
    if (e.button !== 0 || !e.isPrimary || press.current || !list.current) return;
    swallowClick.current = false;
    const pointer = e.pointerId;
    const x0 = e.clientX;
    const y0 = e.clientY;
    const flat = axis === 'x';
    let x = x0;
    let y = y0;
    let scroll0 = 0;
    let frame = 0;
    let boxes: { top: number; height: number }[] = [];
    let now: Drag | null = null;

    const update = () => {
      if (!now) return;
      const dy = flat ? x - x0 : y - y0 + window.scrollY - scroll0;
      now = { ...now, dy, to: dropIndex(boxes, from, dy) };
      setDrag(now);
    };
    const autoScroll = () => {
      const step = y < EDGE_PX ? -8 : y > window.innerHeight - EDGE_PX ? 8 : 0;
      if (step) {
        window.scrollBy(0, step);
        update();
      }
      frame = requestAnimationFrame(autoScroll);
    };
    const hold = setTimeout(() => {
      const rows = [...(list.current?.querySelectorAll<HTMLElement>('[data-reorder]') ?? [])];
      if (!rows[from] || !press.current) return;
      boxes = rows.map((r) => r.getBoundingClientRect()).map((r) => (flat ? { top: r.left, height: r.width } : { top: r.top, height: r.height }));
      scroll0 = window.scrollY;
      press.current.active = true;
      swallowClick.current = true;
      now = { from, to: from, dy: 0, height: flat && boxes[1] ? boxes[1].top - boxes[0]!.top : boxes[from]!.height, order: latest.current.order };
      setDrag(now);
      navigator.vibrate?.(12);
      if (!flat) frame = requestAnimationFrame(autoScroll);
    }, HOLD_MS);

    const stop = () => {
      clearTimeout(hold);
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      press.current = null;
    };
    const move = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      x = ev.clientX;
      y = ev.clientY;
      if (now) update();
      else if (Math.hypot(ev.clientX - x0, ev.clientY - y0) > SLOP_PX) stop();
    };
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      const end = now;
      stop();
      if (!end) return;
      const id = latest.current.ids[from];
      if (end.to === from || id === undefined) return setDrag(null);
      void latest.current.onMove(id, end.to).finally(() => setDrag(null));
    };
    const cancel = (ev: PointerEvent) => {
      if (ev.pointerId !== pointer) return;
      stop();
      setDrag(null);
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    press.current = { stop, active: false };
  }, [axis]);

  const row = (i: number): { 'data-reorder': true; style: CSSProperties; className: string; onPointerDown: (e: ReactPointerEvent) => void } => {
    // dès que la liste a son nouvel ordre, plus aucun décalage
    const d = drag && drag.order === order ? drag : null;
    let y = 0;
    if (d) {
      if (i === d.from) y = d.dy;
      else if (i > d.from && i <= d.to) y = -d.height;
      else if (i < d.from && i >= d.to) y = d.height;
    }
    return {
      'data-reorder': true,
      style: d ? { transform: axis === 'x' ? `translateX(${y}px)` : `translateY(${y}px)` } : {},
      className: `reorder${d ? (i === d.from ? ' held' : ' shifting') : ''}`,
      onPointerDown: (e) => {
        if ((e.target as HTMLElement).closest('[data-no-drag]')) return;
        start(i, e);
      },
    };
  };
  return { list, row, dragging: drag !== null, held: drag && { from: drag.from, to: drag.to } };
}
