import { describe, expect, it } from 'vitest';
import { formatHeaderDate, formatLastDone } from '../../../src/domain/dateLabel';
import { at } from './helpers';

describe('F-DATE-01 最終実施日の表記', () => {
  const now = at(2026, 12, 15, 20);

  it('今日 → 「今日 14:30」', () => {
    expect(formatLastDone(at(2026, 12, 15, 14, 30), now)).toBe('今日 14:30');
  });
  it('時は 0 埋めしない（今日 9:05）', () => {
    expect(formatLastDone(at(2026, 12, 15, 9, 5), now)).toBe('今日 9:05');
  });
  it('今日の 0:00 ちょうど → 今日', () => {
    expect(formatLastDone(at(2026, 12, 15), now)).toBe('今日 0:00');
  });
  it('昨日 → 「昨日 23:59」', () => {
    expect(formatLastDone(at(2026, 12, 14, 23, 59), now)).toBe('昨日 23:59');
  });
  it('一昨日 → 「12/13(日)」', () => {
    expect(formatLastDone(at(2026, 12, 13, 8), now)).toBe('12/13(日)');
  });
  it('同じ年 → 「11/22(日)」', () => {
    expect(formatLastDone(at(2026, 11, 22, 8), now)).toBe('11/22(日)');
  });
  it('年が異なる → 「2025/3/4(火)」', () => {
    expect(formatLastDone(at(2025, 3, 4, 8), now)).toBe('2025/3/4(火)');
  });
  it('年が変わっても前日なら「昨日」を優先する', () => {
    expect(formatLastDone(at(2026, 12, 31, 22), at(2027, 1, 1, 0, 30))).toBe('昨日 22:00');
  });
  it('年が変わって数日後なら年付き', () => {
    expect(formatLastDone(at(2026, 12, 20, 8), at(2027, 1, 5))).toBe('2026/12/20(日)');
  });
  it('未来の日時でも同じ日なら「今日」', () => {
    expect(formatLastDone(at(2026, 12, 15, 20, 1), now)).toBe('今日 20:01');
  });
});

describe('F-LIST-04 ヘッダーの日付', () => {
  it('「12月15日 火曜日」', () => {
    expect(formatHeaderDate(at(2026, 12, 15, 10))).toBe('12月15日 火曜日');
  });
  it('「1月1日 金曜日」', () => {
    expect(formatHeaderDate(at(2027, 1, 1))).toBe('1月1日 金曜日');
  });
});
