import type { Item } from '../../../src/domain/types';

let seq = 0;

/** テスト用の Item を作る */
export function makeItem(overrides: Partial<Item> = {}): Item {
  seq += 1;
  return {
    id: `item-${seq}`,
    name: `項目${seq}`,
    icon: 'clock',
    color: 'gray',
    memo: '',
    history: [],
    order: seq,
    createdAt: 0,
    ...overrides,
  };
}
