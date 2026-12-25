import { t, type Key } from '../i18n';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { formatSetParts } from '../domain/format';
import type { Exercise, SetEntry } from '../domain/types';
import { Icon } from './icons';
import { useDressed } from './lib/dressed';
import { href } from './router';
import models from './models.json';
import { useStore } from './store';

/* ------------------------------------------------------------ illustrations */

/** Exo de la bibliothèque → modèle 3D et part de travail de chaque muscle (généré par scripts/build-models.mjs). */
const MODELS = models as Record<string, { clip: string; shares: number[] }>;

export function exerciseModel(ex: Pick<Exercise, 'libraryId'>): { clip: string; shares: number[] } | null {
  return ex.libraryId ? (MODELS[ex.libraryId.replace(/^lib-/, '')] ?? null) : null;
}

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

export function ExerciseImage({ ex, hero = false, className, alt }: { ex: Exercise; hero?: boolean; className?: string; alt?: string }) {
  const { data } = useStore();
  const own = useUserImage(ex.imageId);
  const dressed = useDressed(ex.imageId ? null : exerciseModel(ex), data.settings.outfit);
  const src = own ?? dressed.url ?? exerciseImageUrl(ex);
  const cls = className ?? (hero ? 'hero-img' : 'thumb');
  if (!src) return hero || className ? null : <div className={`${cls} ph`} aria-hidden="true">{initials(ex.name)}</div>;
  // le temps de savoir si l'image habillée existe déjà, on ne montre pas l'autre
  return <img ref={dressed.ref} className={cls} style={dressed.looking ? { opacity: 0 } : undefined} src={src} alt={alt ?? (hero ? t('{0} illustration', ex.name) : '')} loading="lazy" decoding="async" />;
}

/* ------------------------------------------------------------------- séries */

/** Un « + » seul vient des carnets (ancien poids poulie) : il est gardé dans les données mais jamais affiché. */
export const visibleNote = (note: string | null): string | null => (note && !/^[+\s]+$/.test(note) ? note : null);

/** « 12 × 45 » : reps en encre, poids large et violet. Seule, une valeur garde son unité. */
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

/** `focusField` : false quand ouvrir le clavier tout de suite gênerait. */
export function Sheet({ title, onClose, children, focusField = true }: { title: string; onClose: () => void; children: ReactNode; focusField?: boolean }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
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
    <div className="scrim" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby={id} ref={ref} tabIndex={-1}>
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

export function TopBar({ title, left, right }: { title?: string; left?: ReactNode; right?: ReactNode }) {
  return (
    <div className="topbar">
      <div style={{ minWidth: 44 }}>{left}</div>
      {title && <h1>{title}</h1>}
      <div style={{ minWidth: 44, display: 'flex', justifyContent: 'flex-end' }}>{right}</div>
    </div>
  );
}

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
        {TABS.map((tab) => (
          <a key={tab.label} href={href(...tab.to)} aria-current={(tab.to[0] ?? '') === current ? 'page' : undefined}>
            <Icon name={tab.icon} />
            {t(tab.label)}
          </a>
        ))}
      </div>
    </nav>
  );
}

export function Empty({ children }: { children: ReactNode }) {
  return <div className="empty">{children}</div>;
}
