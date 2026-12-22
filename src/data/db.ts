import Dexie, { type Table } from 'dexie';
import type { Exercise, Playlist, Session } from '../domain/types';

export interface MetaRow {
  key: string;
  value: unknown;
}

/** Base IndexedDB locale. Les données ne quittent jamais l'appareil. */
export class WegogymDB extends Dexie {
  exercises!: Table<Exercise, string>;
  playlists!: Table<Playlist, string>;
  sessions!: Table<Session, string>;
  meta!: Table<MetaRow, string>;

  constructor(name = 'wegogym') {
    super(name);
    this.version(1).stores({
      exercises: 'id, name, muscle, libraryId',
      playlists: 'id, name, updatedAt',
      sessions: 'id, date, playlistId, importIndex',
      meta: 'key',
    });
  }
}
