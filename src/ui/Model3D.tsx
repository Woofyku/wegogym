import { t } from '../i18n';
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { coverColors, isPlain, outfitKey, type Outfit } from '../domain/outfit';
import { muscleOver, ORANGE } from '../domain/palette';
import { muscleLabel } from '../domain/format';
import type { Exercise, Muscle } from '../domain/types';
import type { ExercisePlayer, Framing } from '../player';
import { ExerciseImage, exerciseModel, studioImageUrl, studioView } from './components';
import { useCovered } from './lib/covered';
import { can3D, openPlayer } from './lib/player';
import { useStore } from './store';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Charge un modèle dans un canvas et le fait bouger, dans la tenue choisie.
 * Tant qu'il n'est pas prêt (ou s'il ne peut pas l'être : pas de WebGL, jamais ouvert avant de passer
 * hors ligne…), `ready` reste faux et la vignette reste affichée ; `failed` dit qu'il ne viendra pas.
 */
function useModel(canvas: RefObject<HTMLCanvasElement | null>, model: { clip: string; shares: readonly number[] } | null, { turn, outfit, back = false, off = false, framing, hidden, onDraw }: { turn: boolean; outfit: Outfit; back?: boolean; off?: boolean; framing?: Framing; hidden?: () => { top: number; bottom: number }; onDraw?: () => void }) {
  const player = useRef<ExercisePlayer | null>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'failed'>('wait');
  const [playing, setPlaying] = useState(true);
  const clip = model?.clip;
  const { palette } = useStore().data.settings;
  const worn = outfitKey(outfit);
  const accent = muscleOver(palette, coverColors(outfit));
  const latest = useRef({ outfit, accent });
  latest.current = { outfit, accent };
  const drawn = useRef(onDraw);
  drawn.current = onDraw;

  useEffect(() => {
    setState('wait');
    if (off || !model || !canvas.current) return;
    if (!can3D()) return setState('failed');
    let live = true;
    let dispose = () => {};
    // chargé à part : le reste de l'appli n'attend pas la 3D
    void openPlayer(canvas.current, { turn, back, framing, hidden, onDraw: () => drawn.current?.(), ...latest.current })
      .then(async (p) => {
        dispose = () => p.dispose();
        if (!live || !canvas.current) return dispose();
        // glisser de côté tourne le modèle, glisser vers le haut ou le bas fait défiler la page
        p['controls'].enableZoom = false;
        canvas.current.style.touchAction = 'pan-y';
        if (!(await p.load(model.clip, 'male', [...model.shares])) || !live) return;
        if (!turn) p.showEffort(); // la même pose que la vignette : elle se met à bouger sans saut
        if (still()) p.pause();
        player.current = p;
        setPlaying(!still());
        setState('ready');
      })
      .catch(() => live && setState('failed')); // la vignette reste en place
    return () => {
      live = false;
      player.current = null;
      dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip, off]);

  // changer d'habit ne recharge rien
  useEffect(() => {
    player.current?.dress(latest.current.outfit);
    player.current?.setColors(accent, null);
  }, [worn, accent]);

  const toggle = () => {
    if (playing) player.current?.pause();
    else player.current?.play();
    setPlaying(!playing);
  };
  return { clip, player, ready: state === 'ready', failed: state === 'failed', playing, toggle };
}

/** Vrai dès que l'élément approche de l'écran (`near`), et tant qu'il y est (`seen`). */
function useSeen(box: RefObject<HTMLElement | null>): { seen: boolean; near: boolean } {
  const [seen, setSeen] = useState(false);
  const [near, setNear] = useState(false);
  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) return;
    const watch = new IntersectionObserver((all) => {
      const on = all.at(-1)!.isIntersecting;
      setSeen(on);
      if (on) setNear(true);
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, [box]);
  return { seen, near };
}

/** Nom d'un muscle dans le catalogue 3D → muscle de l'appli. */
const MUSCLE: Record<string, Muscle> = {
  Back: 'lats', Chest: 'chest', Shoulders: 'side_delts', 'Front delts': 'front_delts', Traps: 'traps', Biceps: 'biceps', Triceps: 'triceps', Forearms: 'forearms',
  Core: 'abs', 'Lower back': 'lower_back', Glutes: 'glutes', Quads: 'quads', Hamstrings: 'hamstrings', Calves: 'calves', Adductors: 'adductors',
  'Upper Back': 'upper_back', Lats: 'lats', 'Front Delts': 'front_delts', 'Side Delts': 'side_delts', 'Rear Delts': 'rear_delts', 'Lower Back': 'lower_back', Abductors: 'abductors', Obliques: 'abs',
};

/** L'image toute faite : largeur sur hauteur, et la hauteur de la scène qu'elle montre. */
const RATIO = 780 / 744;
const span = (v: { height: number; width: number }): number => Math.max(v.height, v.width / RATIO);

/**
 * Le zoom studio : l'exo en mouvement, cadré sur les muscles qui travaillent.
 * L'image toute faite est là tout de suite, la 3D la remplace dès qu'elle est prête ; un exo créé à la main montre sa photo.
 * `labels` : le nom des muscles, accroché à la peau.
 */
export function Studio({ ex, labels = false, children }: { ex: Exercise; labels?: boolean; children?: ReactNode }) {
  const { data } = useStore();
  const canvas = useRef<HTMLCanvasElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const room = useRef<HTMLDivElement>(null);
  const own = ex.imageId !== null;
  const model = own ? null : exerciseModel(ex);
  const view = model && studioView(model.clip);
  const spots = useMemo(() => (labels && view && model ? view.muscles.map(([name, at], i) => ({ name, at, share: model.shares[i] ?? 0 })).filter((m) => m.at >= 0 && m.share > 0.1 && MUSCLE[m.name]).sort((a, b) => b.share - a.share).slice(0, 4) : []), [labels, view, model?.clip]);
  const hang = () => {
    const box = tags.current;
    const p = player.current;
    if (!box || !p) return;
    const { clientWidth: w, clientHeight: h } = box;
    const at = spots.map((m) => p.spot(m.at));
    // les étiquettes ne bougent pas : posées une fois de chaque côté, seul leur fil suit le muscle
    if (!box.dataset.set) {
      const order = at.map((s, i) => ({ i, x: (s?.x ?? 0.5) * w, y: (s?.y ?? 0.5) * h })).sort((a, b) => a.y - b.y);
      // l'image peut dépasser de l'écran sur les côtés : les étiquettes, jamais
      const edge = 14 + Math.max(0, (w - (box.closest('.studio')?.clientWidth ?? w)) / 2);
      const next = { left: 0, right: 0 };
      const half = Math.ceil(order.length / 2);
      const left = new Set([...order].sort((a, b) => a.x - b.x).slice(0, order.length === 1 ? (order[0]!.x < w / 2 ? 1 : 0) : half).map((o) => o.i));
      const after = { left: left.size, right: order.length - left.size };
      for (const o of order) {
        const side = left.has(o.i) ? 'left' : 'right';
        after[side]--; // on garde la place des suivantes
        const top = Math.max(next[side], Math.min(h * 0.86 - 32 - 48 * after[side], Math.max(80, o.y - (Math.abs(o.x - w / 2) < w * 0.3 ? 8 : 64))));
        next[side] = top + 48;
        const tag = box.children[o.i + 1] as HTMLElement;
        tag.style.top = `${top}px`;
        tag.style[side] = `${edge}px`;
      }
      box.dataset.set = '1';
    }
    at.forEach((s, i) => {
      const tag = box.children[i + 1] as HTMLElement;
      const [line, dot] = [...box.querySelectorAll<SVGElement>(`[data-i="${i}"]`)] as [SVGElement, SVGElement];
      const on = s?.front ?? false;
      for (const el of [line, dot]) el.style.opacity = on ? '1' : '0';
      if (!s) return;
      const x = tag.offsetLeft + tag.offsetWidth / 2 < w / 2 ? tag.offsetLeft + tag.offsetWidth : tag.offsetLeft;
      for (const [k, v] of Object.entries({ x1: x, y1: tag.offsetTop + tag.offsetHeight / 2, x2: s.x * w, y2: s.y * h })) line.setAttribute(k, String(v));
      dot.setAttribute('cx', String(s.x * w));
      dot.setAttribute('cy', String(s.y * h));
    });
  };
  const { clip, player, ready, failed, playing, toggle } = useModel(canvas, model, { turn: false, outfit: data.settings.outfit, off: own, framing: view ?? undefined, hidden: () => ({ top: room.current?.offsetTop ?? 0, bottom: canvas.current && room.current ? canvas.current.clientHeight - room.current.offsetTop - room.current.offsetHeight : 0 }), onDraw: spots.length > 0 ? hang : undefined });
  const covered = useCovered();
  useEffect(() => {
    if (!ready) return;
    if (playing && !covered) player.current?.play();
    else player.current?.pause();
  }, [ready, playing, covered, player]);
  const top = Math.max(0, ...spots.map((m) => m.share));
  // à l'arrêt, rien ne se redessine : les étiquettes se posent dès qu'elles sont là
  useLayoutEffect(() => {
    if (ready) hang();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, spots]);
  return (
    <div className={`studio${ready ? ' ready' : ''}${view ? '' : ' plain'}`}>
      <div className="lens">
        {/* la partie qu'aucun bouton ni panneau ne cache : tout l'exo y tient, en image comme en 3D */}
        <div className="room" ref={room} style={view ? ({ '--fh': span(view) / view.height, '--fw': (span(view) * RATIO) / view.width } as CSSProperties) : undefined}>
          {own || !model ? <ExerciseImage ex={ex} className="poster" /> : <StudioPoster ex={ex} clip={model.clip} lost={failed} />}
        </div>
        {clip && <canvas key={clip} ref={canvas} aria-hidden="true" />}
        {ready && spots.length > 0 && (
          <div className="tags" ref={tags}>
            <svg aria-hidden="true">{spots.map((m, i) => <g key={m.name} className={m.share === top ? 'main' : ''}><line data-i={i} /><circle data-i={i} r="5" /></g>)}</svg>
            {spots.map((m) => <span key={m.name} className={m.share === top ? 'main' : ''}>{m.name === 'Shoulders' ? t('Shoulders|muscle') : muscleLabel(MUSCLE[m.name]!)}</span>)}
          </div>
        )}
      </div>
      {ready && <button type="button" className="hit" aria-label={playing ? t('Pause animation') : t('Play animation')} onClick={toggle} />}
      {children}
    </div>
  );
}

/** Le zoom sans animation (liste des exos). */
export function StudioStill({ ex }: { ex: Exercise }) {
  const model = exerciseModel(ex);
  return model ? <StudioPoster ex={ex} clip={model.clip} lost /> : <ExerciseImage ex={ex} className="poster" />;
}

/** L'image du zoom. Dans une autre tenue ou un autre accent, elle ne ressemblerait pas à la figure : on attend la 3D, ou la vignette habillée si elle ne vient pas. */
function StudioPoster({ ex, clip, lost }: { ex: Exercise; clip: string; lost: boolean }) {
  const { outfit, palette } = useStore().data.settings;
  const [failed, setFailed] = useState(false);
  const same = isPlain(outfit) && muscleOver(palette, coverColors(outfit)) === ORANGE.muscle;
  if (!same && !lost) return null;
  if (failed || !same) return <ExerciseImage ex={ex} className="poster whole" />;
  return <img className="poster" src={studioImageUrl(clip)} alt="" decoding="async" onError={() => setFailed(true)} />;
}

/**
 * L'exo en mouvement, vu de face fixe (accueil). Toucher la figure l'arrête ou la relance.
 * Elle n'est chargée qu'en arrivant à l'écran, s'arrête dès qu'elle en sort ou qu'une feuille la couvre, et reste une image
 * si le téléphone demande moins d'animations.
 */
export function LiveModel({ ex }: { ex: Exercise }) {
  const { data } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { seen, near } = useSeen(box);
  const own = ex.imageId !== null;
  const { clip, player, ready, playing, toggle } = useModel(canvas, exerciseModel(ex), { turn: false, outfit: data.settings.outfit, off: own || still() || !near });

  const covered = useCovered();
  useEffect(() => {
    if (!ready) return;
    if (seen && playing && !covered) player.current?.play();
    else player.current?.pause();
  }, [ready, seen, playing, covered, player]);

  return (
    <div ref={box} className={`figure${ready ? ' ready' : ''}`}>
      <ExerciseImage ex={ex} className="poster" />
      {!own && clip && <canvas key={clip} ref={canvas} aria-hidden="true" />}
      {ready && <button type="button" aria-label={`${playing ? t('Pause animation') : t('Play animation')}, ${ex.name}`} onClick={toggle} />}
    </div>
  );
}

/** Le corps debout, de face et de dos, muscles colorés de 0 à 1 (ordre d'ALL_MUSCLES). Sans 3D : `fallback`. */
export function BodyMap({ work, label, fallback }: { work: readonly number[]; label: string; fallback: ReactNode }) {
  const { data } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { near } = useSeen(box);
  const { player, ready, failed } = useModel(canvas, { clip: 'body', shares: work }, { turn: false, back: true, outfit: data.settings.outfit, off: !near });
  const key = work.join();
  useEffect(() => {
    if (!ready) return;
    player.current?.pause(); // une pose immobile : rien à redessiner
    player.current?.work([...work]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ready, key]);
  if (failed || !can3D()) return <>{fallback}</>;
  return (
    <div ref={box} className={`body-map${ready ? ' ready' : ''}`} role="img" aria-label={label}>
      <canvas ref={canvas} aria-hidden="true" />
    </div>
  );
}

/** Le mannequin seul, qui tourne : pour l'habiller. */
export function Mannequin({ outfit }: { outfit: Outfit }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { ready, failed } = useModel(canvas, { clip: 'body', shares: [] }, { turn: true, outfit });
  return (
    <div className={`mannequin${ready ? ' ready' : ''}`}>
      {failed ? <p className="muted">{t('3D is not available on this device.')}</p> : <canvas ref={canvas} aria-hidden="true" />}
    </div>
  );
}
