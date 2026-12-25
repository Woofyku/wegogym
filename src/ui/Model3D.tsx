import { t } from '../i18n';
import { useEffect, useRef, useState, type RefObject } from 'react';
import type { Exercise } from '../domain/types';
import { ExerciseImage, exerciseImageUrl, exerciseModel } from './components';
import { Icon } from './icons';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Charge le modèle d'un exo dans un canvas et le fait bouger.
 * Tant qu'il n'est pas prêt (ou s'il ne peut pas l'être : pas de WebGL, jamais ouvert avant de passer
 * hors ligne…), `ready` reste faux et la vignette reste affichée.
 */
function useModel(canvas: RefObject<HTMLCanvasElement | null>, ex: Exercise, { turn, off = false }: { turn: boolean; off?: boolean }) {
  const player = useRef<{ play(): void; pause(): void } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const model = exerciseModel(ex);
  const clip = model?.clip;

  useEffect(() => {
    setReady(false);
    if (off || !model || !canvas.current || !('WebGL2RenderingContext' in window)) return;
    let live = true;
    let dispose = () => {};
    // chargé à part : le reste de l'appli n'attend pas la 3D
    void import('../player')
      .then(async ({ ExercisePlayer }) => {
        if (!live || !canvas.current) return;
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--muscle').trim();
        const p = new ExercisePlayer(canvas.current, { data: `${import.meta.env.BASE_URL}models`, accent, turn });
        dispose = () => p.dispose();
        // glisser de côté tourne le modèle, glisser vers le haut ou le bas fait défiler la page
        p['controls'].enableZoom = false;
        canvas.current.style.touchAction = 'pan-y';
        if (!(await p.load(model.clip, 'male', model.shares)) || !live) return;
        if (!turn) p.showEffort(); // la même pose que la vignette : elle se met à bouger sans saut
        if (still()) p.pause();
        player.current = p;
        setPlaying(!still());
        setReady(true);
      })
      .catch(() => undefined); // la vignette reste en place
    return () => {
      live = false;
      player.current = null;
      dispose();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clip, off]);

  const toggle = () => {
    if (playing) player.current?.pause();
    else player.current?.play();
    setPlaying(!playing);
  };
  return { clip, player, ready, playing, toggle };
}

/** Mouvement de l'exo en 3D, muscles colorés selon leur part de travail ; on le tourne du doigt. */
export function Model3D({ ex }: { ex: Exercise }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const { clip, ready, playing, toggle } = useModel(canvas, ex, { turn: true });
  const poster = exerciseImageUrl(ex);
  if (!clip || !poster) return null;
  return (
    <div className={`model${ready ? ' ready' : ''}`}>
      <img src={poster} alt={t('{0} illustration', ex.name)} decoding="async" />
      <canvas key={clip} ref={canvas} aria-hidden="true" />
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
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [seen, setSeen] = useState(false);
  const [near, setNear] = useState(false);
  const own = ex.imageId !== null;
  const { clip, player, ready, playing, toggle } = useModel(canvas, ex, { turn: false, off: own || still() || !near });

  useEffect(() => {
    if (!box.current || !('IntersectionObserver' in window)) return;
    const watch = new IntersectionObserver((all) => {
      const on = all.at(-1)!.isIntersecting;
      setSeen(on);
      if (on) setNear(true);
    });
    watch.observe(box.current);
    return () => watch.disconnect();
  }, []);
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
