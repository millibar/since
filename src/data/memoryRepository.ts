import type { Item, Settings } from '../domain/types';
import type { Repository } from './repository';
import { normalizeSettings } from './settings';

function assertKey(item: Item): void {
  if (typeof item?.id !== 'string' || item.id === '') {
    throw new Error('項目の id が正しくありません');
  }
}

/** テスト用のインメモリ実装（IndexedDB 実装と同じ契約を満たす） */
export function createMemoryRepository(
  initial: { items?: readonly Item[]; settings?: Settings } = {},
): Repository {
  const items = new Map<string, Item>();
  let settings: unknown = initial.settings ? structuredClone(initial.settings) : undefined;
  for (const i of initial.items ?? []) items.set(i.id, structuredClone(i));

  return {
    async listItems() {
      return [...items.values()].map((i) => structuredClone(i));
    },
    async getItem(id) {
      const found = items.get(id);
      return found && structuredClone(found);
    },
    async putItem(item) {
      assertKey(item);
      items.set(item.id, structuredClone(item));
    },
    async putItems(list) {
      list.forEach(assertKey);
      for (const i of list) items.set(i.id, structuredClone(i));
    },
    async deleteItem(id) {
      items.delete(id);
    },
    async getSettings() {
      return normalizeSettings(settings);
    },
    async saveSettings(next) {
      settings = structuredClone(next);
    },
    async replaceAll(list, next) {
      list.forEach(assertKey);
      items.clear();
      for (const i of list) items.set(i.id, structuredClone(i));
      settings = structuredClone(next);
    },
  };
}
