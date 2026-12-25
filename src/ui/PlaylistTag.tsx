import { t, type Key } from '../i18n';
import { PLAYLIST_COLORS, playlistOf } from '../domain/playlist-editor';
import type { PlaylistColor, Session } from '../domain/types';
import { useStore } from './store';

const LABEL = { violet: 'Violet', blue: 'Blue', turquoise: 'Turquoise', green: 'Green', yellow: 'Yellow', orange: 'Orange', pink: 'Pink' } as const satisfies Record<PlaylistColor, Key>;

/** La couleur d'une playlist, dessinée comme un disque vu de profil (ceux du logo). Toujours à côté du nom, jamais seule. */
export const Plate = ({ color }: { color: PlaylistColor | null | undefined }) => (color ? <i className={`plate c-${color}`} aria-hidden="true" /> : null);

/** La même, à partir de la playlist d'une séance. */
export function PlateOf({ session }: { session: Pick<Session, 'id' | 'playlistId' | 'source'> }) {
  const { data } = useStore();
  return <Plate color={playlistOf(session, data.playlists)?.color} />;
}

export function ColorRow({ value, onPick }: { value: PlaylistColor | null; onPick: (c: PlaylistColor | null) => void }) {
  return (
    <div className="colors" role="group" aria-label={t('Color')}>
      {PLAYLIST_COLORS.map((c) => <button key={c} type="button" aria-label={t(LABEL[c])} aria-pressed={value === c} onClick={() => onPick(c)}><Plate color={c} /></button>)}
      <button type="button" aria-label={t('No color')} aria-pressed={value === null} onClick={() => onPick(null)}><i className="plate none" aria-hidden="true" /></button>
    </div>
  );
}
