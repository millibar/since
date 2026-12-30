import { describe, expect, it } from 'vitest';
import { addRecord, removeRecord, replaceRecord } from '../../../src/domain/history';
import { DAY } from './helpers';

describe('履歴の操作（常に新しい順を保つ）', () => {
  const h = [10 * DAY, 5 * DAY, 1 * DAY];

  it('F-REC-01 記録は新しい順の正しい位置に入る（端末の時計が戻った場合も）', () => {
    expect(addRecord(h, 7 * DAY)).toEqual([10 * DAY, 7 * DAY, 5 * DAY, DAY]);
    expect(addRecord(h, 20 * DAY)).toEqual([20 * DAY, 10 * DAY, 5 * DAY, DAY]);
    expect(addRecord([], DAY)).toEqual([DAY]);
  });
  it('F-DETAIL-03 修正後も新しい順に並べ直す', () => {
    expect(replaceRecord(h, 0, 3 * DAY)).toEqual([5 * DAY, 3 * DAY, DAY]);
    expect(replaceRecord(h, 2, 7 * DAY)).toEqual([10 * DAY, 7 * DAY, 5 * DAY]);
  });
  it('F-DETAIL-03 削除', () => {
    expect(removeRecord(h, 1)).toEqual([10 * DAY, DAY]);
  });
  it('元の配列を変更しない', () => {
    const copy = [...h];
    addRecord(h, 2 * DAY);
    replaceRecord(h, 0, 0);
    removeRecord(h, 0);
    expect(h).toEqual(copy);
  });
});
