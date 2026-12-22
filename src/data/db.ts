import Dexie, { type Table } from 'dexie';
import type { Exercise, Playlist, Session } from '../domain/types';
import type { ImageMime } from '../domain/media';

export interface MediaRow {
  id: string;
  mime: ImageMime;
  data: Uint8Array;
  createdAt: string;
}

export interface MetaRow {
  key: string;
  value: unknown;
}

/** Base IndexedDB locale. Les données ne quittent jamais l'appareil. */
export class WegogymDB extends Dexie {
  exercises!: Table<Exercise, string>;
  playlists!: Table<Playlist, string>;
  sessions!: Table<Session, string>;
  media!: Table<MediaRow, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'wegogym') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, muscle, libraryId',
      playlists: 'id, name, updatedAt',
      sessions: 'id, date, playlistId, importIndex',
      meta: 'key',
    });
    this.version(2).stores({
      exercises: 'id, name, muscle, libraryId',
      playlists: 'id, name, updatedAt',
      sessions: 'id, date, playlistId, importIndex',
      media: 'id',
      meta: 'key',
    });
  }
}
