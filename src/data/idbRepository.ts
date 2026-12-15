import { type DBSchema, type IDBPDatabase, type IDBPTransaction, openDB } from 'idb';
import type { Item, Settings } from '../domain/types';
import type { Repository } from './repository';
import { normalizeSettings } from './settings';

export const DB_NAME = 'since';
/** スキーマを変えるときは上げて、upgrade に移行処理を足す */
const DB_VERSION = 1;
const SETTINGS_KEY = 'settings';

interface SinceDB extends DBSchema {
  items: { key: string; value: Item };
  meta: { key: string; value: unknown };
}

export interface IdbRepository extends Repository {
  close(): void;
}

/** F-DATA-01: IndexedDB 実装 */
export async function openIdbRepository(name = DB_NAME): Promise<IdbRepository> {
  const db: IDBPDatabase<SinceDB> = await openDB<SinceDB>(name, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        db.createObjectStore('items', { keyPath: 'id' });
        db.createObjectStore('meta');
      }
    },
  });

  type WriteTx = IDBPTransaction<SinceDB, ('items' | 'meta')[], 'readwrite'>;

  /**
   * トランザクション内の処理が途中で失敗したら中止して、何も書き込まないようにする。
   * リクエストは track に渡して登録する（途中で例外が出ても、登録済みの Promise を未処理にしない）
   */
  async function write(
    stores: ('items' | 'meta')[],
    run: (tx: WriteTx, track: (request: Promise<unknown>) => void) => void,
  ): Promise<void> {
    const tx = db.transaction(stores, 'readwrite');
    const pending: Promise<unknown>[] = [tx.done];
    const track = (request: Promise<unknown>) => {
      request.catch(() => {});
      pending.push(request);
    };
    tx.done.catch(() => {});
    try {
      run(tx, track);
      await Promise.all(pending);
    } catch (e) {
      try {
        tx.abort();
      } catch {
        // すでに中止・完了している
      }
      throw e;
    }
  }

  return {
    listItems: () => db.getAll('items'),
    getItem: (id) => db.get('items', id),
    async putItem(item) {
      await db.put('items', item);
    },
    putItems: (items) =>
      write(['items'], (tx, track) => {
        for (const i of items) track(tx.objectStore('items').put(i));
      }),
    deleteItem: (id) => db.delete('items', id),
    async getSettings() {
      return normalizeSettings(await db.get('meta', SETTINGS_KEY));
    },
    async saveSettings(settings: Settings) {
      await db.put('meta', settings, SETTINGS_KEY);
    },
    replaceAll: (items, settings) =>
      write(['items', 'meta'], (tx, track) => {
        const store = tx.objectStore('items');
        track(store.clear());
        for (const i of items) track(store.put(i));
        track(tx.objectStore('meta').put(settings, SETTINGS_KEY));
      }),
    close: () => db.close(),
  };
}
