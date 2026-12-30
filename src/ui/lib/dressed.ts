import { useEffect, useRef, useState, type RefObject } from 'react';
import { coverColors, isPlain, outfitKey, type Outfit } from '../../domain/outfit';
import { muscleOver, ORANGE, type Palette } from '../../domain/palette';
import type { ExercisePlayer } from '../../player';
import { can3D, openPlayer } from './player';

/**
 * Vignettes du mannequin habillé, muscles à la couleur de l'accent. Celles livrées avec l'appli montrent le modèle
 * d'origine, muscles orange : dès qu'une tenue ou un autre accent est choisi, le téléphone photographie lui-même les exos affichés, un par un, et garde les images.
 */
interface Model { clip: string; shares: number[] }
interface Style { outfit: Outfit; accent: string }

const STORE = 'outfit-v2';
const SIZE = 480;
const ready = new Map<string, string>();
const wanted = new Map<string, { model: Model; style: Style; tell: Set<(url: string | null) => void> }>();
let player: Promise<ExercisePlayer> | null = null;
let busy = false;

const nameOf = (key: string, clip: string): string => `${key}/${clip}`;
const address = (name: string): string => new URL(`${import.meta.env.BASE_URL}outfit/${name}`, window.location.href).href;
const open = async (): Promise<Cache | null> => ('caches' in window ? caches.open(STORE).catch(() => null) : null);

function remember(name: string, blob: Blob): string {
  const url = URL.createObjectURL(blob);
  ready.set(name, url);
  return url;
}

async function stored(name: string): Promise<string | null> {
  const hit = await (await open())?.match(address(name)).catch(() => undefined);
  return hit ? remember(name, await hit.blob()) : null;
}

/** Garde l'image, et jette celles des tenues d'avant. */
async function keep(name: string, blob: Blob): Promise<void> {
  const cache = await open();
  if (!cache) return;
  const mine = address(name.slice(0, name.indexOf('/') + 1));
  for (const old of await cache.keys()) if (!old.url.startsWith(mine)) await cache.delete(old);
  await cache.put(address(name), new Response(blob, { headers: { 'content-type': blob.type } }));
}

async function photograph({ clip, shares }: Model, { outfit, accent }: Style): Promise<Blob | null> {
  player ??= openPlayer(document.createElement('canvas'), { turn: false, outfit, accent });
  const p = await player;
  p.pause();
  p.dress(outfit);
  p.setColors(accent, null);
  if (!(await p.load(clip, 'male', shares))) return null;
  p.showEffort();
  return p.picture(SIZE);
}

const breathe = (): Promise<void> => new Promise((done) => ('requestIdleCallback' in window ? requestIdleCallback(() => done(), { timeout: 400 }) : setTimeout(done, 30)));

async function work(): Promise<void> {
  if (busy) return;
  busy = true;
  for (let next = [...wanted].at(-1); next; next = [...wanted].at(-1)) {
    const [name, { model, style, tell }] = next; // la dernière demandée d'abord : c'est celle qu'on regarde
    const blob = await photograph(model, style).catch(() => null); // hors ligne, sans 3D : la vignette d'origine reste
    wanted.delete(name);
    const url = blob && remember(name, blob);
    for (const f of tell) f(url);
    if (blob) await keep(name, blob).catch(() => undefined);
    await breathe();
  }
  busy = false;
  // rien d'autre à faire : on rend la carte graphique
  const done = player;
  player = null;
  await done?.then((p) => p.dispose()).catch(() => undefined);
}

function ask(name: string, model: Model, style: Style, tell: (url: string | null) => void): () => void {
  const job = wanted.get(name) ?? { model, style, tell: new Set() };
  job.tell.add(tell);
  wanted.set(name, job);
  void work();
  return () => {
    job.tell.delete(tell);
    if (job.tell.size === 0) wanted.delete(name); // plus personne ne la regarde
  };
}

/** Image de l'exo dans la tenue et l'accent choisis ; null tant qu'elle n'existe pas (ou si celle de l'appli convient). */
export function useDressed(model: Model | null, { outfit, palette }: { outfit: Outfit; palette: Palette }): { url: string | null; looking: boolean; ref: RefObject<HTMLImageElement | null> } {
  const ref = useRef<HTMLImageElement>(null);
  const accent = muscleOver(palette, coverColors(outfit));
  const shipped = accent === ORANGE.muscle;
  const name = model && !(shipped && isPlain(outfit)) && can3D() ? nameOf(`${outfitKey(outfit)}${shipped ? '' : `_${accent.slice(1)}`}`, model.clip) : null;
  const [found, setFound] = useState<{ name: string; url: string | null } | null>(null);
  const known = name ? (ready.get(name) ?? null) : null;

  useEffect(() => {
    if (!name || !model || known || !ref.current) return;
    let live = true;
    let stop = (): void => {};
    const tell = (url: string | null): void => { if (live) setFound({ name, url }); };
    const watch = new IntersectionObserver((all) => {
      if (!all.at(-1)!.isIntersecting) return;
      watch.disconnect();
      void stored(name).then((url) => {
        tell(url);
        if (live && !url) stop = ask(name, model, { outfit, accent }, tell);
      });
    }, { rootMargin: '160px' });
    watch.observe(ref.current);
    return () => {
      live = false;
      watch.disconnect();
      stop();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [name, known]);

  const mine = found?.name === name ? found : null;
  return { url: known ?? mine?.url ?? null, looking: name !== null && !known && !mine, ref };
}
