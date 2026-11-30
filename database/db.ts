import Dexie, { type Table } from 'dexie';
import { BoardRecord } from '@/types/canvas';

export interface StoredAsset {
  id: string;
  boardId: string;
  mimeType: string;
  blob: Blob;
  createdAt: number;
}

export class KoboyoDatabase extends Dexie {
  boards!: Table<BoardRecord, string>;
  assets!: Table<StoredAsset, string>;

  constructor() {
    super('koboyo_offline_db');
    this.version(1).stores({
      boards: 'id, title, updatedAt, createdAt',
      assets: 'id, boardId, createdAt',
    });
  }
}

export const db = new KoboyoDatabase();
