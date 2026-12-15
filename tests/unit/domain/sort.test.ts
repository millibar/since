import { describe, expect, it } from 'vitest';
import { sortItems } from '../../../src/domain/sort';
import { at } from './helpers';
import { makeItem } from './items';

const names = (items: { name: string }[]) => items.map((i) => i.name);

describe('F-LIST-02 並び順', () => {
  const a = makeItem({ name: 'A', order: 2, history: [at(2026, 12, 1)] });
  const b = makeItem({ name: 'B', order: 0, history: [at(2026, 10, 1)] });
  const c = makeItem({ name: 'C', order: 1, history: [at(2026, 12, 10)] });
  const items = [a, b, c];

  it('manual: order の昇順', () => {
    expect(names(sortItems(items, 'manual'))).toEqual(['B', 'C', 'A']);
  });
  it('elapsed-desc: 経過が長い（最終実施が古い）順', () => {
    expect(names(sortItems(items, 'elapsed-desc'))).toEqual(['B', 'A', 'C']);
  });
  it('elapsed-asc: 経過が短い（最終実施が新しい）順', () => {
    expect(names(sortItems(items, 'elapsed-asc'))).toEqual(['C', 'A', 'B']);
  });
  it('name: 名前順', () => {
    expect(names(sortItems([c, a, b], 'name'))).toEqual(['A', 'B', 'C']);
  });
  it('元の配列を変更しない', () => {
    const copy = [...items];
    sortItems(items, 'elapsed-desc');
    expect(items).toEqual(copy);
  });
  it('同じ値どうしは order 順（経過順・名前順）', () => {
    const t = at(2026, 12, 1);
    const x = makeItem({ name: '同じ', order: 5, history: [t] });
    const y = makeItem({ name: '同じ', order: 3, history: [t] });
    expect(sortItems([x, y], 'elapsed-desc')).toEqual([y, x]);
    expect(sortItems([x, y], 'elapsed-asc')).toEqual([y, x]);
    expect(sortItems([x, y], 'name')).toEqual([y, x]);
  });
});

describe('F-LIST-03 未記録の位置と名前の照合順', () => {
  const none1 = makeItem({ name: '未記録1', order: 0 });
  const none2 = makeItem({ name: '未記録2', order: 1 });
  const old = makeItem({ name: '古い', order: 2, history: [at(2026, 1, 1)] });
  const recent = makeItem({ name: '新しい', order: 3, history: [at(2026, 12, 1)] });
  const items = [none1, old, none2, recent];

  it('経過が長い順で未記録は末尾（未記録どうしは order 順）', () => {
    expect(names(sortItems(items, 'elapsed-desc'))).toEqual([
      '古い',
      '新しい',
      '未記録1',
      '未記録2',
    ]);
  });
  it('経過が短い順でも未記録は末尾', () => {
    expect(names(sortItems(items, 'elapsed-asc'))).toEqual([
      '新しい',
      '古い',
      '未記録1',
      '未記録2',
    ]);
  });
  it("名前順は localeCompare('ja')（英数字・ひらがな・カタカナ・漢字の混在）", () => {
    const list = ['床屋', 'エアコン掃除', 'Battery', 'あさがお', '10円'].map((name, i) =>
      makeItem({ name, order: i }),
    );
    const expected = [...list.map((i) => i.name)].sort((x, y) => x.localeCompare(y, 'ja'));
    expect(names(sortItems(list, 'name'))).toEqual(expected);
    // ひらがな・カタカナは漢字より前
    expect(names(sortItems(list, 'name')).indexOf('あさがお')).toBeLessThan(
      names(sortItems(list, 'name')).indexOf('床屋'),
    );
  });
});
