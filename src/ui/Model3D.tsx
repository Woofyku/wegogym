import { t } from '../i18n';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { coverColors, outfitKey, type Outfit } from '../domain/outfit';
import { muscleOver } from '../domain/palette';
import type { Exercise } from '../domain/types';
import type { ExercisePlayer } from '../player';
import { ExerciseImage, exerciseImageUrl, exerciseModel } from './components';
import { Icon } from './icons';
import { can3D, openPlayer } from './lib/player';
import { href } from './router';
import { useStore } from './store';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Charge un modèle dans un canvas et le fait bouger, dans la tenue choisie.
 * Tant qu'il n'est pas prêt (ou s'il ne peut pas l'être : pas de WebGL, jamais ouvert avant de passer
 * hors ligne…), `ready` reste faux et la vignette reste affichée ; `failed` dit qu'il ne viendra pas.
 */
function useModel(canvas: RefObject<HTMLCanvasElement | null>, model: { clip: string; shares: readonly number[] } | null, { turn, outfit, back = false, off = false }: { turn: boolean; outfit: Outfit; back?: boolean; off?: boolean }) {
  const player = useRef<ExercisePlayer | null>(null);
  const [state, setState] = useState<'wait' | 'ready' | 'failed'>('wait');
  const [playing, setPlaying] = useState(true);
  const clip = model?.clip;
  const { palette } = useStore().data.settings;
  const worn = outfitKey(outfit);
  const accent = muscleOver(palette, coverColors(outfit));
  const latest = useRef({ outfit, accent });
  latest.current = { outfit, accent };

  useEffect(() => {
    setState('wait');
    if (off || !model || !canvas.current) return;
    if (!can3D()) return setState('failed');
    let live = true;
    let dispose = () => {};
    // chargé à part : le reste de l'appli n'attend pas la 3D
    void openPlayer(canvas.current, { turn, back, ...latest.current })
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

/** Mouvement de l'exo en 3D, muscles colorés selon leur part de travail ; on le tourne du doigt. */
export function Model3D({ ex }: { ex: Exercise }) {
  const { data } = useStore();
  const canvas = useRef<HTMLCanvasElement>(null);
  const { clip, ready, playing, toggle } = useModel(canvas, exerciseModel(ex), { turn: true, outfit: data.settings.outfit });
  if (!clip || !exerciseImageUrl(ex)) return null;
  return (
    <div className={`model${ready ? ' ready' : ''}`}>
      <ExerciseImage ex={{ ...ex, imageId: null }} className="poster" alt={t('{0} illustration', ex.name)} />
      <canvas key={clip} ref={canvas} aria-hidden="true" />
      {ready && <a className="icon-btn wear" href={href('outfit')} aria-label={t('My character')}><Icon name="shirt" size={18} /></a>}
      {ready && <button type="button" className="icon-btn" aria-label={playing ? t('Pause animation') : t('Play animation')} onClick={toggle}><Icon name={playing ? 'pause' : 'play'} size={18} /></button>}
    </div>
  );
}

/**
 * L'exo en mouvement, vu de face fixe (accueil). Toucher la figure l'arrête ou la relance.
 * Elle n'est chargée qu'en arrivant à l'écran, s'arrête dès qu'elle en sort, et reste une image
 * si le téléphone demande moins d'animations.
 */
export function LiveModel({ ex }: { ex: Exercise }) {
  const { data } = useStore();
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const { seen, near } = useSeen(box);
  const own = ex.imageId !== null;
  const { clip, player, ready, playing, toggle } = useModel(canvas, exerciseModel(ex), { turn: false, outfit: data.settings.outfit, off: own || still() || !near });

  useEffect(() => {
    if (!ready) return;
    if (seen && playing) player.current?.play();
    else player.current?.pause();
  }, [ready, seen, playing, player]);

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
