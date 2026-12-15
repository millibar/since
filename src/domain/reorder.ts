import type { Item } from './types';

/** 配列の from 番目を to 番目へ動かした新しい配列（to は範囲内に収める） */
export function moveItem<T>(list: readonly T[], from: number, to: number): T[] {
  const result = [...list];
  const [moved] = result.splice(from, 1);
  if (moved === undefined) return result;
  const clamped = Math.max(0, Math.min(result.length, to));
  result.splice(clamped, 0, moved);
  return result;
}

/** 表示順どおりに order を 0, 1, 2… と振り直す */
export function withOrder(list: readonly Item[]): Item[] {
  return list.map((item, order) => (item.order === order ? item : { ...item, order }));
}

/** F-SORT-06: 表示中の並び（list）で、id の項目を delta だけ動かし order を振り直す */
export function moveBy(list: readonly Item[], id: string, delta: number): Item[] {
  const from = list.findIndex((i) => i.id === id);
  if (from < 0) return withOrder(list);
  return withOrder(moveItem(list, from, from + delta));
}
