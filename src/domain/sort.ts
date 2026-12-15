import type { Item, SortKey } from './types';

type Compare = (a: Item, b: Item) => number;

const byOrder: Compare = (a, b) => a.order - b.order;

/** 経過順: 未記録は常に末尾。dir=1 で経過が長い順、-1 で短い順 */
const byElapsed =
  (dir: 1 | -1): Compare =>
  (a, b) => {
    const la = a.history[0];
    const lb = b.history[0];
    if (la === undefined || lb === undefined) {
      return (la === undefined ? 1 : 0) - (lb === undefined ? 1 : 0);
    }
    return (la - lb) * dir;
  };

const byName: Compare = (a, b) => a.name.localeCompare(b.name, 'ja');

const comparators: Record<SortKey, Compare> = {
  manual: byOrder,
  'elapsed-desc': byElapsed(1),
  'elapsed-asc': byElapsed(-1),
  name: byName,
};

/** F-LIST-02/03: 並び替えた新しい配列を返す。同じ値どうしは手動の並び順 */
export function sortItems(items: readonly Item[], key: SortKey): Item[] {
  const compare = comparators[key];
  return [...items].sort((a, b) => compare(a, b) || byOrder(a, b));
}
