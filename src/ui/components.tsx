import { t, type Key } from '../i18n';
import { Fragment, useEffect, useId, useRef, useState, type CSSProperties, type ReactNode, type RefObject } from 'react';
import { formatSetParts } from '../domain/format';
import type { Exercise, SetEntry } from '../domain/types';
import { cover } from './lib/covered';
import { Icon } from './icons';
import { useDressed } from './lib/dressed';
import { href } from './router';
import models from './models.json';
import studio from './studio.json';
import { useStore } from './store';

/* ------------------------------------------------------------ illustrations */

/** Exo de la bibliothèque → modèle 3D et part de travail de chaque muscle (généré par scripts/build-models.mjs). */
const MODELS = models as Record<string, { clip: string; shares: number[] }>;

export function exerciseModel(ex: Pick<Exercise, 'libraryId'>): { clip: string; shares: number[] } | null {
  return ex.libraryId ? (MODELS[ex.libraryId.replace(/^lib-/, '')] ?? null) : null;
}

/** Zoom studio : où poser la caméra pour voir travailler les muscles (généré par scripts/build-studio.mjs). */
export interface StudioView { center: [number, number, number]; from: [number, number, number]; height: number; width: number; /** Nom du muscle dans le catalogue, et un point de la peau où accrocher ce nom (-1 : on ne le voit pas d'ici). */ muscles: [string, number][] }
const STUDIO = studio as unknown as Record<string, StudioView>;
export const studioView = (clip: string): StudioView | null => STUDIO[clip] ?? null;
export const studioImageUrl = (clip: string): string => `${import.meta.env.BASE_URL}exercises/studio/${clip}.webp`;

/** Vignette du modèle 3D d'un exo de la bibliothèque (null s'il n'en a pas). */
export function exerciseImageUrl(ex: Pick<Exercise, 'libraryId'>): string | null {
  const m = exerciseModel(ex);
  return m && `${import.meta.env.BASE_URL}exercises/${m.clip}.webp`;
}

/** Image ajoutée à la main par l'utilisateur (table `media`), sous forme d'URL locale. */
export function useUserImage(imageId: string | null): string | null {
  const { repo } = useStore();
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!imageId) {
      setUrl(null);
      return;
    }
    let made: string | null = null;
    let live = true;
    void repo.getImage(imageId).then((row) => {
      if (!live || !row) return;
      made = URL.createObjectURL(new Blob([row.data.slice()], { type: row.mime }));
      setUrl(made);
    });
    return () => {
      live = false;
      if (made) URL.revokeObjectURL(made);
    };
  }, [repo, imageId]);
  return url;
}

const initials = (name: string): string => name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('');

export function ExerciseImage({ ex, className, alt }: { ex: Exercise; className?: string; alt?: string }) {
  const { data } = useStore();
  const own = useUserImage(ex.imageId);
  const dressed = useDressed(ex.imageId ? null : exerciseModel(ex), data.settings);
  const src = own ?? dressed.url ?? exerciseImageUrl(ex);
  const cls = className ?? 'thumb';
  if (!src) return className ? null : <div className={`${cls} ph`} aria-hidden="true">{initials(ex.name)}</div>;
  // le temps de savoir si l'image habillée existe déjà, on ne montre pas l'autre
  return <img ref={dressed.ref} className={cls} style={dressed.looking ? { opacity: 0 } : undefined} src={src} alt={alt ?? ''} loading="lazy" decoding="async" />;
}

/* ------------------------------------------------------------------- séries */

/** Un « + » seul vient des carnets (ancien poids poulie) : il est gardé dans les données mais jamais affiché. */
export const visibleNote = (note: string | null): string | null => (note && !/^[+\s]+$/.test(note) ? note : null);

/** « 12 × 45 » : reps puis poids. Seule, une valeur garde son unité. */
export function RepsWeight({ s }: { s: Pick<SetEntry, 'reps' | 'repsMax' | 'approx' | 'weight' | 'kind' | 'drop' | 'tags' | 'note'> }) {
  const p = formatSetParts(s as SetEntry);
  return (
    <span className="ref-set">
      {p.reps && <span className="reps">{p.reps}{!p.weight && <small> {t('reps')}</small>}</span>}
      {p.reps && p.weight && <small>×</small>}
      {p.weight && <span className="wt">{p.weight}{!p.reps && <small> {t('kg')}</small>}</span>}
    </span>
  );
}

/* --------------------------------------------------------------- segments */

export function Segments({ total, on, label, thick = false }: { total: number; on: number; label: string; thick?: boolean }) {
  return (
    <div className={`seg${thick ? ' thick' : ''}`} role="img" aria-label={label}>
      {Array.from({ length: total }, (_, i) => (
        <i key={i} className={i < on ? 'on' : ''} />
      ))}
    </div>
  );
}

