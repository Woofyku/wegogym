import { t } from '../i18n';
import { useEffect, useRef, useState } from 'react';
import type { Exercise } from '../domain/types';
import { exerciseImageUrl, exerciseModel } from './components';
import { Icon } from './icons';

const still = (): boolean => matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Mouvement de l'exo en 3D, muscles colorés selon leur part de travail ; on le tourne du doigt.
 * La vignette reste affichée tant que le modèle n'est pas prêt (ou s'il ne peut pas l'être :
 * pas de WebGL, jamais ouvert avant de passer hors ligne…).
 */
export function Model3D({ ex }: { ex: Exercise }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const player = useRef<{ play(): void; pause(): void } | null>(null);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const model = exerciseModel(ex);
  const clip = model?.clip;

  useEffect(() => {
    setReady(false);
    if (!model || !canvas.current || !('WebGL2RenderingContext' in window)) return;
    let live = true;
    let dispose = () => {};
    // chargé seulement quand on ouvre une fiche : le reste de l'appli n'attend pas la 3D
    void import('../player')
      .then(async ({ ExercisePlayer }) => {
        if (!live || !canvas.current) return;
        const accent = getComputedStyle(document.documentElement).getPropertyValue('--muscle').trim();
        const p = new ExercisePlayer(canvas.current, { data: `${import.meta.env.BASE_URL}models`, accent });
        dispose = () => p.dispose();
        // glisser de côté tourne le modèle, glisser vers le haut ou le bas fait défiler la page
        p['controls'].enableZoom = false;
        canvas.current.style.touchAction = 'pan-y';
        if (!(await p.load(model.clip, 'male', model.shares)) || !live) return;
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
  }, [clip]);

  const poster = exerciseImageUrl(ex);
  if (!model || !poster) return null;
  const toggle = () => {
    if (playing) player.current?.pause();
    else player.current?.play();
    setPlaying(!playing);
  };
  return (
    <div className={`model${ready ? ' ready' : ''}`}>
      <img src={poster} alt={t('{0} illustration', ex.name)} decoding="async" />
      <canvas key={clip} ref={canvas} aria-hidden="true" />
      {ready && <button type="button" className="icon-btn" aria-label={playing ? t('Pause animation') : t('Play animation')} onClick={toggle}><Icon name={playing ? 'pause' : 'play'} size={18} /></button>}
    </div>
  );
}
