import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { formatLastDone } from '../../../src/domain/dateLabel';
import { calendarDiff, elapsedShort } from '../../../src/domain/elapsed';
import { quickPick } from '../../../src/domain/recordTime';
import { at } from './helpers';

// 端末のローカル時刻で計算することを、夏時間のある TZ で確認する（test-plan 4.1「TZ」）
describe('タイムゾーン America/New_York（2026/3/8 に夏時間開始）', () => {
  const original = process.env.TZ;
  beforeAll(() => {
    process.env.TZ = 'America/New_York';
  });
  afterAll(() => {
    process.env.TZ = original;
  });

  it('F-ELAPSED-08 夏時間をまたいでも暦の月で数える（3/1 10:00 → 4/1 10:00 = 1ヶ月0日）', () => {
    expect(calendarDiff(at(2026, 3, 1, 10), at(2026, 4, 1, 10))).toEqual({ months: 1, days: 0 });
    expect(calendarDiff(at(2026, 1, 31), at(2026, 2, 28))).toEqual({ months: 0, days: 28 });
  });

  it('F-ELAPSED-04 実時間 47 時間でも暦で 2 日経っていれば「2日」', () => {
    expect(elapsedShort(at(2026, 3, 7, 10), at(2026, 3, 9, 10))).toEqual({
      value: '2',
      unit: '日',
      sub: null,
    });
  });

  it('F-DATE-01 前日の判定はローカル日付', () => {
    expect(formatLastDone(at(2026, 3, 7, 23), at(2026, 3, 8, 9))).toBe('昨日 23:00');
  });

  it('F-REC-04 「昨日」は同じ時刻（夏時間をまたいでも 10:00）', () => {
    expect(quickPick('yesterday', at(2026, 3, 8, 10))).toBe(at(2026, 3, 7, 10));
  });
});