/* ----------------------------------------------------------------- feuille */

/** La place que laisse le clavier du téléphone : il recouvre la page sans la réduire, la feuille se range donc au-dessus. */
function useKeyboardRoom(sheet: RefObject<HTMLElement | null>): CSSProperties | undefined {
  const [room, setRoom] = useState<CSSProperties>();
  useEffect(() => {
    const view = window.visualViewport;
    if (!view) return;
    const fit = (): void => {
      const hidden = window.innerHeight - view.height;
      // un zoom à deux doigts réduit aussi la vue : ce n'est pas un clavier
      setRoom(view.scale > 1.01 || hidden < 80 ? undefined : { paddingTop: view.offsetTop, paddingBottom: Math.max(0, hidden - view.offsetTop) });
    };
    fit();
    view.addEventListener('resize', fit);
    view.addEventListener('scroll', fit);
    return () => {
      view.removeEventListener('resize', fit);
      view.removeEventListener('scroll', fit);
    };
  }, []);
  useEffect(() => {
    const field = document.activeElement;
    if (room && field && sheet.current?.contains(field)) field.scrollIntoView?.({ block: 'nearest' });
  }, [room, sheet]);
  return room;
}

/** `focusField` : false quand ouvrir le clavier tout de suite gênerait. */
export function Sheet({ title, onClose, children, focusField = true, tall = false }: { title: string; onClose: () => void; children: ReactNode; focusField?: boolean; /** Toute la hauteur, calée en haut : pour une liste où l'on cherche. */ tall?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const room = useKeyboardRoom(ref);
  useEffect(cover, []);
  useEffect(() => {
    const prev = document.activeElement as HTMLElement | null;
    (focusField ? ref.current?.querySelector<HTMLElement>('input, textarea, select:not(.kind)') : ref.current)?.focus();
    const key = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    window.addEventListener('keydown', key);
    return () => {
      window.removeEventListener('keydown', key);
      // on rend le focus au déclencheur seulement s'il est perdu : si un champ de l'écran (ex. la série qu'on vient d'ajouter) l'a pris, on le laisse
      if (!document.activeElement || document.activeElement === document.body) prev?.focus?.();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <div className="scrim" style={room} onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className={`sheet${tall ? ' tall' : ''}`} role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
        <div className="grip" aria-hidden="true" />
        <div className="sheet-head">
          <h2 id={id}>{title}</h2>
          <button type="button" className="icon-btn plain" aria-label={t('Close')} onClick={onClose}>
            <Icon name="close" />
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

export function ConfirmSheet({ title, text, confirm, danger = true, keep, onConfirm, onClose }: { title: string; text: string; confirm: string; danger?: boolean; /** Texte du bouton qui ne fait rien, quand « Annuler » prêterait à confusion. */ keep?: string; onConfirm: () => void; onClose: () => void }) {
  return (
    <Sheet title={title} onClose={onClose}>
      <p className="muted" style={{ margin: 0 }}>{text}</p>
      <button type="button" className={`btn big ${danger ? 'danger' : 'primary'}`} onClick={onConfirm}>{confirm}</button>
      <button type="button" className="btn big ghost" onClick={onClose}>{keep ?? t('Cancel')}</button>
    </Sheet>
  );
}

/* ------------------------------------------------------------------ divers */

export function BackButton({ to }: { to: string }) {
  return (
    <a className="icon-btn" href={to} aria-label={t('Back')}>
      <Icon name="back" />
    </a>
  );
}

export function Toasts() {
  const { toasts } = useStore();
  return (
    <div aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast${t.error ? ' err' : ''}`} role={t.error ? 'alert' : 'status'}>{t.text}</div>
      ))}
    </div>
  );
}

const TABS: { to: string[]; label: Key; icon: string }[] = [
  { to: [], label: 'Home', icon: 'home' },
  { to: ['playlists'], label: 'Playlists', icon: 'list' },
  { to: ['exercises'], label: 'Exercises', icon: 'dumbbell' },
  { to: ['history'], label: 'History', icon: 'clock' },
];

export function BottomNav({ current }: { current: string }) {
  return (
    <nav className="nav" aria-label={t('Main')}>
      <div className="nav-inner">
        {TABS.map((tab, i) => (
          <Fragment key={tab.label}>
            {i === 2 && <a className="go" href={href('start')}><Icon name="play" />{t('Start workout')}</a>}
            <a href={href(...tab.to)} aria-current={(tab.to[0] ?? '') === current ? 'page' : undefined}>
              <Icon name={tab.icon} />
              {t(tab.label)}
            </a>
          </Fragment>
        ))}
      </div>
    </nav>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
