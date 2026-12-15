import { describe, expect, it } from 'vitest';
import { moveBy, moveItem, withOrder } from '../../../src/domain/reorder';
import { makeItem } from './items';

const names = (items: { name: string }[]) => items.map((i) => i.name);
const list = () => ['A', 'B', 'C', 'D'].map((name, i) => makeItem({ name, order: i * 10 }));

describe('moveItem（並び順の移動）', () => {
  it.each([
    [0, 2, ['B', 'C', 'A', 'D']],
    [3, 0, ['D', 'A', 'B', 'C']],
    [1, 1, ['A', 'B', 'C', 'D']],
    [0, 3, ['B', 'C', 'D', 'A']],
  ])('from %i → to %i', (from, to, expected) => {
    expect(names(moveItem(list(), from, to))).toEqual(expected);
  });
  it('範囲外の to は端に寄せる', () => {
    expect(names(moveItem(list(), 1, 99))).toEqual(['A', 'C', 'D', 'B']);
    expect(names(moveItem(list(), 2, -5))).toEqual(['C', 'A', 'B', 'D']);
  });
  it('元の配列を変更しない', () => {
    const l = list();
    moveItem(l, 0, 3);
    expect(names(l)).toEqual(['A', 'B', 'C', 'D']);
  });
});

describe('withOrder（order の振り直し）', () => {
  it('表示順に 0, 1, 2… を振り直す', () => {
    const result = withOrder(moveItem(list(), 0, 2));
    expect(result.map((i) => [i.name, i.order])).toEqual([
      ['B', 0],
      ['C', 1],
      ['A', 2],
      ['D', 3],
    ]);
  });
});

describe('F-SORT-06 上へ / 下へ移動', () => {
  it('id の項目を delta だけ動かし、order を振り直す', () => {
    const l = list();
    const b = l[1]?.id ?? '';
    expect(names(moveBy(l, b, -1))).toEqual(['B', 'A', 'C', 'D']);
    expect(names(moveBy(l, b, 1))).toEqual(['A', 'C', 'B', 'D']);
    expect(moveBy(l, b, 1).map((i) => i.order)).toEqual([0, 1, 2, 3]);
  });
  it('端より先には動かない（変化なし）', () => {
    const l = list();
    expect(names(moveBy(l, l[0]?.id ?? '', -1))).toEqual(['A', 'B', 'C', 'D']);
    expect(names(moveBy(l, l[3]?.id ?? '', 1))).toEqual(['A', 'B', 'C', 'D']);
  });
  it('存在しない id なら並びはそのまま', () => {
    expect(names(moveBy(list(), 'none', 1))).toEqual(['A', 'B', 'C', 'D']);
  });
});
