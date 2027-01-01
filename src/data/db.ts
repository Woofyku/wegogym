import Dexie, { type Table } from 'dexie';
import type { BodyEntry, Exercise, Intake, Meal, MyFood, Playlist, Run, Session, Shoe } from '../domain/types';
import type { Friend } from '../domain/friends';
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
  runs!: Table<Run, string>;
  shoes!: Table<Shoe, string>;
  body!: Table<BodyEntry, string>;
  meals!: Table<Meal, string>;
  intakes!: Table<Intake, string>;
  friends!: Table<Friend, string>;
  foods!: Table<MyFood, string>;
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
    this.version(3).stores({
      exercises: 'id, name, muscle, libraryId',
      playlists: 'id, name, updatedAt',
      sessions: 'id, date, playlistId, importIndex',
      media: 'id',
      runs: 'id, date',
      meta: 'key',
    });
    this.version(4).stores({ body: 'id, date' }); // les autres tables ne changent pas
    this.version(5).stores({ meals: 'id, date' });
    // v6 : compléments du jour ; les repas déjà notés n'ont ni détail ni produit
    this.version(6)
      .stores({ intakes: 'id, date' })
      .upgrade((tx) => tx.table<Meal>('meals').toCollection().modify((m) => { m.detail ??= null; m.product ??= null; }));
    this.version(7).stores({ shoes: 'id' });
    this.version(8).stores({ friends: 'id' });
    this.version(9).stores({ foods: 'id' });
  }
}
