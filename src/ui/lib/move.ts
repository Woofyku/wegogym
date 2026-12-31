/**
 * Passer d'un écran à l'autre. L'image d'un exo qu'on touche grandit jusqu'à sa fiche, et y retourne quand on revient.
 * Sans l'API du navigateur, ou si le téléphone demande moins d'animations, l'écran change d'un coup.
 * Seule l'image est animée par-dessus : le reste de l'écran, affiché tout de suite, répond déjà au doigt.
 */
const TABS = ['', 'playlists', 'exercises', 'history'];
const isTab = (path: readonly string[]): boolean => path.length < 2 && TABS.includes(path[0] ?? '');
const exerciseOf = (path: readonly string[]): string | null => (path[0] === 'exercises' && path[1] ? path[1] : null);

const link = (id: string): string => `a[href="#/exercises/${CSS.escape(encodeURIComponent(id))}"]`;
/** L'image de cet exo sur l'écran, si on la voit. */
function pictureOf(id: string, touched: Element | null): HTMLElement | null {
  const links = touched?.isConnected && touched.matches(link(id)) ? [touched] : [...document.querySelectorAll(link(id))];
  for (const a of links) {
    const el = a.querySelector<HTMLElement>('.pic, img.thumb');
    const box = el?.getBoundingClientRect();
    if (el && box && box.width > 0 && box.bottom > 0 && box.top < window.innerHeight) return el;
  }
  return null;
}

let touched: Element | null = null;
if (typeof document !== 'undefined') document.addEventListener('click', (e) => { touched = e.target instanceof Element ? e.target.closest('a') : null; }, true);

export function move(from: readonly string[], to: readonly string[], backwards: boolean, show: () => void): void {
  if (document.hidden || matchMedia('(prefers-reduced-motion: reduce)').matches) return show();
  const named: HTMLElement[] = [];
  const name = (el: HTMLElement | null, as: string): boolean => {
    if (!el) return false;
    el.style.viewTransitionName = as;
    named.push(el);
    return true;
  };
  const unname = (): void => {
    for (const el of named.splice(0)) el.style.viewTransitionName = '';
  };
  const studio = (): HTMLElement | null => document.querySelector<HTMLElement>('.screen.flat > .studio');
  const [into, outOf] = [exerciseOf(to), exerciseOf(from)];
  const root = document.documentElement;
  // la fiche ne rétrécit vers sa vignette que si elle est encore en haut de l'écran
  const grows = into !== null && outOf === null && !!document.startViewTransition && name(pictureOf(into, touched), 'exo');
  const shrinks = into === null && outOf !== null && window.scrollY < 200 && !!document.startViewTransition && name(studio(), 'exo');
  root.dataset.move = grows ? 'grow' : shrinks ? 'shrink' : isTab(from) && isTab(to) ? 'tab' : backwards ? 'back' : 'on';
  if (!grows && !shrinks) return show();
  const t = document.startViewTransition(() => {
    unname();
    show();
    if (grows && name(studio(), 'exo')) name(document.querySelector('.screen.flat > .board'), 'board');
    if (shrinks) name(pictureOf(outOf, null), 'exo');
  });
  t.ready.catch(() => undefined); // interrompue par la suivante : rien à faire
  void t.finished.catch(() => undefined).then(() => unname());
}
