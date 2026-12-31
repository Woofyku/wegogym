import type { KeyboardEvent } from 'react';
import type { Heat } from '../domain/body-heat';
import { ALL_ZONES, ZONES, type Zone } from '../domain/pick-muscles';
import { ALL_MUSCLES } from '../domain/stats';
import type { Muscle } from '../domain/types';
import map from './body-map.json';
import lines from './body-lines.webp';

const [W, H] = map.box as [number, number];
const PATHS = map.muscles as Record<Muscle, string>;

/** Le corps à plat, de face et de dos : chaque muscle prend l'accent, plus ou moins fort (scripts/build-body-map.py). */
export function FlatBody({ heat, label }: { heat: Heat; label: string }) {
  return (
    <svg className="flat-body" viewBox={`0 0 ${W} ${H}`} role="img" aria-label={label}>
      <path className="skin" d={map.body} />
      {ALL_MUSCLES.map((m) => <path key={m} className="muscle" d={PATHS[m]} style={{ opacity: heat[m] ?? 0 }} />)}
      <image href={lines} width={W} height={H} />
    </svg>
  );
}

/** Le même corps, à toucher : chaque zone est un bouton, plus large que le muscle pour le doigt. */
export function BodyPicker({ label, picked, nameOf, onPick }: { label: string; picked: readonly Zone[]; nameOf: (z: Zone) => string; onPick: (z: Zone) => void }) {
  const key = (z: Zone) => (e: KeyboardEvent) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    e.preventDefault();
    onPick(z);
  };
  return (
    <svg className="flat-body pick" viewBox={`0 0 ${W} ${H}`} role="group" aria-label={label}>
      <path className="skin" d={map.body} />
      {ALL_ZONES.map((z) => <path key={z} className="muscle" d={ZONES[z].map((m) => PATHS[m]).join('')} style={{ opacity: picked.includes(z) ? 1 : 0 }} />)}
      <image href={lines} width={W} height={H} />
      {ALL_ZONES.map((z) => (
        <path key={z} className="hit wide" d={ZONES[z].map((m) => PATHS[m]).join('')} role="button" tabIndex={0} aria-pressed={picked.includes(z)} aria-label={nameOf(z)} onClick={() => onPick(z)} onKeyDown={key(z)} />
      ))}
      {/* le muscle touché pile gagne sur la marge de son voisin */}
      {ALL_ZONES.map((z) => <path key={z} className="hit" d={ZONES[z].map((m) => PATHS[m]).join('')} aria-hidden="true" onClick={() => onPick(z)} />)}
    </svg>
  );
}
