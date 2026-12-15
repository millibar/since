import type { Page } from '@playwright/test';
import type { Item, Settings } from '../../src/domain/types';

/** 2026-12-15 10:00 JST（火曜日） */
export const NOW = new Date('2026-12-15T10:00:00+09:00').getTime();
export const DAY = 24 * 60 * 60 * 1000;

export function makeItem(id: string, overrides: Partial<Item> = {}): Item {
  return {
    id,
    name: id,
    icon: 'clock',
    color: 'gray',
    memo: '',
    history: [],
    order: 0,
    createdAt: NOW - 100 * DAY,
    ...overrides,
  };
}

/**
 * 時計を NOW に合わせ、IndexedDB にデータを入れてからアプリを開き直す。
 * アプリが DB を作ったあと（初回表示後）に書き込む。
 */
export async function openWith(page: Page, items: Item[], settings?: Settings) {
  await page.clock.install({ time: NOW });
  await page.goto('/');
  await page.getByRole('heading', { level: 1, name: 'Since' }).waitFor();
  await page.evaluate(
    async ({ items, settings }) => {
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        const req = indexedDB.open('since');
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      });
      const tx = db.transaction(['items', 'meta'], 'readwrite');
      for (const item of items) tx.objectStore('items').put(item);
      if (settings) tx.objectStore('meta').put(settings, 'settings');
      await new Promise((resolve, reject) => {
        tx.oncomplete = resolve;
        tx.onerror = () => reject(tx.error);
      });
      db.close();
    },
    { items, settings },
  );
  await page.reload();
  await page.getByRole('heading', { level: 1, name: 'Since' }).waitFor();
}

/**
 * IndexedDB に保存されている内容を読む。
 * 画面は保存の完了を待たずに更新されるので、再読み込みの前にこれで保存済みかを確かめる
 */
export async function stored(page: Page): Promise<{ items: Item[]; settings?: Settings }> {
  return page.evaluate(
    () =>
      new Promise<{ items: Item[]; settings?: Settings }>((resolve, reject) => {
        const req = indexedDB.open('since');
        req.onerror = () => reject(req.error);
        req.onsuccess = () => {
          const db = req.result;
          const tx = db.transaction(['items', 'meta'], 'readonly');
          const items = tx.objectStore('items').getAll();
          const settings = tx.objectStore('meta').get('settings');
          tx.oncomplete = () => {
            db.close();
            resolve({ items: items.result, settings: settings.result });
          };
          tx.onerror = () => reject(tx.error);
        };
      }),
  );
}

/** 保存済みの項目（id 指定） */
export async function storedItem(page: Page, id: string): Promise<Item | undefined> {
  return (await stored(page)).items.find((i) => i.id === id);
}
