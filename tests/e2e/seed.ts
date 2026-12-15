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
